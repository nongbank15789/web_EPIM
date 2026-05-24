<?php
header('Content-Type: application/json');
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

require_once 'config.php';
$conn = new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME);
if ($conn->connect_error) {
    die(json_encode(["error" => "Connection failed: " . $conn->connect_error]));
}
$conn->set_charset("utf8mb4");

$searchQuery = isset($_GET['search']) ? $conn->real_escape_string($_GET['search']) : '';

$sql = "SELECT * FROM patient";
if (!empty($searchQuery)) {
    $like = "%$searchQuery%";
    $sql .= " WHERE pat_name LIKE '$like'
              OR pat_epidemic LIKE '$like'
              OR pat_sick_date LIKE '$like' 
              OR pat_infection_date LIKE '$like'
              OR pat_recovery_date LIKE '$like'
              OR pat_phone LIKE '$like'
              OR pat_danger_level LIKE '$like'
              OR pat_description LIKE '$like'
              OR pat_danger_range LIKE '$like'";
}
$sql .= " ORDER BY pat_created_at DESC";

$res = $conn->query($sql);
$out = [];
if ($res && $res->num_rows > 0) {
    while ($row = $res->fetch_assoc()) {
        $out[] = [
          'pat_id' => $row['pat_id'],
          'pat_name' => $row['pat_name'],
          'pat_surname' => $row['pat_surname'],
          'pat_epidemic' => $row['pat_epidemic'],
          'pat_sick_date' => $row['pat_sick_date'],
          'pat_infection_date' => $row['pat_infection_date'],
          'pat_recovery_date' => $row['pat_recovery_date'],
          'pat_phone' => $row['pat_phone'],
          'pat_danger_level' => $row['pat_danger_level'],
          'pat_latitude' => $row['pat_latitude'],
          'pat_longitude' => $row['pat_longitude'],
          'pat_description' => $row['pat_description'],
          'pat_danger_range' => $row['pat_danger_range'],
          // address parts
          'pat_address_house_no'    => $row['pat_address_house_no'],
          'pat_address_soi'         => $row['pat_address_soi'],
          'pat_address_road'        => $row['pat_address_road'],
          'pat_address_village'     => $row['pat_address_village'],
          'pat_address_moo'         => $row['pat_address_moo'],
          'pat_address_subdistrict' => $row['pat_address_subdistrict'],
          'pat_address_district'    => $row['pat_address_district'],
          'pat_address_province'    => $row['pat_address_province'],
          'pat_address_postcode'    => $row['pat_address_postcode'],
          'pat_address_landmark'    => $row['pat_address_landmark'],
        ];
    }
}
$conn->close();
echo json_encode($out);
?>