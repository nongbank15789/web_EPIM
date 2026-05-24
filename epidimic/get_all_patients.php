<?php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
require_once 'config.php';

$mysqli = new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME);
$mysqli->set_charset("utf8mb4");

$sql = "
  SELECT pat_id, pat_name, pat_surname, pat_epidemic, pat_sick_date, pat_infection_date, pat_recovery_date, pat_phone, pat_danger_level, pat_description, pat_danger_range, pat_latitude, pat_longitude, pat_address_house_no, pat_address_soi, pat_address_road, pat_address_village, pat_address_moo, pat_address_subdistrict, pat_address_district, pat_address_province, pat_address_postcode, pat_address_landmark, pat_address_full, pat_created_at, pat_moved_at, 0 AS is_recovered 
  FROM patient
  UNION ALL
  SELECT pat_id, pat_name, pat_surname, pat_epidemic, pat_sick_date, pat_infection_date, pat_recovery_date, pat_phone, pat_danger_level, pat_description, pat_danger_range, pat_latitude, pat_longitude, pat_address_house_no, pat_address_soi, pat_address_road, pat_address_village, pat_address_moo, pat_address_subdistrict, pat_address_district, pat_address_province, pat_address_postcode, pat_address_landmark, pat_address_full, pat_created_at, pat_moved_at, 1 AS is_recovered 
  FROM patient_recovered
";

$res = $mysqli->query($sql);
$out = [];
if ($res) {
  while ($row = $res->fetch_assoc()) $out[] = $row;
}
echo json_encode($out);
$mysqli->close();
?>