// offline-db.js — IndexedDB offline storage with Firebase sync

const DB_NAME = 'AliCoffeeDB';
const DB_VERSION = 2;
const SYNC_QUEUE_KEY = 'sync_queue';
const LAST_SYNC_KEY = 'last_sync';

const STORES = {
    menuItems: 'menuItems',
    categories: 'categories',
    reservations: 'reservations',
    evaluations: 'evaluations',
    settings: 'settings'
};

let dbInstance = null;

function openDB() {
    return new Promise((resolve, reject) => {
        if (dbInstance) {
            resolve(dbInstance);
            return;
        }
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = function(e) {
            const db = e.target.result;
            const storeNames = [...db.objectStoreNames];
            storeNames.forEach(name => db.deleteObjectStore(name));
            Object.values(STORES).forEach(store => {
                db.createObjectStore(store, { keyPath: 'id' });
            });
            db.createObjectStore('syncQueue', { keyPath: 'id', autoIncrement: true });
        };
        request.onsuccess = function(e) {
            dbInstance = e.target.result;
            resolve(dbInstance);
        };
        request.onerror = function(e) {
            reject(e.target.error);
        };
    });
}

function dbOperation(storeName, mode, operation) {
    return openDB().then(db => {
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, mode);
            const store = tx.objectStore(storeName);
            const result = operation(store);
            tx.oncomplete = () => resolve(result);
            tx.onerror = () => reject(tx.error);
        });
    });
}

const OfflineDB = {
    async save(storeName, data) {
        const items = Array.isArray(data) ? data : [data];
        return dbOperation(storeName, 'readwrite', store => {
            items.forEach(item => {
                const key = item.id || item._id || item.name_en || item.name || ('item_' + Date.now() + '_' + Math.random().toString(36).slice(2,8));
                if (!item.id) item.id = key;
                store.put(item);
            });
            return items.length;
        });
    },

    async getAll(storeName) {
        return dbOperation(storeName, 'readonly', store => {
            return new Promise((resolve, reject) => {
                const request = store.getAll();
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            });
        });
    },

    async get(storeName, id) {
        return dbOperation(storeName, 'readonly', store => {
            return new Promise((resolve, reject) => {
                const request = store.get(id);
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            });
        });
    },

    async delete(storeName, id) {
        return dbOperation(storeName, 'readwrite', store => {
            store.delete(id);
        });
    },

    async clear(storeName) {
        return dbOperation(storeName, 'readwrite', store => {
            store.clear();
        });
    },

    async addSyncQueue(action, storeName, data) {
        return dbOperation('syncQueue', 'readwrite', store => {
            store.add({
                action,
                storeName,
                data,
                timestamp: Date.now()
            });
        });
    },

    async getSyncQueue() {
        return this.getAll('syncQueue');
    },

    async clearSyncQueue() {
        return this.clear('syncQueue');
    },

    async getLastSync() {
        try {
            const val = localStorage.getItem(LAST_SYNC_KEY);
            return val ? parseInt(val) : 0;
        } catch (e) {
            return 0;
        }
    },

    async setLastSync(timestamp) {
        localStorage.setItem(LAST_SYNC_KEY, timestamp.toString());
    }
};

const SyncManager = {
    isOnline: false,

    init() {
        this.isOnline = navigator.onLine;
        window.addEventListener('online', () => {
            this.isOnline = true;
            this.sync();
            document.dispatchEvent(new CustomEvent('online-status', { detail: { online: true } }));
        });
        window.addEventListener('offline', () => {
            this.isOnline = false;
            document.dispatchEvent(new CustomEvent('online-status', { detail: { online: false } }));
        });
    },

    async sync() {
        if (!this.isOnline || typeof firebase === 'undefined' || !firebase.firestore) {
            return;
        }

        const db = firebase.firestore();

        try {
            await this.syncCollections(db, STORES.menuItems);
            await this.syncCollections(db, STORES.categories);
            await this.syncPendingData(db);

            await OfflineDB.setLastSync(Date.now());
            console.log('[Sync] Completed successfully');
            document.dispatchEvent(new CustomEvent('sync-complete'));
        } catch (error) {
            console.error('[Sync] Error:', error);
        }
    },

    async syncCollections(db, collection) {
        const lastSync = await OfflineDB.getLastSync();
        let query = db.collection(collection);

        if (lastSync > 0) {
            const lastSyncDate = new Date(lastSync);
            query = query.where('updatedAt', '>', lastSyncDate);
        }

        const snapshot = await query.get();

        if (snapshot.empty) return;

        const items = [];
        snapshot.forEach(doc => {
            const data = { id: doc.id, ...doc.data(), _fromFirebase: true };
            items.push(data);
        });

        if (items.length > 0) {
            await OfflineDB.save(collection, items);
            console.log(`[Sync] ${collection}: ${items.length} items synced`);
        }

        const allLocal = await OfflineDB.getAll(collection);
        const localMap = {};
        allLocal.forEach(item => localMap[item.id] = item);

        snapshot.forEach(doc => {
            delete localMap[doc.id];
        });

        for (const id in localMap) {
            const localItem = localMap[id];
            if (localItem && !localItem._fromFirebase && localItem.id) {
                await db.collection(collection).set(localItem).catch(() => {});
            }
        }
    },

    async syncPendingData(db) {
        const queue = await OfflineDB.getSyncQueue();

        if (queue.length === 0) return;

        for (const item of queue) {
            try {
                const data = { ...item.data };
                if (!data.id) {
                    data.id = 'pending_' + Date.now() + '_' + Math.random().toString(36).slice(2,8);
                }
                if (item.action === 'add') {
                    await db.collection(item.storeName).add(data);
                } else if (item.action === 'set') {
                    await db.collection(item.storeName).doc(data.id).set(data);
                } else if (item.action === 'delete') {
                    await db.collection(item.storeName).doc(data.id).delete();
                }
            } catch (err) {
                console.warn('[Sync] Failed to sync item:', err);
            }
        }

        await OfflineDB.clearSyncQueue();
        console.log(`[Sync] ${queue.length} pending items synced`);
    }
};

window.OfflineDB = OfflineDB;
window.SyncManager = SyncManager;
