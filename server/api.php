<?php
// api.php — Firestore-compatible REST endpoint for the local POS backend.
// Accepts a JSON body: { action, collection, id, data, where, orderBy, dir, limit, ops }
// Mirrors the subset of the Firestore API the app uses:
//   query / get / add / set / update / delete / batch / ping

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

require __DIR__ . '/db.php';

function now_ms() { return (int) round(microtime(true) * 1000); }

// Recursively replace serverTimestamp sentinels with a concrete timestamp value.
function resolve_sentinels($value, $nowMs) {
    if (is_array($value)) {
        if (isset($value['__server_ts__']) && $value['__server_ts__'] === true) {
            return array('__ts__' => $nowMs);
        }
        $out = array();
        foreach ($value as $k => $v) {
            $out[$k] = resolve_sentinels($v, $nowMs);
        }
        return $out;
    }
    return $value;
}

// Extract a comparable scalar (timestamps stored as {__ts__: ms} become the ms number).
function comparable($v) {
    if (is_array($v) && isset($v['__ts__'])) return $v['__ts__'];
    if (is_bool($v)) return $v ? 1 : 0;
    return $v;
}

function gen_id() {
    $chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    $id = '';
    for ($i = 0; $i < 20; $i++) {
        $id .= $chars[random_int(0, strlen($chars) - 1)];
    }
    return $id;
}

