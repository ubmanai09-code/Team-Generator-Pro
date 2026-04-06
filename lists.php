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
$pass = 'TGDB@$e2404';   // ← same password as rooms.php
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

$pdo->exec("
    CREATE TABLE IF NOT EXISTS cloud_lists (
        name       VARCHAR(60)   NOT NULL PRIMARY KEY,
        players    LONGTEXT      NOT NULL,
        pin_hash   VARCHAR(255)  NULL,
        player_cnt SMALLINT      NOT NULL DEFAULT 0,
        updated_at TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
                                 ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
");

// ── GET → all lists, or one by name ─────────────────────────────
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (!empty($_GET['name'])) {
        $name = trim($_GET['name']);
        $pin  = $_GET['pin'] ?? '';
        $stmt = $pdo->prepare("SELECT players, pin_hash FROM cloud_lists WHERE name = ?");
        $stmt->execute([$name]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) fail('List not found', 404);
        if ($row['pin_hash'] && !password_verify($pin, $row['pin_hash']))
            fail('Wrong PIN', 403);
        echo $row['players'];   // returns raw JSON array of players
    } else {
        $stmt = $pdo->query("
            SELECT name, player_cnt,
                   (pin_hash IS NOT NULL) AS has_pin,
                   updated_at
            FROM cloud_lists
            ORDER BY updated_at DESC
        ");
        echo json_encode($stmt->fetchAll(PDO::FETCH_ASSOC));
    }
    exit;
}

// ── POST → save / update list ────────────────────────────────────
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $body = json_decode(file_get_contents('php://input'), true);
    if (!$body || !isset($body['name'], $body['players']) || !is_array($body['players']))
        fail('Invalid payload');

    $name = trim($body['name'] ?? '');
    if (!$name || mb_strlen($name) > 60) fail('Invalid name');

    $players = array_values(array_filter($body['players'], fn($p) =>
        is_array($p) && isset($p['name']) && is_string($p['name']) && trim($p['name']) !== ''
    ));
    if (count($players) > 500) fail('Too many players');

    $pin = $body['pin'] ?? '';

    // Check if list already exists
    $stmt = $pdo->prepare("SELECT pin_hash FROM cloud_lists WHERE name = ?");
    $stmt->execute([$name]);
    $existing = $stmt->fetch(PDO::FETCH_ASSOC);

    $pinHash = null;
    if ($existing) {
        // Verify PIN if the list is protected
        if ($existing['pin_hash'] && !password_verify($pin, $existing['pin_hash']))
            fail('Wrong PIN', 403);
        $pinHash = $existing['pin_hash'];   // keep existing hash
    } else {
        // New list — hash the PIN if one was provided
        $pinHash = ($pin !== '') ? password_hash($pin, PASSWORD_DEFAULT) : null;
    }

    $data = json_encode($players);
    $cnt  = count($players);

    $stmt = $pdo->prepare("
        INSERT INTO cloud_lists (name, players, pin_hash, player_cnt)
        VALUES (?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            players    = ?,
            pin_hash   = ?,
            player_cnt = ?,
            updated_at = NOW()
    ");
    $stmt->execute([$name, $data, $pinHash, $cnt, $data, $pinHash, $cnt]);

    echo json_encode(['ok' => true]);
    exit;
}

fail('Method not allowed', 405);
