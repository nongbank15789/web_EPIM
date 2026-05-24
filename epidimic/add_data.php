<?php
// /api/add_data.php

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
  http_response_code(204);
  exit();
}

require_once 'config.php';
$conn = new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME);

if ($conn->connect_error) {
  http_response_code(500);
  echo json_encode(["success" => false, "message" => "Connection failed: " . $conn->connect_error], JSON_UNESCAPED_UNICODE);
  exit();
}
$conn->set_charset('utf8mb4');
date_default_timezone_set('Asia/Bangkok');

// GET: ดึงรายการโรค (🟢 อัปเดต: เรียงตามจำนวนคนป่วยที่เยอะที่สุดอยู่บนสุด)
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
  if (isset($_GET['mode']) && $_GET['mode'] === 'diseases') {
    $sql = "SELECT name FROM (
              SELECT TRIM(pat_epidemic) AS name, COUNT(*) AS cnt 
              FROM patient 
              WHERE pat_epidemic IS NOT NULL AND TRIM(pat_epidemic) <> '' 
              GROUP BY TRIM(pat_epidemic)
              
              UNION ALL
              
              SELECT TRIM(pat_epidemic) AS name, COUNT(*) AS cnt 
              FROM patient_recovered 
              WHERE pat_epidemic IS NOT NULL AND TRIM(pat_epidemic) <> '' 
              GROUP BY TRIM(pat_epidemic)
            ) AS t 
            GROUP BY name 
            ORDER BY SUM(cnt) DESC, name ASC";

    $result = $conn->query($sql);
    if ($result) {
      $diseases = [];
      while ($row = $result->fetch_assoc()) $diseases[] = $row['name'];
      echo json_encode($diseases, JSON_UNESCAPED_UNICODE);
    } else {
      http_response_code(500);
      echo json_encode(["success" => false, "message" => "Query error"], JSON_UNESCAPED_UNICODE);
    }
    $conn->close(); exit();
  }
  http_response_code(400); $conn->close(); exit();
}

