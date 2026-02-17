import { CONFIG } from './config.js';

// MOCK DATABASE INITIALIZATION
const DB_KEYS = {
    USERS: 'app_users',
    BOARDS: 'app_boards',
    OBJECTS: 'app_objects' // objects by boardId
};

// Helper to simulate network delay
const delay = (ms = 500) => new Promise(resolve => setTimeout(resolve, ms));

const getDb = (key) => JSON.parse(localStorage.getItem(key) || '[]');
const setDb = (key, data) => localStorage.setItem(key, JSON.stringify(data));

// Init basic DB if empty
if (!localStorage.getItem(DB_KEYS.USERS)) {
    setDb(DB_KEYS.USERS, []);
    setDb(DB_KEYS.BOARDS, [
        { id: 'public1', name: 'Public Brainstorm', owner: 'admin', likes: 5, isPublic: true, hash: 'hash1' },
        { id: 'public2', name: 'Design Sprint', owner: 'alice', likes: 12, isPublic: true, hash: 'hash2' }
    ]);
    setDb(DB_KEYS.OBJECTS, {});
}

export const ApiService = {
    async login(email, password) {
        await delay();
        const users = getDb(DB_KEYS.USERS);
        // For testing simplify: create user if not exists or check password
        // Strict logic:
        const user = users.find(u => u.email === email && u.password === password);
        if (!user) throw new Error("Invalid credentials");
        
        const token = `token_${Date.now()}`;
        return { token, user: { name: user.name, email: user.email } };
    },

    async register(name, email, password) {
        await delay();
        const users = getDb(DB_KEYS.USERS);
        if (users.find(u => u.email === email)) throw new Error("User already exists");
        
        users.push({ name, email, password });
        setDb(DB_KEYS.USERS, users);
        return { success: true };
    },

    async getPublicBoards() {
        await delay();
        const boards = getDb(DB_KEYS.BOARDS);
        return boards.filter(b => b.isPublic).sort((a, b) => b.likes - a.likes);
    },

    async getMyBoards(userEmail) {
        await delay();
        const boards = getDb(DB_KEYS.BOARDS);
        return boards.filter(b => b.owner === userEmail || (b.users && b.users.includes(userEmail)));
    },

    async createBoard(name, isPublic, ownerEmail) {
        await delay();
        const boards = getDb(DB_KEYS.BOARDS);
        const newBoard = {
            id: `board_${Date.now()}`,
            name,
            owner: ownerEmail,
            isPublic,
            likes: 0,
            hash: `hash_${Date.now()}`,
            users: []
        };
        boards.push(newBoard);
        setDb(DB_KEYS.BOARDS, boards);
        return newBoard;
    },

    async likeBoard(boardId) {
        await delay(200);
        const boards = getDb(DB_KEYS.BOARDS);
        const board = boards.find(b => b.id === boardId);
        if (board) {
            board.likes++;
            setDb(DB_KEYS.BOARDS, boards);
        }
        return board;
    },

    async getBoardByHash(hash) {
        await delay();
        const boards = getDb(DB_KEYS.BOARDS);
        const board = boards.find(b => b.hash === hash);
        if (!board) throw new Error("Board not found");
        return board;
    },

    async getBoardObjects(boardId) {
        await delay();
        const allObjects = getDb(DB_KEYS.OBJECTS);
        return allObjects[boardId] || [];
    },

    async saveBoardObject(boardId, objectData) {
        // In a real API, this would be a PATCH or POST for specific object
        // Here we simulate saving the whole object or adding it
        const allObjects = getDb(DB_KEYS.OBJECTS);
        if (!allObjects[boardId]) allObjects[boardId] = [];
        
        const index = allObjects[boardId].findIndex(o => o.id === objectData.id);
        if (index >= 0) {
            allObjects[boardId][index] = objectData;
        } else {
            allObjects[boardId].push(objectData);
        }
        setDb(DB_KEYS.OBJECTS, allObjects);
        return objectData;
    }
};
