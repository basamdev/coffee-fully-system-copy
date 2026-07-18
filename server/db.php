<?php
// db.php — PDO/SQLite connection + automatic schema creation for the local POS backend.
//
// SQLite is used on purpose: it needs NO database server (no MySQL/MariaDB), just a
// single file on this PC. That makes the offline backend truly self-contained and
// avoids depending on XAMPP's MySQL. The whole POS lives in server/data/coffee_pos.sqlite.
//
// Every collection (orders, tables, sales, ...) is stored as JSON documents in one
// generic table, mirroring Firestore's document model.

function pos_db() {
    static $pdo = null;
    if ($pdo !== null) return $pdo;

    $dataDir = __DIR__ . '/data';
    if (!is_dir($dataDir)) {
        @mkdir($dataDir, 0775, true);
    }
    $dbFile = $dataDir . '/coffee_pos.sqlite';

    $pdo = new PDO('sqlite:' . $dbFile, null, null, array(
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ));

    // WAL mode allows concurrent readers while a write is happening — important when
    // several devices (captain, kitchen, cashier) poll at the same time.
    $pdo->exec('PRAGMA journal_mode = WAL');
    $pdo->exec('PRAGMA busy_timeout = 5000');
    $pdo->exec('PRAGMA synchronous = NORMAL');

    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS documents (
            collection TEXT NOT NULL,
            doc_id     TEXT NOT NULL,
            data       TEXT NOT NULL,
            created_ms INTEGER NOT NULL,
            updated_ms INTEGER NOT NULL,
            PRIMARY KEY (collection, doc_id)
        )"
    );
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_collection ON documents (collection)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_updated ON documents (collection, updated_ms)");

    return $pdo;
}
