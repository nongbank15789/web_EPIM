// auth-guard.js
(function() {
    // 1. ตรวจสอบว่าในเครื่องมีรหัส userId บันทึกอยู่ไหม
    const userId = localStorage.getItem('userId');

    // 2. ถ้าไม่มี (แปลว่ายังไม่ได้ล็อกอิน) ให้ถีบกลับไปหน้าแรกทันที
    if (!userId) {
        // เปลี่ยนเส้นทางไปหน้า login (สมมติว่าชื่อ index.html)
        window.location.replace('index'); 
    }
})();