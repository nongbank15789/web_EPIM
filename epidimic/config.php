<?php
// ไฟล์ config.php
header('Content-Type: application/json; charset=utf-8');

// ตั้งค่าฐานข้อมูล (เวลาขึ้นโฮสต์จริง ให้มาแก้แค่ 4 บรรทัดนี้)
define('DB_HOST', 'localhost');
define('DB_USER', 'zteypszw_marking_point');
define('DB_PASS', 'thanaphon15789');
define('DB_NAME', 'zteypszw_marking_point');
define('DB_CHAR', 'utf8mb4');

// ==========================================
// ส่วนเชื่อมต่อฐานข้อมูล (สร้างตัวแปร $pdo)
// ==========================================
try {
    $dsn = "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=" . DB_CHAR;
    $pdo = new PDO($dsn, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false, 
        'error' => 'Database connection failed', 
        'detail' => $e->getMessage()
    ], JSON_UNESCAPED_UNICODE);
    exit;
}
?>