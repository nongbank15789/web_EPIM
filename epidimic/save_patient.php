<?php
// /api/save_patient.php
header('Content-Type: application/json; charset=utf-8');
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

// 💡 ถ้าคุณเปลี่ยนไปใช้ไฟล์ config.php แล้ว สามารถเปลี่ยนบรรทัดล่างนี้เป็น require_once 'config.php'; ได้เลยนะครับ
require_once 'config.php';

$in = json_decode(file_get_contents('php://input'), true);
if (!$in) { http_response_code(400); echo json_encode(['success'=>false,'error'=>'Invalid JSON']); exit; }

$pat_id = (int)($in['pat_id'] ?? 0);

// ===== สถานะ “หายแล้ว” คิดแบบสิ้นวัน =====
function isRecoveredEOD(?string $date): bool {
  if (!$date) return false;
  $s = trim($date);
  if ($s === '' || $s === '0000-00-00') return false;
  try {
    $dt = new DateTime($s);
    $eod = (clone $dt)->setTime(23,59,59);
    return (new DateTime('now')) >= $eod;
  } catch (Throwable $e) { return false; }
}
$recovered = isRecoveredEOD($in['pat_recovery_date'] ?? null);

// 🟢 1. ประกอบร่างที่อยู่แบบเต็ม (pat_address_full) อัตโนมัติเมื่อมีการแก้ไข
$addr_house_no = trim((string)($in['pat_address_house_no'] ?? ''));
$addr_moo      = trim((string)($in['pat_address_moo'] ?? ''));
$addr_village  = trim((string)($in['pat_address_village'] ?? ''));
$addr_soi      = trim((string)($in['pat_address_soi'] ?? ''));
$addr_road     = trim((string)($in['pat_address_road'] ?? ''));
$addr_sub      = trim((string)($in['pat_address_subdistrict'] ?? ''));
$addr_dist     = trim((string)($in['pat_address_district'] ?? ''));
$addr_prov     = trim((string)($in['pat_address_province'] ?? ''));
$addr_post     = trim((string)($in['pat_address_postcode'] ?? ''));

$parts = [];
if ($addr_house_no !== '') $parts[] = "บ้านเลขที่ $addr_house_no";
if ($addr_moo !== '')      $parts[] = "หมู่ $addr_moo";
if ($addr_village !== '')  $parts[] = "หมู่บ้าน $addr_village";
if ($addr_soi !== '')      $parts[] = "ซอย $addr_soi";
if ($addr_road !== '')     $parts[] = "ถนน $addr_road";
if ($addr_sub !== '')      $parts[] = "ต.$addr_sub";
if ($addr_dist !== '')     $parts[] = "อ.$addr_dist";
if ($addr_prov !== '')     $parts[] = "จ.$addr_prov";
if ($addr_post !== '')     $parts[] = $addr_post;

// ยัดที่อยู่ที่ประกอบเสร็จแล้ว กลับเข้าไปใน Array เพื่อเตรียม Save
$in['pat_address_full'] = implode(' ', $parts);


// 🟢 2. อัปเดตรายชื่อฟิลด์ (เพิ่ม 'pat_address_full' เข้าไปตอนท้าย)
$fields = [
  'pat_id','pat_name','pat_surname','pat_epidemic',
  'pat_sick_date',
  'pat_infection_date','pat_recovery_date','pat_phone',
  'pat_danger_level','pat_description','pat_danger_range','pat_latitude','pat_longitude',
  'pat_address_house_no','pat_address_soi','pat_address_road','pat_address_village','pat_address_moo',
  'pat_address_subdistrict','pat_address_district','pat_address_province','pat_address_postcode','pat_address_landmark',
  'pat_address_full' // <--- เพิ่มตรงนี้ สำคัญมาก!
];

function upsertWithId(PDO $pdo, string $table, array $fields, array $vals) {
  $cols = implode(',', $fields);
  $place = implode(',', array_map(fn($f)=>":$f", $fields));
  $updates = implode(',', array_map(fn($f)=>"$f=VALUES($f)", $fields));
  $sql = "INSERT INTO $table ($cols) VALUES ($place) ON DUPLICATE KEY UPDATE $updates";
  $stmt = $pdo->prepare($sql);
  $stmt->execute($vals);
}

try {
  $pdo->beginTransaction();

  if ($pat_id <= 0) {
    $target = $recovered ? 'patient_recovered' : 'patient';
    $cols = array_filter($fields, fn($f)=>$f!=='pat_id');
    $place = implode(',', array_map(fn($f)=>":$f", $cols));
    $sqlIns = "INSERT INTO $target (".implode(',',$cols).") VALUES ($place)";
    $stmt = $pdo->prepare($sqlIns);

    $params = [];
    foreach ($cols as $f) { $params[":$f"] = $in[$f] ?? ''; }
    $stmt->execute($params);

    $newId = (int)$pdo->lastInsertId();
    $pdo->commit();
    echo json_encode(['success'=>true,'moved_to'=>$target,'pat_id'=>$newId]);
    exit;
  }

  $vals = [];
  foreach ($fields as $f) { $vals[":$f"] = $in[$f] ?? ''; }
  $vals[':pat_id'] = $pat_id; 

  if ($recovered) {
    upsertWithId($pdo, 'patient_recovered', $fields, $vals);
    $pdo->prepare("DELETE FROM patient WHERE pat_id = :id")->execute([':id'=>$pat_id]);
    $pdo->commit();
    echo json_encode(['success'=>true,'moved_to'=>'patient_recovered','pat_id'=>$pat_id]);
  } else {
    upsertWithId($pdo, 'patient', $fields, $vals);
    $pdo->prepare("DELETE FROM patient_recovered WHERE pat_id = :id")->execute([':id'=>$pat_id]);
    $pdo->commit();
    echo json_encode(['success'=>true,'moved_to'=>'patient','pat_id'=>$pat_id]);
  }
} catch (Throwable $e) {
  $pdo->rollBack();
  http_response_code(500);
  echo json_encode(['success'=>false,'error'=>$e->getMessage()], JSON_UNESCAPED_UNICODE);
}