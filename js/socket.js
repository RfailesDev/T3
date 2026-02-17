import { CONFIG } from './config.js';

// MOCK WEBSOCKET SERVICE
export class SocketService {
    constructor() {
        this.listeners = {};
        this.isConnected = false;
    }

    connect(boardId, user) {
        console.log(`[WS] Connecting to ${CONFIG.SOCKET_URL} for board ${boardId}`);
        this.isConnected = true;
        this.boardId = boardId;
        this.user = user;
    }

    disconnect() {
        console.log('[WS] Disconnected');
        this.isConnected = false;
        this.listeners = {};
    }

    on(event, callback) {
        if (!this.listeners[event]) this.listeners[event] = [];
        this.listeners[event].push(callback);
    }

    emit(event, payload) {
        if (!this.isConnected) return;
        
        // Simulate broadcast to other clients (loopback for demo purposes)
        // In real app, server sends this back. Here we mock "incoming" from others after a delay
        // We only simulate "others" logic here
        
        console.log(`[WS-OUT] ${event}:`, payload);

        // MOCK: If we lock something, pretend another user tries to lock it later? No, that's too complex.
        // Just mocking that data is sent.
    }

    // Helper to simulate an incoming event from "Another User"
    simulateIncomingEvent(event, data) {
        if (this.listeners[event]) {
            this.listeners[event].forEach(cb => cb(data));
        }
    }
}

export const socketService = new SocketService();
