<?php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

require_once 'config.php';
try {
    $pdo = new PDO("mysql:host=".DB_HOST.";dbname=".DB_NAME.";charset=".DB_CHAR, DB_USER, DB_PASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["success" => false, "error" => "DB connection failed: " . $e->getMessage()]);
    exit;
}

if (!isset($_POST['stf_id'])) {
    echo json_encode(["success" => false, "error" => "user_id required"]);
    exit;
}

$user_id = intval($_POST['stf_id']);

// ตรวจสอบไฟล์ที่อัปโหลด
if (!isset($_FILES['stf_avatar'])) {
    echo json_encode(["success" => false, "error" => "No file uploaded"]);
    exit;
}

// โฟลเดอร์เก็บไฟล์
$uploadDir = "uploads/";
if (!is_dir($uploadDir)) {
    mkdir($uploadDir, 0777, true);
}

$fileName = time() . "_" . basename($_FILES["stf_avatar"]["name"]);
$targetPath = $uploadDir . $fileName;

if (move_uploaded_file($_FILES["stf_avatar"]["tmp_name"], $targetPath)) {
    // อัปเดต avatar ลง DB
    $stmt = $pdo->prepare("UPDATE staff SET stf_avatar = :stf_avatar WHERE stf_id = :stf_id");
    $stmt->bindParam(':stf_avatar', $targetPath, PDO::PARAM_STR);
    $stmt->bindParam(':stf_id', $user_id, PDO::PARAM_INT);

    if ($stmt->execute()) {
        echo json_encode([
            "success" => true,
            "stf_avatar" => $targetPath
        ]);
    } else {
        echo json_encode(["success" => false, "error" => "DB update failed"]);
    }
} else {
    echo json_encode(["success" => false, "error" => "Upload failed"]);
}
