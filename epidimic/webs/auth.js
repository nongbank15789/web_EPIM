// auth.js
const API = CONFIG.BASE_URL;
function switchTab(tabName) {
    const formLogin = document.getElementById('form-login');
    const formRegister = document.getElementById('form-register');
    const btnLogin = document.getElementById('btn-login');
    const btnRegister = document.getElementById('btn-register');
    const headerTitle = document.getElementById('header-title');
    const headerSubtitle = document.getElementById('header-subtitle');
    
    document.getElementById('errorMsg').style.display = 'none';
    
    // เคลียร์ Error กรอบแดงทั้งหมดเวลาสลับหน้า
    document.querySelectorAll('.input-group').forEach(el => el.classList.remove('has-error'));

    if (tabName === 'login') {
        formLogin.style.display = 'block'; formRegister.style.display = 'none';
        btnLogin.classList.add('active'); btnRegister.classList.remove('active');
        headerTitle.innerText = 'เข้าสู่ระบบ';
        headerSubtitle.innerText = 'ยินดีต้อนรับกลับมา! กรุณากรอกรายละเอียดของคุณเพื่อดำเนินการต่อ.';
    } else {
        formLogin.style.display = 'none'; formRegister.style.display = 'block';
        btnLogin.classList.remove('active'); btnRegister.classList.add('active');
        headerTitle.innerText = 'สมัครสมาชิก';
        headerSubtitle.innerText = 'ลงทะเบียนเพื่อเข้าใช้งานระบบเฝ้าระวัง และร่วมเป็นส่วนหนึ่งในการควบคุมการแพร่ระบาดในแอพพลิเคชัน.';
    }
}

function toggleVisibility(inputId, icon) {
    const inputField = document.getElementById(inputId);
    if (inputField.type === "password") {
        inputField.type = "text";
        icon.classList.remove("fa-eye-slash"); icon.classList.add("fa-eye");
    } else {
        inputField.type = "password";
        icon.classList.remove("fa-eye"); icon.classList.add("fa-eye-slash");
    }
}

