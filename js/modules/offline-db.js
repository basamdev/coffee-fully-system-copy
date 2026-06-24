// offline-db.js — IndexedDB local database for offline support
// Handles offline data storage and sync with Firebase

(function() {
    'use strict';

    var DB_NAME = 'AliCoffeeOfflineDB';
    var DB_VERSION = 2;
    var db = null;
    var isOnline = navigator.onLine;
    var syncQueue = [];

    var STORES = {
        orders: 'orders',
        items: 'items',
        categories: 'categories',
        tables: 'tables',
        income: 'income',
        completedOrders: 'completedOrders',
        users: 'users',
        staff_employees: 'staff_employees',
        staff_schedules: 'staff_schedules',
        staff_attendance: 'staff_attendance',
        staff_leaves: 'staff_leaves',
        staff_salaries: 'staff_salaries',
        syncQueue: 'syncQueue'
    };

    function initDB() {
        return new Promise(function(resolve, reject) {
            var request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = function() {
                console.error('IndexedDB error:', request.error);
                reject(request.error);
            };

            request.onsuccess = function() {
                db = request.result;
                console.log('IndexedDB initialized successfully');
                resolve(db);
            };

            request.onupgradeneeded = function(event) {
                var database = event.target.result;
                var existingStores = [...database.objectStoreNames];
                existingStores.forEach(function(name) {
                    database.deleteObjectStore(name);
                });
                Object.keys(STORES).forEach(function(storeName) {
                    database.createObjectStore(storeName, { keyPath: 'id' });
                });
                console.log('IndexedDB schema upgraded');
            };
        });
    }

    function ensureDB() {
        if (db) return Promise.resolve(db);
        return initDB();
    }

    function add(storeName, data) {
        return ensureDB().then(function() {
            return new Promise(function(resolve, reject) {
                var item = {
                    ...data,
                    synced: false,
                    updatedAt: Date.now()
                };
                if (!item.id) {
                    item.id = 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
                }
                var transaction = db.transaction([storeName], 'readwrite');
                var store = transaction.objectStore(storeName);
                var request = store.add(item);
                request.onsuccess = function() { resolve(request.result); };
                request.onerror = function() { reject(request.error); };
            });
        });
    }

    function getAll(storeName) {
        return ensureDB().then(function() {
            return new Promise(function(resolve, reject) {
                var transaction = db.transaction([storeName], 'readonly');
                var store = transaction.objectStore(storeName);
                var request = store.getAll();
                request.onsuccess = function() { resolve(request.result); };
                request.onerror = function() { reject(request.error); };
            });
        });
    }

    function update(storeName, data) {
        return ensureDB().then(function() {
            return new Promise(function(resolve, reject) {
                var item = {
                    ...data,
                    synced: false,
                    updatedAt: Date.now()
                };
                if (!item.id) {
                    item.id = 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
                }
                var transaction = db.transaction([storeName], 'readwrite');
                var store = transaction.objectStore(storeName);
                var request = store.put(item);
                request.onsuccess = function() { resolve(request.result); };
                request.onerror = function() { reject(request.error); };
            });
        });
    }

    function remove(storeName, id) {
        return ensureDB().then(function() {
            return new Promise(function(resolve, reject) {
                var transaction = db.transaction([storeName], 'readwrite');
                var store = transaction.objectStore(storeName);
                var request = store.delete(id);
                request.onsuccess = function() { resolve(); };
                request.onerror = function() { reject(request.error); };
            });
        });
    }

    function addToSyncQueue(operation) {
        syncQueue.push(operation);
        localStorage.setItem('syncQueue', JSON.stringify(syncQueue));
    }

    function getSyncQueue() {
        var saved = localStorage.getItem('syncQueue');
        if (saved) {
            syncQueue = JSON.parse(saved);
        }
        return syncQueue;
    }

    function clearSyncQueue() {
        syncQueue = [];
        localStorage.removeItem('syncQueue');
    }

    function setupNetworkMonitoring() {
        window.addEventListener('online', function() {
            isOnline = true;
            console.log('Network is online');
            updateOfflineIndicator(false);
            syncData();
        });

        window.addEventListener('offline', function() {
            isOnline = false;
            console.log('Network is offline');
            updateOfflineIndicator(true);
        });

        updateOfflineIndicator(!navigator.onLine);
    }

    function updateOfflineIndicator(isOffline) {
        var indicator = document.getElementById('offlineIndicator');
        if (!indicator) {
            indicator = document.createElement('div');
            indicator.id = 'offlineIndicator';
            indicator.style.cssText = 'position:fixed;top:52px;left:0;right:0;padding:8px;background:#F44336;color:#fff;text-align:center;font-weight:700;z-index:9999;display:none;font-size:0.75rem;';
            document.body.appendChild(indicator);
        }

        if (isOffline) {
            indicator.textContent = '⚠️ Offline — Changes will sync when connection returns';
            indicator.style.display = 'block';
        } else {
            indicator.style.display = 'none';
        }
    }

    function syncData() {
        if (!isOnline || !window.firebase || !window.firebase.firestore) return;

        console.log('Starting data sync...');
        var firestore = firebase.firestore();
        var queue = getSyncQueue();

        if (queue.length === 0) {
            console.log('No data to sync');
            return;
        }

        var processed = 0;
        var errors = 0;

        queue.forEach(function(operation) {
            var collection = operation.collection;
            var data = operation.data;
            var type = operation.type;

            var promise;
            if (type === 'add') {
                promise = firestore.collection(collection).add(data);
            } else if (type === 'update') {
                promise = firestore.collection(collection).doc(data.id).update(data);
            } else if (type === 'delete') {
                promise = firestore.collection(collection).doc(data.id).delete();
            }

            if (promise) {
                promise.then(function() {
                    processed++;
                    console.log('Synced:', type, collection);
                    if (processed + errors === queue.length) {
                        clearSyncQueue();
                        console.log('Sync completed');
                    }
                }).catch(function(error) {
                    errors++;
                    console.error('Sync error:', error);
                });
            }
        });
    }

    window.OfflineDB = {
        init: initDB,
        add: add,
        getAll: getAll,
        update: update,
        remove: remove,
        addToSyncQueue: addToSyncQueue,
        getSyncQueue: getSyncQueue,
        clearSyncQueue: clearSyncQueue,
        syncData: syncData,
        isOnline: function() { return isOnline; },
        setupNetworkMonitoring: setupNetworkMonitoring
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            initDB().then(function() {
                setupNetworkMonitoring();
            }).catch(function(error) {
                console.error('Failed to initialize offline DB:', error);
            });
        });
    } else {
        initDB().then(function() {
            setupNetworkMonitoring();
        }).catch(function(error) {
            console.error('Failed to initialize offline DB:', error);
        });
    }

})();
