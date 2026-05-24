<?php
require_once 'config.php';
$log_file = 'cron_log.txt';

// รายชื่อคอลัมน์ที่ต้องดึง (ต้องเหมือนกันทุกที่)
$cols = "pat_name, pat_surname, pat_epidemic, pat_sick_date, pat_infection_date, pat_recovery_date, pat_phone, pat_danger_level, pat_description, pat_danger_range, pat_latitude, pat_longitude, pat_address_house_no, pat_address_soi, pat_address_road, pat_address_village, pat_address_moo, pat_address_subdistrict, pat_address_district, pat_address_province, pat_address_postcode, pat_address_landmark, pat_address_full, pat_created_at";

try {
    $pdo->beginTransaction();

    // 🚀 1. ย้ายจาก patient -> patient_recovered (คนที่หายแล้ว)
    $pdo->exec("INSERT INTO patient_recovered ($cols, pat_moved_at) 
                SELECT $cols, NOW() FROM patient 
                WHERE pat_recovery_date < CURDATE() 
                AND pat_recovery_date != '0000-00-00' AND pat_recovery_date IS NOT NULL");
    
    $pdo->exec("DELETE FROM patient 
                WHERE pat_recovery_date < CURDATE() 
                AND pat_recovery_date != '0000-00-00' AND pat_recovery_date IS NOT NULL");

    // 🚀 2. ย้ายจาก patient_recovered -> patient (คนที่ยังไม่หาย/ต้องรักษาต่อ)
    $pdo->exec("INSERT INTO patient ($cols, pat_moved_at) 
                SELECT $cols, NOW() FROM patient_recovered 
                WHERE (pat_recovery_date >= CURDATE() OR pat_recovery_date = '0000-00-00' OR pat_recovery_date IS NULL)");
    
    $pdo->exec("DELETE FROM patient_recovered 
                WHERE (pat_recovery_date >= CURDATE() OR pat_recovery_date = '0000-00-00' OR pat_recovery_date IS NULL)");

    $pdo->commit();
    echo "Auto Sync Success";
    
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    echo "Error: " . $e->getMessage();
}
?>