function json_out($obj) {
    echo json_encode($obj, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_err($msg, $code = 400) {
    http_response_code($code);
    echo json_encode(array('error' => $msg), JSON_UNESCAPED_UNICODE);
    exit;
}

$raw = file_get_contents('php://input');
$req = json_decode($raw, true);
if (!is_array($req)) $req = array();

$action = isset($req['action']) ? $req['action'] : '';

try {
    $pdo = pos_db();
} catch (Exception $e) {
    json_err('DB connection failed: ' . $e->getMessage(), 500);
}

// Load an entire collection as [ ['id'=>, 'data'=>array], ... ]
function load_collection($pdo, $collection) {
    $stmt = $pdo->prepare('SELECT doc_id, data FROM documents WHERE collection = ?');
    $stmt->execute(array($collection));
    $rows = $stmt->fetchAll();
    $out = array();
    foreach ($rows as $r) {
        $data = json_decode($r['data'], true);
        if (!is_array($data)) $data = array();
        $out[] = array('id' => $r['doc_id'], 'data' => $data);
    }
    return $out;
}

function apply_filters($docs, $wheres, $orderBy, $dir, $limit) {
    // where: array of [field, op, value]
    if (is_array($wheres)) {
        foreach ($wheres as $w) {
            if (!is_array($w) || count($w) < 3) continue;
            $field = $w[0];
            $op = $w[1];
            $val = $w[2];
            $docs = array_values(array_filter($docs, function ($doc) use ($field, $op, $val) {
                $fv = isset($doc['data'][$field]) ? $doc['data'][$field] : null;
                $cfv = comparable($fv);
                if ($op === '==') return $cfv == $val;
                if ($op === '!=') return $cfv != $val;
                if ($op === 'in') return is_array($val) && in_array($cfv, $val);
                if ($op === '>') return $cfv > $val;
                if ($op === '>=') return $cfv >= $val;
                if ($op === '<') return $cfv < $val;
                if ($op === '<=') return $cfv <= $val;
                return true;
            }));
        }
    }

    if ($orderBy) {
        $d = ($dir === 'desc') ? -1 : 1;
        usort($docs, function ($a, $b) use ($orderBy, $d) {
            $av = comparable(isset($a['data'][$orderBy]) ? $a['data'][$orderBy] : null);
            $bv = comparable(isset($b['data'][$orderBy]) ? $b['data'][$orderBy] : null);
            if ($av == $bv) return 0;
            if ($av === null) return 1 * $d;
            if ($bv === null) return -1 * $d;
            return ($av < $bv ? -1 : 1) * $d;
        });
    }

    if ($limit && $limit > 0) {
        $docs = array_slice($docs, 0, $limit);
    }
    return $docs;
}

function do_add($pdo, $collection, $data, $id = null) {
    $nowMs = now_ms();
    $data = resolve_sentinels($data, $nowMs);
    if (!$id) $id = gen_id();
    $stmt = $pdo->prepare(
        'INSERT INTO documents (collection, doc_id, data, created_ms, updated_ms)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(collection, doc_id) DO UPDATE SET data = excluded.data, updated_ms = excluded.updated_ms'
    );
    $stmt->execute(array($collection, $id, json_encode($data, JSON_UNESCAPED_UNICODE), $nowMs, $nowMs));
    return $id;
}

function do_update($pdo, $collection, $id, $patch) {
    $nowMs = now_ms();
    $patch = resolve_sentinels($patch, $nowMs);
    $stmt = $pdo->prepare('SELECT data FROM documents WHERE collection = ? AND doc_id = ?');
    $stmt->execute(array($collection, $id));
    $row = $stmt->fetch();
    $existing = $row ? json_decode($row['data'], true) : array();
    if (!is_array($existing)) $existing = array();
    // Shallow merge (Firestore update semantics for top-level fields).
    foreach ($patch as $k => $v) { $existing[$k] = $v; }
    $created = $row ? null : $nowMs;
    if ($row) {
        $up = $pdo->prepare('UPDATE documents SET data = ?, updated_ms = ? WHERE collection = ? AND doc_id = ?');
        $up->execute(array(json_encode($existing, JSON_UNESCAPED_UNICODE), $nowMs, $collection, $id));
    } else {
        $ins = $pdo->prepare('INSERT INTO documents (collection, doc_id, data, created_ms, updated_ms) VALUES (?, ?, ?, ?, ?)');
        $ins->execute(array($collection, $id, json_encode($existing, JSON_UNESCAPED_UNICODE), $nowMs, $nowMs));
    }
    return true;
}

function do_delete($pdo, $collection, $id) {
    $stmt = $pdo->prepare('DELETE FROM documents WHERE collection = ? AND doc_id = ?');
    $stmt->execute(array($collection, $id));
    return true;
}

switch ($action) {
    case 'ping':
        json_out(array('ok' => true, 'ts' => now_ms()));
        break;

    case 'query':
        $collection = isset($req['collection']) ? $req['collection'] : '';
        if (!$collection) json_err('collection required');
        $docs = load_collection($pdo, $collection);
        $docs = apply_filters(
            $docs,
            isset($req['where']) ? $req['where'] : array(),
            isset($req['orderBy']) ? $req['orderBy'] : null,
            isset($req['dir']) ? $req['dir'] : 'asc',
            isset($req['limit']) ? intval($req['limit']) : 0
        );
        json_out(array('docs' => $docs));
        break;

    case 'changed':
        // Return docs updated after a given timestamp (for efficient local → cloud sync).
        $collection = isset($req['collection']) ? $req['collection'] : '';
        if (!$collection) json_err('collection required');
        $since = isset($req['since']) ? intval($req['since']) : 0;
        $stmt = $pdo->prepare('SELECT doc_id, data FROM documents WHERE collection = ? AND updated_ms > ? ORDER BY updated_ms ASC');
        $stmt->execute(array($collection, $since));
        $rows = $stmt->fetchAll();
        $out = array();
        foreach ($rows as $r) {
            $data = json_decode($r['data'], true);
            $out[] = array('id' => $r['doc_id'], 'data' => is_array($data) ? $data : array());
        }
        json_out(array('docs' => $out));
        break;

    case 'get':
        $collection = isset($req['collection']) ? $req['collection'] : '';
        $id = isset($req['id']) ? $req['id'] : '';
        if (!$collection || $id === '') json_err('collection and id required');
        $stmt = $pdo->prepare('SELECT data FROM documents WHERE collection = ? AND doc_id = ?');
        $stmt->execute(array($collection, $id));
        $row = $stmt->fetch();
        if (!$row) json_out(array('exists' => false, 'id' => $id, 'data' => null));
        $data = json_decode($row['data'], true);
        json_out(array('exists' => true, 'id' => $id, 'data' => is_array($data) ? $data : array()));
        break;

    case 'add':
        $collection = isset($req['collection']) ? $req['collection'] : '';
        if (!$collection) json_err('collection required');
        $data = isset($req['data']) ? $req['data'] : array();
        $id = do_add($pdo, $collection, $data);
        json_out(array('id' => $id));
        break;

    case 'set':
        $collection = isset($req['collection']) ? $req['collection'] : '';
        $id = isset($req['id']) ? $req['id'] : '';
        if (!$collection || $id === '') json_err('collection and id required');
        $data = isset($req['data']) ? $req['data'] : array();
        if (isset($req['merge']) && $req['merge']) {
            do_update($pdo, $collection, $id, $data);
        } else {
            do_add($pdo, $collection, $data, $id);
        }
        json_out(array('id' => $id));
        break;

    case 'update':
        $collection = isset($req['collection']) ? $req['collection'] : '';
        $id = isset($req['id']) ? $req['id'] : '';
        if (!$collection || $id === '') json_err('collection and id required');
        $data = isset($req['data']) ? $req['data'] : array();
        do_update($pdo, $collection, $id, $data);
        json_out(array('id' => $id));
        break;

    case 'delete':
        $collection = isset($req['collection']) ? $req['collection'] : '';
        $id = isset($req['id']) ? $req['id'] : '';
        if (!$collection || $id === '') json_err('collection and id required');
        do_delete($pdo, $collection, $id);
        json_out(array('ok' => true));
        break;

    case 'batch':
        $ops = isset($req['ops']) ? $req['ops'] : array();
        if (!is_array($ops)) json_err('ops must be an array');
        $pdo->beginTransaction();
        try {
            foreach ($ops as $op) {
                $type = isset($op['type']) ? $op['type'] : '';
                $collection = isset($op['collection']) ? $op['collection'] : '';
                $id = isset($op['id']) ? $op['id'] : null;
                $data = isset($op['data']) ? $op['data'] : array();
                if ($type === 'set') {
                    do_add($pdo, $collection, $data, $id);
                } else if ($type === 'update') {
                    do_update($pdo, $collection, $id, $data);
                } else if ($type === 'delete') {
                    do_delete($pdo, $collection, $id);
                } else if ($type === 'add') {
                    do_add($pdo, $collection, $data);
                }
            }
            $pdo->commit();
        } catch (Exception $e) {
            $pdo->rollBack();
            json_err('batch failed: ' . $e->getMessage(), 500);
        }
        json_out(array('ok' => true));
        break;

    default:
        json_err('Unknown action: ' . $action);
}
