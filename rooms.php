<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

// ── DB credentials ──────────────────────────────────────────────
$host = '127.0.0.1';
$db   = 'u294158251_team_generator';
$user = 'u294158251_tg_admin';
$pass = 'TGDB@$e2404';   // ← replace with your DB password
// ────────────────────────────────────────────────────────────────

function fail($msg, $code = 400) {
    http_response_code($code);
    echo json_encode(['error' => $msg]);
    exit;
}

try {
    $pdo = new PDO("mysql:host=$host;dbname=$db;charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE          => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
} catch (Exception $e) {
    fail('DB connection failed', 500);
}

// Create table once
$pdo->exec("
    CREATE TABLE IF NOT EXISTS rooms (
        code       CHAR(6)      NOT NULL PRIMARY KEY,
        data       LONGTEXT     NOT NULL,
        updated_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
                                ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
");

// Auto-clean rooms older than 30 days
$pdo->exec("DELETE FROM rooms WHERE updated_at < NOW() - INTERVAL 30 DAY");

// ── GET ?code=XXXXXX  → return room data ─────────────────────────
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $code = strtoupper(preg_replace('/[^A-Z0-9]/', '', $_GET['code'] ?? ''));
    if (strlen($code) !== 6) fail('Invalid code');

    $stmt = $pdo->prepare("SELECT data FROM rooms WHERE code = ?");
    $stmt->execute([$code]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row) fail('Room not found', 404);

    echo $row['data'];
    exit;
}

// ── POST {code, players}  → save / update room ───────────────────
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $body = json_decode(file_get_contents('php://input'), true);
    if (!$body || !isset($body['code'], $body['players']) || !is_array($body['players']))
        fail('Invalid payload');

    $code = strtoupper(preg_replace('/[^A-Z0-9]/', '', $body['code']));
    if (strlen($code) !== 6) fail('Invalid code');

    // Sanitise each player entry
    $players = array_values(array_filter($body['players'], fn($p) =>
        is_array($p) && isset($p['name']) && is_string($p['name']) && trim($p['name']) !== ''
    ));
    if (count($players) > 500) fail('Too many players');

    $data = json_encode([
        'players'  => $players,
        'savedAt'  => date('c'),
    ]);

    $stmt = $pdo->prepare("
        INSERT INTO rooms (code, data) VALUES (?, ?)
        ON DUPLICATE KEY UPDATE data = ?, updated_at = NOW()
    ");
    $stmt->execute([$code, $data, $data]);

    echo json_encode(['ok' => true, 'code' => $code]);
    exit;
}

fail('Method not allowed', 405);
