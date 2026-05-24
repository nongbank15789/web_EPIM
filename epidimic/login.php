<?php
// กำหนด Header เพื่ออนุญาตการเชื่อมต่อจากแอป Flutter
header('Content-Type: application/json');
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

// ปิดการแสดงผลข้อผิดพลาด
error_reporting(0);
ini_set('display_errors', 0);


if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}
// ข้อมูลการเชื่อมต่อฐานข้อมูล XAMPP
require_once 'config.php';
try {
    $pdo = new PDO("mysql:host=".DB_HOST.";dbname=".DB_NAME.";charset=".DB_CHAR, DB_USER, DB_PASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
} catch (PDOException $e) {
    http_response_code(500);
    die(json_encode(['message' => 'Database connection failed: ' . $e->getMessage()]));
}

// รับข้อมูล JSON จาก Flutter
$data = json_decode(file_get_contents("php://input"), true);

// ตรวจสอบว่ามีข้อมูล username และ password ครบถ้วนหรือไม่
if (!$data || !isset($data['username']) || !isset($data['password'])) {
    http_response_code(400); // Bad Request
    echo json_encode(['message' => 'Username and password are required']);
    exit();
}

$username = $data['username'];
$password_input = $data['password'];

try {
    // ค้นหาผู้ใช้จาก username
    $stmt = $pdo->prepare("SELECT * FROM staff WHERE stf_username = :username");
    $stmt->bindParam(':username', $username);
    $stmt->execute();
    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$user) {
        // ถ้าไม่พบผู้ใช้
        http_response_code(401);
        echo json_encode(['message' => 'Invalid username or password']);
        exit();
    }

    // ตรวจสอบรหัสผ่านด้วย password_verify()
    if (password_verify($password_input, $user['stf_password'])) {
        // ถ้าล็อกอินสำเร็จ
        http_response_code(200);
        echo json_encode(['message' => 'Login successful', 'stf_id' => (int)$user['stf_id']]);
    } else {
        // ถ้ารหัสผ่านไม่ถูกต้อง
        http_response_code(401);
        echo json_encode(['message' => 'Invalid username or password']);
    }

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Server error: ' . $e->getMessage()]);
}
?>