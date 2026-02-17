import { defineStore } from 'pinia';
import { ApiService } from './api.js';

export const useAuthStore = defineStore('auth', {
    state: () => ({
        user: JSON.parse(localStorage.getItem('user') || 'null'),
        token: localStorage.getItem('token') || null,
    }),
    getters: {
        isAuthenticated: (state) => !!state.token
    },
    actions: {
        async login(email, password) {
            const data = await ApiService.login(email, password);
            this.token = data.token;
            this.user = data.user;
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
        },
        async register(name, email, password) {
            await ApiService.register(name, email, password);
        },
        logout() {
            this.user = null;
            this.token = null;
            localStorage.removeItem('token');
            localStorage.removeItem('user');
        }
    }
});

export const useBoardStore = defineStore('board', {
    state: () => ({
        publicBoards: [],
        myBoards: [],
        currentBoard: null,
        boardObjects: [],
        lockedObjects: {}, // { objectId: 'userName' }
        loading: false
    }),
    actions: {
        async fetchPublicBoards() {
            this.loading = true;
            try {
                this.publicBoards = await ApiService.getPublicBoards();
            } finally {
                this.loading = false;
            }
        },
        async fetchMyBoards(email) {
            this.loading = true;
            try {
                this.myBoards = await ApiService.getMyBoards(email);
            } finally {
                this.loading = false;
            }
        },
        async createBoard(name, isPublic, ownerEmail) {
            await ApiService.createBoard(name, isPublic, ownerEmail);
            await this.fetchMyBoards(ownerEmail);
        },
        async loadBoard(hash) {
            this.loading = true;
            try {
                this.currentBoard = await ApiService.getBoardByHash(hash);
                this.boardObjects = await ApiService.getBoardObjects(this.currentBoard.id);
            } finally {
                this.loading = false;
            }
        },
        updateObject(objData) {
            const idx = this.boardObjects.findIndex(o => o.id === objData.id);
            if (idx !== -1) {
                this.boardObjects[idx] = objData;
            } else {
                this.boardObjects.push(objData);
            }
        },
        setObjectLock(objectId, user) {
            this.lockedObjects[objectId] = user;
        },
        removeObjectLock(objectId) {
            delete this.lockedObjects[objectId];
        }
    }
});
