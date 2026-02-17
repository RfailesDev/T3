import { ref, onMounted, onUnmounted } from 'vue';
import { useRoute } from 'vue-router';
import { useBoardStore, useAuthStore } from '../store.js';
import { socketService } from '../socket.js';
import { CONFIG } from '../config.js';
import { ApiService } from '../api.js';

export default {
    template: `
        <div class="board-layout">
            <!-- TOOLBAR -->
            <div class="toolbar">
                <button class="secondary" @click="$router.push('/')">← Back</button>
                
                <div class="flex gap-2" style="border-right: 1px solid #444; padding-right: 1rem; margin-right: 1rem;">
                    <button class="tool-btn" :class="{active: tool === 'cursor'}" @click="setTool('cursor')" title="Select (V)">🖱️</button>
                    <button class="tool-btn" :class="{active: tool === 'rect'}" @click="setTool('rect')" title="Rectangle (R)">⬜</button>
                    <button class="tool-btn" :class="{active: tool === 'circle'}" @click="setTool('circle')" title="Circle (C)">⭕</button>
                    <button class="tool-btn" :class="{active: tool === 'text'}" @click="setTool('text')" title="Text (T)">T</button>
                </div>

                <!-- PROPERTIES PANEL -->
                <div v-if="selectedObject" class="flex gap-2 items-center" style="animation: fadeIn 0.2s;">
                    <span style="font-size:0.8rem; color:#888;">Props:</span>
                    
                    <!-- Color Picker -->
                    <input type="color" 
                           :value="selectedProps.fill" 
                           @input="updateProp('fill', $event.target.value)"
                           title="Fill Color"
                           style="height:30px; width:30px; padding:0; border:none; cursor:pointer;">
                    
                    <!-- Text Editor -->
                    <input v-if="selectedProps.type === 'text'" 
                           type="text" 
                           :value="selectedProps.text" 
                           @input="updateProp('text', $event.target.value)"
                           placeholder="Enter text..."
                           style="width: 150px; padding: 4px; border-radius:4px; border:1px solid #555; background:#222; color:white;">
                           
                    <!-- Delete Button -->
                    <button class="secondary" style="background: #ef4444; color: white; padding: 4px 8px; font-size: 0.8rem;" @click="deleteSelected">Del</button>
                </div>
                <div v-else style="color:#666; font-size:0.8rem;">Select an object to edit</div>

                <div style="margin-left:auto; display:flex; gap:1rem; align-items:center;">
                    <span v-if="boardStore.currentBoard" style="font-size:0.9rem; color:#aaa;">{{ boardStore.currentBoard.name }}</span>
                    <button style="padding: 4px 12px;" @click="shareBoard">Share Link</button>
                </div>
            </div>
            
            <div class="canvas-wrapper">
                <div id="konva-holder"></div>
            </div>
        </div>
    `,
    setup() {
        const route = useRoute();
        const boardStore = useBoardStore();
        const authStore = useAuthStore();
        
        const tool = ref('cursor');
        const selectedObject = ref(null);
        const selectedProps = ref({ fill: '#000000', text: '', type: '' });

        let stage = null;
        let layer = null;
        let transformer = null;

        const setTool = (t) => {
            tool.value = t;
            if (t !== 'cursor' && transformer) {
                transformer.nodes([]);
                selectedObject.value = null;
                layer.batchDraw();
            }
        };

        // --- CORE LOGIC: NORMALIZE SCALING ---
        // This fixes the "shrinking" bug. It applies scale to width/height and resets scale to 1.
        const normalizeNode = (node) => {
            const scaleX = node.scaleX();
            const scaleY = node.scaleY();
            
            // Reset scale
            node.scaleX(1);
            node.scaleY(1);

            if (node.attrs.type === 'circle') {
                // For circle, we use the average scale to keep it round or just X if constrained
                // Konva Circle radius is half of width usually
                const oldRadius = node.radius();
                const newRadius = oldRadius * Math.max(scaleX, scaleY);
                node.radius(newRadius);
            } else if (node.attrs.type === 'text') {
                // For text, we scale fontSize
                const oldSize = node.fontSize();
                node.fontSize(oldSize * scaleY);
                // Also adjust width for wrapping if needed, but usually fontSize is enough for simple text
                // node.width(node.width() * scaleX); 
            } else {
                // Rects and Images
                node.width(node.width() * scaleX);
                node.height(node.height() * scaleY);
            }
        };

        // --- DATA SYNC ---
        const getCleanNodeData = (node) => {
            return {
                id: node.id(),
                type: node.attrs.type,
                x: node.x(),
                y: node.y(),
                // Use current attributes (which should be normalized before calling this)
                width: node.width(),
                height: node.height(),
                rotation: node.rotation(),
                fill: node.fill(),
                text: node.text ? node.text() : undefined,
                fontSize: node.fontSize ? node.fontSize() : undefined,
                radius: node.radius ? node.radius() : undefined
            };
        };

        const saveAndBroadcast = async (node) => {
            const data = getCleanNodeData(node);
            await ApiService.saveBoardObject(boardStore.currentBoard.id, data);
            socketService.emit('UPDATE_OBJECT', data);
        };

        const updateProp = (prop, value) => {
            if (!selectedObject.value) return;
            const node = stage.findOne('#' + selectedObject.value);
            if (node) {
                if (prop === 'fill') {
                    node.fill(value);
                    selectedProps.value.fill = value;
                }
                if (prop === 'text') {
                    node.text(value);
                    selectedProps.value.text = value;
                }
                layer.batchDraw();
                saveAndBroadcast(node);
            }
        };

        const deleteSelected = async () => {
             if (!selectedObject.value) return;
             const node = stage.findOne('#' + selectedObject.value);
             if (node) {
                 node.destroy();
                 transformer.nodes([]);
                 selectedObject.value = null;
                 layer.batchDraw();
                 // In a real app: await ApiService.deleteObject(...)
             }
        };

        // --- KONVA FACTORY ---
        const createKonvaShape = (data) => {
            const Konva = window.Konva;
            if (!Konva) return;

            const existing = layer.findOne('#' + data.id);
            if (existing) existing.destroy();

            let shape;
            const commonProps = {
                id: data.id,
                x: data.x,
                y: data.y,
                draggable: true,
                name: 'object',
                type: data.type,
                rotation: data.rotation || 0
            };

            if (data.type === 'rect') {
                shape = new Konva.Rect({
                    ...commonProps,
                    width: data.width || 100,
                    height: data.height || 100,
                    fill: data.fill || '#ef4444',
                    stroke: 'black',
                    strokeWidth: 1,
                });
            } else if (data.type === 'circle') {
                // Support both legacy "width" from DB or "radius"
                const r = data.radius || (data.width ? data.width / 2 : 50);
                shape = new Konva.Circle({
                    ...commonProps,
                    radius: r,
                    fill: data.fill || '#22c55e',
                    stroke: 'black',
                    strokeWidth: 1,
                });
            } else if (data.type === 'text') {
                shape = new Konva.Text({
                    ...commonProps,
                    text: data.text || 'Text',
                    fontSize: data.fontSize || 24,
                    fill: data.fill || '#f8fafc',
                });
            }

            if (shape) {
                // Cursor Interaction
                shape.on('mouseenter', () => stage.container().style.cursor = 'pointer');
                shape.on('mouseleave', () => stage.container().style.cursor = 'default');
                
                layer.add(shape);
                layer.batchDraw();
            }
        };

        // --- INITIALIZATION ---
        const initCanvas = () => {
            const Konva = window.Konva;
            if (!document.getElementById('konva-holder')) return;
            
            stage = new Konva.Stage({
                container: 'konva-holder',
                width: CONFIG.CANVAS_WIDTH,
                height: CONFIG.CANVAS_HEIGHT,
            });

            layer = new Konva.Layer();
            stage.add(layer);

            // Transformer Configuration
            transformer = new Konva.Transformer({
                nodes: [],
                centeredScaling: false, // Default for rects
                rotationSnaps: [0, 90, 180, 270],
                // Limit resize to avoid bugs
                boundBoxFunc: (oldBox, newBox) => {
                    if (newBox.width < 10 || newBox.height < 10) return oldBox;
                    return newBox;
                },
            });
            layer.add(transformer);

            // 1. CLICK HANDLER
            stage.on('mousedown touchstart', (e) => {
                // Click on Empty Space
                if (e.target === stage) {
                    transformer.nodes([]);
                    selectedObject.value = null;
                    layer.batchDraw();
                    
                    // Creation Mode
                    if (tool.value !== 'cursor') {
                        const pos = stage.getPointerPosition();
                        addNewShape(tool.value, pos.x, pos.y);
                        setTool('cursor');
                    }
                    return;
                }

                // Click on Transformer (Resize handles)
                if (e.target.getParent().className === 'Transformer') return;

                // Click on Object
                const id = e.target.id();
                
                // Check Lock
                if (boardStore.lockedObjects[id] && boardStore.lockedObjects[id] !== authStore.user?.email) {
                    return;
                }

                // Select Object
                const node = e.target;
                transformer.nodes([node]);
                
                // Configure Transformer based on Type
                if (node.attrs.type === 'circle') {
                    transformer.enabledAnchors(['top-left', 'top-right', 'bottom-left', 'bottom-right']);
                    transformer.keepRatio(true);
                } else if (node.attrs.type === 'text') {
                    transformer.enabledAnchors(['top-left', 'top-right', 'bottom-left', 'bottom-right']);
                    transformer.keepRatio(true); // Keep text aspect ratio usually
                } else {
                    transformer.enabledAnchors(['top-left', 'top-center', 'top-right', 'middle-right', 'middle-left', 'bottom-left', 'bottom-center', 'bottom-right']);
                    transformer.keepRatio(false);
                }

                // Update UI State
                selectedObject.value = id;
                selectedProps.value = {
                    type: node.attrs.type,
                    fill: node.fill(),
                    text: node.text ? node.text() : ''
                };
                
                layer.batchDraw();
                socketService.emit('LOCK_OBJECT', { id, user: authStore.user?.email });
            });

            // 2. TRANSFORM END HANDLER (The Fix)
            layer.on('transformend', (e) => {
                const node = e.target;
                if (node === transformer) return;

                // Important: Bake scale into dimensions immediately
                normalizeNode(node);
                
                // Force transformer to update immediately to match new "scale=1" state
                transformer.forceUpdate();
                
                layer.batchDraw();
                saveAndBroadcast(node);
                socketService.emit('UNLOCK_OBJECT', { id: node.id() });
            });

            // 3. DRAG END HANDLER
            layer.on('dragend', (e) => {
                const node = e.target;
                saveAndBroadcast(node);
                socketService.emit('UNLOCK_OBJECT', { id: node.id() });
            });
            
            // Draw existing
            if (boardStore.boardObjects && boardStore.boardObjects.length > 0) {
                boardStore.boardObjects.forEach(obj => createKonvaShape(obj));
                layer.draw();
            }
        };

        const addNewShape = async (type, x, y) => {
            const id = `obj_${Date.now()}`;
            const fill = type === 'rect' ? '#3b82f6' : (type === 'circle' ? '#10b981' : '#ffffff');
            
            const data = {
                id, type, x, y, fill, rotation: 0
            };
            
            if(type === 'rect') { data.width = 150; data.height = 100; }
            if(type === 'circle') { data.radius = 60; } // use radius directly
            if(type === 'text') { data.text = 'Double click'; data.fontSize = 24; }

            createKonvaShape(data);
            
            if (boardStore.currentBoard && boardStore.currentBoard.id) {
                await ApiService.saveBoardObject(boardStore.currentBoard.id, data);
                socketService.emit('UPDATE_OBJECT', data);
            }
        };

        const setupSocket = () => {
            if (!boardStore.currentBoard) return;
            socketService.connect(boardStore.currentBoard.id, authStore.user);
            
            socketService.on('UPDATE_OBJECT', (data) => {
                // If I am selecting this object, ignore update to avoid jitter
                // unless I am not the one dragging it (which is handled by logic elsewhere)
                // For simplicity, always update unless dragging.
                const shape = stage.findOne('#' + data.id);
                
                if (shape) {
                    if (transformer.nodes().indexOf(shape) !== -1 && shape.isDragging()) {
                        return; // Don't interrupt my drag
                    }

                    // Update standard props
                    shape.x(data.x);
                    shape.y(data.y);
                    shape.rotation(data.rotation);
                    shape.fill(data.fill);
                    
                    // Update dimensions based on Type
                    if (data.type === 'rect') {
                        shape.width(data.width);
                        shape.height(data.height);
                    } else if (data.type === 'circle') {
                        // Handle legacy vs new
                        const r = data.radius !== undefined ? data.radius : (data.width / 2);
                        shape.radius(r);
                    } else if (data.type === 'text') {
                        shape.text(data.text);
                        if (data.fontSize) shape.fontSize(data.fontSize);
                    }
                    
                    layer.batchDraw();
                    
                    // Sync UI panel if selected
                    if (selectedObject.value === data.id) {
                        selectedProps.value.fill = data.fill;
                        if(data.text) selectedProps.value.text = data.text;
                    }
                } else {
                    createKonvaShape(data);
                }
            });
            
            // Locks...
            socketService.on('LOCK_OBJECT', ({id, user}) => {
                boardStore.setObjectLock(id, user);
                const shape = stage.findOne('#' + id);
                if(shape) {
                    shape.stroke('#2563eb'); 
                    shape.strokeWidth(3);
                    layer.batchDraw();
                }
            });
            
            socketService.on('UNLOCK_OBJECT', ({id}) => {
                boardStore.removeObjectLock(id);
                const shape = stage.findOne('#' + id);
                if(shape) {
                    shape.stroke('black');
                    shape.strokeWidth(1);
                    layer.batchDraw();
                }
            });
        };

        onMounted(async () => {
            const hash = route.params.hash;
            try {
                await boardStore.loadBoard(hash);
                setTimeout(() => {
                    initCanvas();
                    setupSocket();
                }, 100);
            } catch (e) { console.error(e); }
        });

        onUnmounted(() => {
            socketService.disconnect();
        });

        const shareBoard = () => {
             const url = window.location.href;
             navigator.clipboard.writeText(url).then(() => alert('Link copied!'));
        };

        return { 
            boardStore, tool, setTool, shareBoard, 
            selectedObject, selectedProps, updateProp, deleteSelected 
        };
    }
};