// POST: เพิ่มข้อมูล
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $json_data = file_get_contents('php://input');
  $data = json_decode($json_data, true);
  if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(["success" => false, "message" => "Invalid JSON payload."], JSON_UNESCAPED_UNICODE);
    $conn->close(); exit();
  }

  // ฟิลด์บังคับ
  $required = [
    'pat_name', 'pat_epidemic', 'pat_infection_date', 'pat_recovery_date',
    'pat_phone', 'pat_danger_level', 'pat_latitude', 'pat_longitude'
  ];
  foreach ($required as $key) {
    if (!isset($data[$key]) || (is_string($data[$key]) && trim($data[$key]) === '')) {
      http_response_code(422);
      echo json_encode(["success" => false, "message" => "Missing required data: $key"], JSON_UNESCAPED_UNICODE);
      $conn->close(); exit();
    }
  }

  // ===== Map fields =====
  $name        = trim((string)$data['pat_name']);
  $surname     = trim((string)($data['pat_surname'] ?? '')); // ✅ รองรับนามสกุล
  $disease     = trim((string)$data['pat_epidemic']);
  $sickDate    = trim((string)($data['pat_sick_date'] ?? '')); // ✅ รองรับวันเริ่มป่วย
  
  $startDate   = trim((string)$data['pat_infection_date']);
  $healingDate = trim((string)$data['pat_recovery_date']);
  $phoneNumber = trim((string)$data['pat_phone']);
  $dangerLevel = trim((string)$data['pat_danger_level']);
  $latitude    = (float)$data['pat_latitude'];
  $longitude   = (float)$data['pat_longitude'];
  $dangerRange = isset($data['pat_danger_range']) ? (float)$data['pat_danger_range'] : 0.0;
  $description = trim((string)($data['pat_description'] ?? ''));

  // Address parts
  $addr_house_no       = trim((string)$data['pat_address_house_no']);
  $addr_moo            = trim((string)$data['pat_address_moo']);
  $addr_village        = trim((string)($data['pat_address_village'] ?? ''));
  $addr_soi            = trim((string)($data['pat_address_soi'] ?? ''));
  $addr_road           = trim((string)($data['pat_address_road'] ?? ''));
  $addr_subdistrict    = trim((string)$data['pat_address_subdistrict']);
  $addr_district       = trim((string)$data['pat_address_district']);
  $addr_province       = trim((string)$data['pat_address_province']);
  $addr_postcode       = trim((string)$data['pat_address_postcode']);
  $addr_landmark       = trim((string)($data['pat_address_landmark'] ?? ''));
  $addr_full           = trim((string)($data['pat_address_full'] ?? ''));

  // Compose Address if full is empty
  if ($addr_full === '') {
    $parts = [];
    if ($addr_house_no !== '')    $parts[] = "บ้านเลขที่ $addr_house_no";
    if ($addr_moo !== '')         $parts[] = "หมู่ $addr_moo";
    if ($addr_village !== '')     $parts[] = "หมู่บ้าน $addr_village";
    if ($addr_soi !== '')         $parts[] = "ซอย $addr_soi";
    if ($addr_road !== '')        $parts[] = "ถนน $addr_road";
    if ($addr_subdistrict !== '') $parts[] = "ต.$addr_subdistrict";
    if ($addr_district !== '')    $parts[] = "อ.$addr_district";
    if ($addr_province !== '')    $parts[] = "จ.$addr_province";
    if ($addr_postcode !== '')    $parts[] = $addr_postcode;
    $addr_full = implode(' ', $parts);
  }

  $isRecovered = false;
  if ($healingDate !== '' && $healingDate !== '0000-00-00') {
    try {
      $dt  = new DateTime($healingDate);
      $eod = (clone $dt)->setTime(23, 59, 59);
      $isRecovered = (new DateTime('now')) >= $eod;
    } catch (Throwable $e) {}
  }
  $targetTable = $isRecovered ? 'patient_recovered' : 'patient';

  // ✅ SQL INSERT: เพิ่ม pat_surname และ pat_sick_date
  // รวมทั้งหมด 23 คอลัมน์
  $sql = "INSERT INTO $targetTable
      (pat_name, pat_surname, pat_epidemic, pat_sick_date, pat_infection_date, pat_recovery_date, pat_phone,
       pat_danger_level, pat_latitude, pat_longitude, pat_danger_range, pat_description,
       pat_address_house_no, pat_address_soi, pat_address_road, pat_address_village, pat_address_moo,
       pat_address_subdistrict, pat_address_district, pat_address_province, pat_address_postcode,
       pat_address_landmark, pat_address_full)
      VALUES
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";

  $stmt = $conn->prepare($sql);
  if ($stmt === false) {
    http_response_code(500);
    echo json_encode(["success" => false, "message" => "Prepare failed: " . $conn->error], JSON_UNESCAPED_UNICODE);
    $conn->close(); exit();
  }

  // ✅ Bind Param: รวมทั้งหมด 23 ตัวแปร
  // s = 8 ตัวแรก (name, surname, epidemic, sickDate, infectionDate, recoveryDate, phone, dangerLevel)
  // d = 3 ตัว (lat, long, range)
  // s = 12 ตัวที่เหลือ (description + address parts)
  // รวม string type = "ssssssssddds" . "sssssssssss"
  
  $stmt->bind_param(
    "ssssssssddds" . "sssssssssss",
    $name, $surname, $disease, $sickDate, $startDate, $healingDate, $phoneNumber,
    $dangerLevel, $latitude, $longitude, $dangerRange, $description,
    $addr_house_no, $addr_soi, $addr_road, $addr_village, $addr_moo,
    $addr_subdistrict, $addr_district, $addr_province, $addr_postcode,
    $addr_landmark, $addr_full
  );

  if ($stmt->execute()) {
    echo json_encode([
      "success" => true,
      "message" => "Data saved successfully.",
      "id"      => $stmt->insert_id,
      "table"   => $targetTable
    ], JSON_UNESCAPED_UNICODE);
  } else {
    http_response_code(500);
    echo json_encode(["success" => false, "message" => "Execute failed: " . $stmt->error], JSON_UNESCAPED_UNICODE);
  }

  $stmt->close();
  $conn->close();
  exit();
}

http_response_code(405);
echo json_encode(["success" => false, "message" => "Method not allowed"], JSON_UNESCAPED_UNICODE);
$conn->close();
?>