import { ref, onMounted, computed } from 'vue';
import { useAuthStore, useBoardStore } from '../store.js';
import { useRouter } from 'vue-router';
import { ApiService } from '../api.js';

export default {
    template: `
        <div class="dashboard-container">
            <div class="flex justify-between mb-4">
                <h1>Dashboard</h1>
                <div class="flex gap-2">
                    <button @click="showCreateModal = true">Create Board</button>
                    <button class="secondary" @click="auth.logout(); router.push('/login')">Logout</button>
                </div>
            </div>

            <div class="mb-4">
                <button class="tool-btn" :class="{active: tab === 'public'}" @click="tab = 'public'">Public Boards</button>
                <button class="tool-btn" :class="{active: tab === 'my'}" @click="tab = 'my'">My Boards</button>
            </div>

            <div v-if="boardStore.loading" style="color:white;">Loading boards...</div>
            
            <div v-else class="board-list">
                <div v-for="board in displayedBoards" :key="board.id" class="board-card">
                    <h3>{{ board.name }}</h3>
                    <p style="color:#aaa; font-size:0.9em;">Owner: {{ board.owner }}</p>
                    <div class="card-actions">
                        <span v-if="tab === 'public'">❤️ {{ board.likes }}</span>
                        <div v-else></div>
                        <div class="flex gap-2">
                            <button v-if="tab === 'public'" class="secondary" @click="like(board.id)">Like</button>
                            <button @click="openBoard(board.hash)">Open</button>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Simple Create Modal -->
            <div v-if="showCreateModal" style="position:fixed; top:0; left:0; right:0; bottom:0; background:rgba(0,0,0,0.8); display:flex; justify-content:center; align-items:center;">
                <div class="auth-box">
                    <h2>New Board</h2>
                    <div class="form-group">
                        <label>Name</label>
                        <input v-model="newBoardName">
                    </div>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" v-model="newBoardPublic" style="width:auto;"> Public
                        </label>
                    </div>
                    <div class="flex gap-2">
                        <button @click="createBoard">Create</button>
                        <button class="secondary" @click="showCreateModal = false">Cancel</button>
                    </div>
                </div>
            </div>
        </div>
    `,
    setup() {
        const auth = useAuthStore();
        const boardStore = useBoardStore();
        const router = useRouter();
        const tab = ref('public');
        const showCreateModal = ref(false);
        const newBoardName = ref('');
        const newBoardPublic = ref(true);

        const displayedBoards = computed(() => {
            return tab.value === 'public' ? boardStore.publicBoards : boardStore.myBoards;
        });

        const load = async () => {
            if (tab.value === 'public') await boardStore.fetchPublicBoards();
            else await boardStore.fetchMyBoards(auth.user.email);
        };

        // Watch tab changes manually or just reload on click, simple setup:
        // In real composition API, watch effect is better, but here simple events work.
        onMounted(() => {
            load();
            // Re-fetch when tab changes logic handled by button clicks invoking load() if needed, 
            // but for reactivity let's use a watcher on 'tab' or just fetch both initially.
            // Let's fetch both for simplicity.
            boardStore.fetchPublicBoards();
            if(auth.user) boardStore.fetchMyBoards(auth.user.email);
        });

        const createBoard = async () => {
            if(!newBoardName.value) return;
            await boardStore.createBoard(newBoardName.value, newBoardPublic.value, auth.user.email);
            showCreateModal.value = false;
            newBoardName.value = '';
            tab.value = 'my';
        };

        const like = async (id) => {
            await ApiService.likeBoard(id);
            boardStore.fetchPublicBoards();
        };

        const openBoard = (hash) => {
            router.push(`/board/${hash}`);
        };

        return {
            auth, boardStore, router, tab, displayedBoards,
            showCreateModal, newBoardName, newBoardPublic, createBoard, like, openBoard
        };
    }
};
