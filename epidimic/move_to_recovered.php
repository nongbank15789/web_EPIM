<?php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit; }

require_once 'config.php'; 

$raw = file_get_contents('php://input');
$body = json_decode($raw, true);
$pat_id = intval($body['pat_id'] ?? 0);

if ($pat_id <= 0) { 
    http_response_code(400); 
    echo json_encode(["error"=>"Invalid ID"]); 
    exit; 
}

try {
    $pdo->beginTransaction();

    // 🚀 เพิ่มคอลัมน์ pat_created_at ต่อท้ายเข้าไป เพื่อก๊อปปี้วันเวลาที่บันทึกผู้ป่วยครั้งแรกมาด้วย
    $columns = "pat_name, pat_surname, pat_epidemic, pat_sick_date, pat_infection_date, pat_recovery_date, pat_phone, pat_danger_level, pat_description, pat_danger_range, pat_latitude, pat_longitude, pat_address_house_no, pat_address_soi, pat_address_road, pat_address_village, pat_address_moo, pat_address_subdistrict, pat_address_district, pat_address_province, pat_address_postcode, pat_address_landmark, pat_address_full, pat_created_at";
    
    // ยิงคำสั่งย้ายข้อมูล
    $stmt1 = $pdo->prepare("INSERT INTO patient_recovered ($columns) SELECT $columns FROM patient WHERE pat_id = :id");
    $stmt1->execute([':id' => $pat_id]);

    if ($stmt1->rowCount() <= 0) {
        throw new Exception("ไม่พบข้อมูลผู้ป่วยรหัสนี้ในตารางหลัก");
    }

    // ลบออกจากตาราง patient (อ้างอิงจาก ID เดิม)
    $stmt2 = $pdo->prepare("DELETE FROM patient WHERE pat_id = :id");
    $stmt2->execute([':id' => $pat_id]);

    $pdo->commit();
    echo json_encode(["ok"=>true]);

} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    echo json_encode(["ok"=>false, "error"=>$e->getMessage()], JSON_UNESCAPED_UNICODE);
}
?>