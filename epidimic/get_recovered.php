<?php
// /api/get_recovered.php
header('Content-Type: application/json; charset=utf-8');
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

// ==== DB CONNECTION (แก้ให้ตรงกับของคุณ) ====
require_once 'config.php';
try {
  $pdo = new PDO("mysql:host=".DB_HOST.";dbname=".DB_NAME.";charset=".DB_CHAR, DB_USER, DB_PASS, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
  ]);
} catch (Throwable $e) {
  http_response_code(500);
  echo json_encode(['error' => 'DB connection failed', 'detail' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
  exit;
}

$search = isset($_GET['search']) ? trim($_GET['search']) : '';
$sql = "SELECT *
        FROM patient_recovered";
$params = [];

if ($search !== '') {
  $sql .= " WHERE pat_name LIKE :q
            OR pat_epidemic LIKE :q
            OR pat_phone LIKE :q
            OR pat_address_district LIKE :q
            OR pat_address_province LIKE :q";
  $params[':q'] = "%$search%";
}
$sql .= " ORDER BY pat_created_at DESC";

try {
  $stmt = $pdo->prepare($sql);
  $stmt->execute($params);
  $rows = $stmt->fetchAll();
  echo json_encode($rows, JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
  http_response_code(500);
  echo json_encode(['error' => 'Query failed', 'detail' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
}
