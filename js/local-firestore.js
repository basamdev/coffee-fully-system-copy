// local-firestore.js — A Firestore-compatible client for the local PHP+MySQL backend.
// Implements the subset of the Firebase v8 (compat) API the app uses, so existing
// modules (orders.js, tables.js, captain, kitchen, cashier, admin) work unchanged
// over the café LAN with zero internet. Realtime is emulated via short polling.

(function () {
    'use strict';

    var POLL_MS = 1500;

    function post(apiUrl, body) {
        return fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        }).then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.json();
        }).then(function (j) {
            if (j && j.error) throw new Error(j.error);
            return j;
        });
    }

    function genId() {
        var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        var id = '';
        for (var i = 0; i < 20; i++) id += chars[Math.floor(Math.random() * chars.length)];
        return id;
    }

    // A Firestore-Timestamp-like wrapper so app code can call .toDate()/.seconds.
    function makeTs(ms) {
        return {
            seconds: Math.floor(ms / 1000),
            nanoseconds: 0,
            toDate: function () { return new Date(ms); },
            toMillis: function () { return ms; }
        };
    }

    // Convert app-side write values to the wire format the PHP backend understands.
    function convertForWrite(v) {
        if (v == null) return v;
        if (Array.isArray(v)) return v.map(convertForWrite);
        if (typeof v === 'object') {
            if (v.__pos_st__ === true) return { __server_ts__: true };
            if (typeof v.__pos_ts__ === 'number') return { __ts__: v.__pos_ts__ };
            // A Firestore-like timestamp coming back through a write path.
            if (typeof v.toMillis === 'function' && typeof v.seconds === 'number') {
                return { __ts__: v.toMillis() };
            }
            var o = {};
            for (var k in v) { if (Object.prototype.hasOwnProperty.call(v, k)) o[k] = convertForWrite(v[k]); }
            return o;
        }
        return v;
    }

    // Convert stored values from the backend into app-side values (wrap timestamps).
    function convertFromRead(v) {
        if (v == null) return v;
        if (Array.isArray(v)) return v.map(convertFromRead);
        if (typeof v === 'object') {
            if (typeof v.__ts__ === 'number') return makeTs(v.__ts__);
            var o = {};
            for (var k in v) { if (Object.prototype.hasOwnProperty.call(v, k)) o[k] = convertFromRead(v[k]); }
            return o;
        }
        return v;
    }

    function docSnapshot(id, data) {
        var exists = data != null;
        var conv = exists ? convertFromRead(data) : null;
        return {
            id: id,
            exists: exists,
            data: function () { return conv; },
            get: function (field) { return conv ? conv[field] : undefined; }
        };
    }

    function querySnapshot(docs) {
        var snaps = (docs || []).map(function (d) { return docSnapshot(d.id, d.data); });
        return {
            empty: snaps.length === 0,
            size: snaps.length,
            docs: snaps,
            forEach: function (cb) { snaps.forEach(function (s) { cb(s); }); }
        };
    }

    function pollLoop(fetchFn, onNext, onError) {
        var stopped = false;
        var last = null;
        function tick() {
            if (stopped) return;
            fetchFn().then(function (payload) {
                if (stopped) return;
                var sig = JSON.stringify(payload.sig);
                if (sig !== last) { last = sig; onNext(payload.snap); }
            }).catch(function (err) {
                if (!stopped && onError) onError(err);
            });
        }
        tick();
        var iv = setInterval(tick, POLL_MS);
        return function () { stopped = true; clearInterval(iv); };
    }

    function makeDocRef(apiUrl, collection, id) {
        return {
            id: id,
            _collection: collection,
            _id: id,
            get: function () {
                return post(apiUrl, { action: 'get', collection: collection, id: id })
                    .then(function (res) { return docSnapshot(id, res.exists ? res.data : null); });
            },
            set: function (data, opts) {
                var merge = opts && opts.merge;
                return post(apiUrl, { action: 'set', collection: collection, id: id, data: convertForWrite(data), merge: !!merge });
            },
            update: function (data) {
                return post(apiUrl, { action: 'update', collection: collection, id: id, data: convertForWrite(data) });
            },
            delete: function () {
                return post(apiUrl, { action: 'delete', collection: collection, id: id });
            },
            onSnapshot: function (onNext, onError) {
                return pollLoop(function () {
                    return post(apiUrl, { action: 'get', collection: collection, id: id }).then(function (res) {
                        return { sig: res, snap: docSnapshot(id, res.exists ? res.data : null) };
                    });
                }, onNext, onError);
            }
        };
    }

    function makeQuery(apiUrl, collection, filters, orderByField, orderDir, limitN) {
        filters = filters || [];
        function runQuery() {
            return post(apiUrl, {
                action: 'query', collection: collection, where: filters,
                orderBy: orderByField, dir: orderDir, limit: limitN
            });
        }
        return {
            _collection: collection,
            where: function (f, op, val) { return makeQuery(apiUrl, collection, filters.concat([[f, op, val]]), orderByField, orderDir, limitN); },
            orderBy: function (f, d) { return makeQuery(apiUrl, collection, filters, f, d || 'asc', limitN); },
            limit: function (n) { return makeQuery(apiUrl, collection, filters, orderByField, orderDir, n); },
            get: function () { return runQuery().then(function (res) { return querySnapshot(res.docs); }); },
            add: function (data) {
                return post(apiUrl, { action: 'add', collection: collection, data: convertForWrite(data) })
                    .then(function (res) { return makeDocRef(apiUrl, collection, res.id); });
            },
            doc: function (id) { return makeDocRef(apiUrl, collection, id != null ? String(id) : genId()); },
            onSnapshot: function (onNext, onError) {
                return pollLoop(function () {
                    return runQuery().then(function (res) { return { sig: res.docs, snap: querySnapshot(res.docs) }; });
                }, onNext, onError);
            }
        };
    }

    function makeBatch(apiUrl) {
        var ops = [];
        var batch = {
            set: function (ref, data) { ops.push({ type: 'set', collection: ref._collection, id: ref._id, data: convertForWrite(data) }); return batch; },
            update: function (ref, data) { ops.push({ type: 'update', collection: ref._collection, id: ref._id, data: convertForWrite(data) }); return batch; },
            delete: function (ref) { ops.push({ type: 'delete', collection: ref._collection, id: ref._id }); return batch; },
            commit: function () { return post(apiUrl, { action: 'batch', ops: ops }); }
        };
        return batch;
    }

    function createDb(apiUrl) {
        return {
            _apiUrl: apiUrl,
            _isLocal: true,
            collection: function (name) { return makeQuery(apiUrl, name, [], null, 'asc', 0); },
            batch: function () { return makeBatch(apiUrl); },
            settings: function () { /* no-op for local backend */ },
            enablePersistence: function () { return Promise.resolve(); }
        };
    }

    function ping(apiUrl) {
        return post(apiUrl, { action: 'ping' });
    }

    window.LocalFirestore = {
        createDb: createDb,
        ping: ping,
        serverTimestamp: function () { return { __pos_st__: true }; },
        timestampFromDate: function (d) { return { __pos_ts__: d.getTime() }; },
        timestampFromMillis: function (ms) { return { __pos_ts__: ms }; },
        convertForWrite: convertForWrite,
        convertFromRead: convertFromRead,
        makeTs: makeTs,
        setPollInterval: function (ms) { POLL_MS = ms; }
    };
})();
