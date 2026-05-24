<?php
// กำหนด Header
header('Content-Type: application/json');
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

error_reporting(0);
ini_set('display_errors', 0);

require_once 'config.php';
try {
    $pdo = new PDO("mysql:host=".DB_HOST.";dbname=".DB_NAME.";charset=".DB_CHAR, DB_USER, DB_PASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
} catch (PDOException $e) {
    http_response_code(500);
    die(json_encode(['message' => 'Database connection failed: ' . $e->getMessage()]));
}

// รับข้อมูล JSON
$data = json_decode(file_get_contents("php://input"), true);

// ตรวจสอบฟิลด์
if (
    !$data ||
    !isset($data['name']) ||
    !isset($data['surname']) ||
    !isset($data['username']) ||
    !isset($data['email']) ||
    !isset($data['password']) ||
    !isset($data['role']) ||
    !isset($data['phone']) ||
    !isset($data['authen_code'])
) {
    http_response_code(400);
    echo json_encode(['message' => 'All fields are required']);
    exit();
}

$name = $data['name'];
$surname = $data['surname'];
$username = $data['username'];
$phone = $data['phone'];
$email = $data['email'];
$password_input = $data['password'];
$role = $data['role'];
$authen_code = $data['authen_code'];

try {
    // ===== เช็ครหัสยืนยันจากตาราง authen =====
    $stmt = $pdo->query("SELECT * FROM authen LIMIT 1");
    $auth = $stmt->fetch(PDO::FETCH_ASSOC);

    $vol = strval($auth['aut_volunteer']);   // 222222
    $off = strval($auth['aut_officer']);     // 333333
    $input = trim(strval($authen_code));     // ที่ Flutter ส่งมา

    $valid = false;
    if ($role === "อสม." && $input === $vol) {
        $valid = true;
    } elseif ($role === "เจ้าหน้าที่รพสต." && $input === $off) {
        $valid = true;
    }

    if (!$valid) {
        http_response_code(400);
        echo json_encode(['message' => 'รหัสยืนยันไม่ถูกต้อง']);
        exit();
    }

    // ===== ตรวจสอบ email ซ้ำ =====
    $stmt = $pdo->prepare("SELECT COUNT(*) FROM staff WHERE stf_email = :stf_email");
    $stmt->bindParam(':stf_email', $email);
    $stmt->execute();
    if ($stmt->fetchColumn() > 0) {
        http_response_code(409);
        echo json_encode(['message' => 'Email already exists']);
        exit();
    }

    // ===== ตรวจสอบ username ซ้ำ =====
    $stmt = $pdo->prepare("SELECT COUNT(*) FROM staff WHERE stf_username = :stf_username");
    $stmt->bindParam(':stf_username', $username);
    $stmt->execute();
    if ($stmt->fetchColumn() > 0) {
        http_response_code(409);
        echo json_encode(['message' => 'Username already exists']);
        exit();
    }

    // ===== เข้ารหัส password =====
    $hashed_password = password_hash($password_input, PASSWORD_DEFAULT);

    // ===== Insert ลงตาราง staff =====
    $stmt = $pdo->prepare("INSERT INTO staff 
        (stf_fname, stf_lname, stf_username, stf_email, stf_password, stf_role, stf_phone) 
        VALUES (:stf_fname, :stf_lname, :stf_username, :stf_email, :stf_password, :stf_role, :stf_phone)");

    $stmt->bindParam(':stf_fname', $name);
    $stmt->bindParam(':stf_lname', $surname);
    $stmt->bindParam(':stf_username', $username);
    $stmt->bindParam(':stf_email', $email);
    $stmt->bindParam(':stf_password', $hashed_password);
    $stmt->bindParam(':stf_role', $role);
    $stmt->bindParam(':stf_phone', $phone);

    $stmt->execute();

    http_response_code(201);
    echo json_encode(['message' => 'User registered successfully']);

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Server error: ' . $e->getMessage()]);
}
?>
