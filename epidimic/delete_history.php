<?php
header('Content-Type: application/json; charset=UTF-8');
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");
if ($_SERVER['REQUEST_METHOD']==='OPTIONS'){ http_response_code(200); exit; }

require_once 'config.php';
$mysqli = new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME);
if ($mysqli->connect_error){ http_response_code(500); echo json_encode(["success"=>false,"message"=>"Connection failed: ".$mysqli->connect_error]); exit; }
$mysqli->set_charset("utf8mb4");

$raw=file_get_contents('php://input'); $data=json_decode($raw,true);
$id = intval($data['id'] ?? 0);
if($id<=0){ http_response_code(400); echo json_encode(["success"=>false,"message"=>"Invalid id"]); exit; }

$stmt=$mysqli->prepare("DELETE FROM patient WHERE pat_id=?");
$stmt->bind_param("i",$id);
$ok=$stmt->execute();
$stmt->close();

echo json_encode(["success"=>$ok?true:false]);
$mysqli->close();
