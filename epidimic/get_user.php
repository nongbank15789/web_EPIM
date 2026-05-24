<?php
header('Content-Type: application/json');
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

require_once 'config.php';
try {
    $pdo = new PDO("mysql:host=".DB_HOST.";dbname=".DB_NAME.";charset=".DB_CHAR, DB_USER, DB_PASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
} catch (PDOException $e) {
    http_response_code(500);
    die(json_encode(['message' => 'Database connection failed: ' . $e->getMessage()]));
}

$id = isset($_GET['stf_id']) ? intval($_GET['stf_id']) : 0;

$stmt = $pdo->prepare("SELECT stf_id, stf_fname, stf_lname, stf_username, stf_email, stf_password, stf_avatar,stf_role, stf_phone 
                       FROM staff WHERE stf_id = :stf_id");
$stmt->bindParam(':stf_id', $id, PDO::PARAM_INT);
$stmt->execute();
$user = $stmt->fetch(PDO::FETCH_ASSOC);

if ($user) {
    echo json_encode([$user]);
} else {
    http_response_code(404);
    echo json_encode(['message' => 'User not found']);
}