document.addEventListener('DOMContentLoaded', () => {
    
    const userId = localStorage.getItem('userId');
    if (userId) {
        // ถ้าล็อกอินค้างไว้แล้ว ให้เด้งไปหน้า map.html ทันที ไม่ต้องกรอกใหม่
        window.location.replace('map');
    }
    
    // REGEX สำหรับตรวจสอบ (ล้อตามไฟล์ Dart)
    const emailRegExp = /^[^@]+@[^@]+\.[^@]+/;
    const usernameRegExp = /^[a-zA-Z0-9_.]+$/;

    // เคลียร์สถานะกรอบแดง ทันทีที่ผู้ใช้เริ่มพิมพ์ข้อความหรือเลือกข้อมูล
    document.querySelectorAll('.input-group input, .input-group select').forEach(input => {
        input.addEventListener('input', function() {
            this.closest('.input-group').classList.remove('has-error');
        });
    });

    // ==========================================
    // จัดการ Login
    // ==========================================
    document.getElementById('form-login').addEventListener('submit', async function(e) {
        e.preventDefault();
        const btn = e.target.querySelector('button');
        const errorMsg = document.getElementById('errorMsg');
        errorMsg.style.display = 'none';
        
        const usernameInput = document.getElementById('login_username');
        const passwordInput = document.getElementById('login_password');
        let isValid = true;

        if (usernameInput.value.trim() === '') {
            usernameInput.closest('.input-group').classList.add('has-error'); isValid = false;
        }
        
        // ตรวจสอบรหัสผ่าน (เลียนแบบ Validator ใน Flutter)
        if (passwordInput.value === '') {
            passwordInput.closest('.input-group').querySelector('.helper-text').innerText = 'กรุณากรอกรหัสผ่าน';
            passwordInput.closest('.input-group').classList.add('has-error'); 
            isValid = false;
        } else if (passwordInput.value.length < 6) {
            passwordInput.closest('.input-group').querySelector('.helper-text').innerText = 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
            passwordInput.closest('.input-group').classList.add('has-error');
            isValid = false;
        }

        if (!isValid) return;

        btn.innerText = 'กำลังเข้าสู่ระบบ...'; btn.disabled = true;

        try {
            // ⚠️ อย่าลืมเช็คให้แน่ใจว่า path /login.php ถูกต้องตามโฟลเดอร์ใน XAMPP ของคุณ
            const response = await fetch(`${API}login.php`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    username: usernameInput.value.trim(), 
                    password: passwordInput.value 
                })
            });

            const result = await response.json();
            
            // 🟢 เพิ่ม console.log เพื่อให้คุณกด F12 เช็คดูได้ว่า PHP ส่งอะไรกลับมาบ้าง
            console.log("ข้อมูลที่ส่งกลับมาจาก PHP:", result);

            // ปรับเงื่อนไขให้ยืดหยุ่นขึ้น (เผื่อ PHP ส่งมาแค่ stf_id)
            if (result.success === true || result.status === 'success' || result.stf_id != null) {
                
                // ดึงค่า stf_id (รองรับกรณีที่ PHP ส่งมาเป็น Array เหมือนหน้า get_user.php ด้วย)
                let userId = result.stf_id;
                if (!userId && Array.isArray(result) && result.length > 0) {
                    userId = result[0].stf_id;
                }

                if (userId) {

                    // remember me
                    const rememberMe = document.getElementById('remember_me').checked;

                    if (rememberMe) {
                        localStorage.setItem(
                            'rememberedUsername',
                            usernameInput.value.trim()
                        );
                    } else {
                        localStorage.removeItem('rememberedUsername');
                    }

                    // เปลี่ยนหน้า
                    localStorage.setItem('userId', userId);
                    localStorage.setItem('userRole', result.stf_role);
                    window.location.replace('map');

                } else {
                    errorMsg.innerText = 'เข้าสู่ระบบสำเร็จ แต่ไม่พบรหัสผู้ใช้งาน (stf_id)';
                    errorMsg.style.display = 'block';
                }

            } else {
                errorMsg.innerText = result.message || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง';
                errorMsg.style.display = 'block';
            }
        } catch (err) {
            console.error("Fetch Error:", err);
            errorMsg.innerText = 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ (เช็ค URL ของ API)';
            errorMsg.style.display = 'block';
        } finally {
            btn.innerText = 'เข้าสู่ระบบ'; 
            btn.disabled = false;
        }
    });

    // ==========================================
    // จัดการ Register
    // ==========================================
    document.getElementById('form-register').addEventListener('submit', async function(e) {
        e.preventDefault();
        const btn = e.target.querySelector('button');
        const errorMsg = document.getElementById('errorMsg');
        errorMsg.style.display = 'none';
        
        const inputs = {
            firstname: document.getElementById('reg_firstname'),
            lastname: document.getElementById('reg_lastname'),
            email: document.getElementById('reg_email'),
            phone: document.getElementById('reg_phone'),
            role: document.getElementById('reg_role'),
            verify: document.getElementById('reg_verify'),
            username: document.getElementById('reg_username'),
            password: document.getElementById('reg_password'),
            confirmPwd: document.getElementById('reg_confirm_password')
        };

        let isValid = true;

        // 1. ตรวจสอบค่าว่างเบื้องต้น
        for (const key in inputs) {
            if (inputs[key].value.trim() === '') {
                inputs[key].closest('.input-group').classList.add('has-error');
                isValid = false;
            }
        }

        // 2. ตรวจสอบรูปแบบอีเมล (Email Validation)
        if (inputs.email.value && !emailRegExp.test(inputs.email.value)) {
            inputs.email.closest('.input-group').querySelector('.helper-text').innerText = 'กรุณาตรวจสอบรูปแบบอีเมล';
            inputs.email.closest('.input-group').classList.add('has-error');
            isValid = false;
        }

        // 3. ตรวจสอบความยาวเบอร์โทรศัพท์ (9-10 หลัก)
        if (inputs.phone.value && (inputs.phone.value.length < 9 || inputs.phone.value.length > 10)) {
            inputs.phone.closest('.input-group').querySelector('.helper-text').innerText = 'เบอร์โทรศัพท์ไม่ถูกต้อง';
            inputs.phone.closest('.input-group').classList.add('has-error');
            isValid = false;
        }

        // 4. ตรวจสอบชื่อผู้ใช้ (Username Validation)
        if (inputs.username.value && !usernameRegExp.test(inputs.username.value)) {
            inputs.username.closest('.input-group').querySelector('.helper-text').innerText = 'ชื่อผู้ใช้ ต้องเป็น a-z, 0-9, _ หรือ .';
            inputs.username.closest('.input-group').classList.add('has-error');
            isValid = false;
        }

        // 5. ตรวจสอบความยาวรหัสผ่าน (Min 6 chars)
        if (inputs.password.value && inputs.password.value.length < 6) {
            inputs.password.closest('.input-group').querySelector('.helper-text').innerText = 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
            inputs.password.closest('.input-group').classList.add('has-error');
            isValid = false;
        }

        // 6. เช็ครหัสผ่านให้ตรงกัน
        if (inputs.password.value !== inputs.confirmPwd.value) {
            inputs.confirmPwd.closest('.input-group').querySelector('.helper-text').innerText = 'รหัสผ่านไม่ตรงกัน';
            inputs.confirmPwd.closest('.input-group').classList.add('has-error');
            isValid = false;
        }

        if (!isValid) return;

        btn.innerText = 'กำลังสมัครสมาชิก...'; btn.disabled = true;

        try {
            const response = await fetch(`${API}register.php`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    name: inputs.firstname.value.trim(),
                    surname: inputs.lastname.value.trim(),
                    email: inputs.email.value.trim(),
                    phone: inputs.phone.value.trim(),
                    role: inputs.role.value,
                    authen_code: inputs.verify.value.trim(),
                    username: inputs.username.value.trim(),
                    password: inputs.password.value 
                })
            });

            const result = await response.json();
            
            if (
                result.success === true ||
                result.status === 'success' ||
                result.message === 'User registered successfully'
            ) {

                // สีเขียว
                errorMsg.style.backgroundColor = '#D4EDDA';
                errorMsg.style.color = '#155724';
                errorMsg.style.border = '1px solid #C3E6CB';

                // ข้อความ
                errorMsg.innerText = 'สมัครสมาชิกสำเร็จ';
                errorMsg.style.display = 'block';

                // ล้างฟอร์ม
                document.getElementById('form-register').reset();

                // ล้างกรอบแดง
                document.querySelectorAll('#form-register .input-group').forEach(el => {
                    el.classList.remove('has-error');
                });

                // กลับหน้า Login
                setTimeout(() => {

                    // ซ่อนข้อความ
                    errorMsg.style.display = 'none';

                    // คืนค่าสีเดิม
                    errorMsg.style.backgroundColor = '#FFD2D2';
                    errorMsg.style.color = '#D8000C';
                    errorMsg.style.border = 'none';

                    switchTab('login');

                }, 2000);

            } else {

                // สีแดง
                errorMsg.style.backgroundColor = '#FFD2D2';
                errorMsg.style.color = '#D8000C';

                errorMsg.innerText =
                    result.message || 'การสมัครสมาชิกมีปัญหา กรุณาลองใหม่อีกครั้ง';

                errorMsg.style.display = 'block';
            }
        } catch (err) {
            // 🔴 กรณีเชื่อมต่อไม่ได้
            errorMsg.style.backgroundColor = '#FFD2D2';
            errorMsg.style.color = '#D8000C';
            errorMsg.innerText = 'เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์';
            errorMsg.style.display = 'block';
        } finally {
            btn.innerText = 'สมัครสมาชิก'; btn.disabled = false;
        }
    });
    const savedUsername = localStorage.getItem('rememberedUsername');

    if (savedUsername) {
        document.getElementById('login_username').value = savedUsername;
        document.getElementById('remember_me').checked = true;
    }
});