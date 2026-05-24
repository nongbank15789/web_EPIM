// =========================
// CONFIG
// =========================
const userId = localStorage.getItem('userId');
const API = CONFIG.BASE_URL;

// 🟢 ตั้งค่า SweetAlert2 แบบ Toast (แจ้งเตือนแบบเด้งแล้วหายไปเอง)
const Toast = Swal.mixin({
    toast: true,
    position: 'bottom-start', // เปลี่ยนเป็น 'top' ได้ถ้าอยากให้อยู่ข้างบน
    showConfirmButton: false,
    timer: 2000,
    timerProgressBar: true,
    customClass: {
        popup: 'swal2-rounded' // ใช้ CSS ให้ขอบมน (ถ้ามี)
    },
    didOpen: (toast) => {
        toast.addEventListener('mouseenter', Swal.stopTimer)
        toast.addEventListener('mouseleave', Swal.resumeTimer)
    }
});

// =========================
// LOAD USER DATA
// =========================
async function fetchUser() {
    try {
        const response = await fetch(`${API}get_user.php?stf_id=${userId}`);
        const data = await response.json();

        if (Array.isArray(data) && data.length > 0) {
            const user = data[0];

            // FULLNAME
            document.getElementById("fullname").innerText = `${user.stf_fname} ${user.stf_lname}`;
            // ROLE
            document.getElementById("role").innerText = user.stf_role || "-";
            // USERNAME
            document.getElementById("username").innerText = user.stf_username || "-";
            // EMAIL
            document.getElementById("email").innerText = user.stf_email || "-";
            // PHONE
            document.getElementById("phone").innerText = user.stf_phone || "-";

            // =========================
            // AVATAR
            // =========================
            const avatarImg = document.getElementById("avatarPreview");
            if (user.stf_avatar && user.stf_avatar !== "") {
                // กรณีที่อัปโหลดรูปมาแล้ว ให้ดึงรูปจากระบบ
                avatarImg.src = `${API}${user.stf_avatar}`;
            } else {
                // 🟢 กรณีพึ่งสมัคร (ยังไม่มีรูป) ให้สร้างไอคอนที่มีชื่อย่อแบบเดียวกับหน้า Map
                const shortName = (user.stf_fname || user.stf_username || "U").substring(0, 2).toUpperCase();
                avatarImg.src = `https://ui-avatars.com/api/?name=${shortName}&background=0D8ABC&color=fff&size=140`;
            }

        } else {
            // 🟢 เด้งแจ้งเตือนแบบสีเหลือง (Warning)
            Toast.fire({ icon: 'warning', title: 'ไม่พบข้อมูลผู้ใช้' });
        }

    } catch (error) {
        console.error(error);
        // 🟢 เด้งแจ้งเตือนแบบสีแดง (Error)
        Toast.fire({ icon: 'error', title: 'โหลดข้อมูลไม่สำเร็จ' });
    }
}

// =========================
// PAGE LOAD
// =========================
window.onload = function () {
    fetchUser();
};

// =========================
// PICK IMAGE
// =========================
function pickImage() {
    document.getElementById("imageInput").click();
}

// =========================
// IMAGE CHANGE
// =========================
document.getElementById("imageInput").addEventListener("change", async function () {
    const file = this.files[0];
    if (!file) return;

    // PREVIEW
    document.getElementById("avatarPreview").src = URL.createObjectURL(file);

    // FORM DATA
    const formData = new FormData();
    formData.append("stf_id", userId);
    formData.append("stf_avatar", file);

    // 🟢 แสดงสถานะกำลังโหลด (หมุนๆ) ระหว่างรออัปโหลด
    Swal.fire({
        title: 'กำลังอัปโหลด...',
        allowOutsideClick: false,
        didOpen: () => {
            Swal.showLoading();
        }
    });

    // UPLOAD
    try {
        const response = await fetch(`${API}upload_avatar.php`, {
            method: "POST",
            body: formData
        });
        const data = await response.json();

        // SUCCESS
        if (data.success) {
            Swal.close(); // ปิดหน้าต่างโหลด
            
            // 🟢 เด้งแจ้งเตือนแบบสีเขียว (Success) เหมือนในรูป
            Toast.fire({
                icon: 'success',
                title: 'อัปโหลดรูปสำเร็จ'
            });

            // UPDATE IMAGE
            if (data.stf_avatar) {
                document.getElementById("avatarPreview").src = `${API}${data.stf_avatar}`;
            }

        }
        // FAILED
        else {
            Swal.close(); // ปิดหน้าต่างโหลด
            Toast.fire({
                icon: 'error',
                title: 'อัปโหลดไม่สำเร็จ : ' + data.error
            });
        }

    } catch (error) {
        console.error(error);
        Swal.close(); // ปิดหน้าต่างโหลด
        Toast.fire({
            icon: 'error',
            title: 'เกิดข้อผิดพลาดในการเชื่อมต่อ'
        });
    }
});