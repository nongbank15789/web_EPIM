const API = CONFIG.BASE_URL;
document.addEventListener('DOMContentLoaded', function() {
    // 1. ตรวจสอบว่ามีพิกัดส่งมาจากหน้าแผนที่ไหม
    const urlParams = new URLSearchParams(window.location.search);
    const hasCoordinates = urlParams.has('lat') && urlParams.has('lng');

    if (!hasCoordinates) {
        // 🟢 ถ้าไม่มีพิกัด (แปลว่าเข้าจากเมนูหลัก) -> ให้ล้างข้อมูลเก่าทิ้งทั้งหมด ฟอร์มจะได้ว่างเปล่า
        sessionStorage.removeItem('tempFormData');
    }

    // 2. ตั้งค่า DatePicker
    // 🟢 โค้ดปฏิทิน Flatpickr ฉบับภาษาไทย + พ.ศ.
    
    // 🟢 1. เพิ่มฟังก์ชันแฮ็กปี พ.ศ. ไว้บนสุดของไฟล์
    // 🟢 แก้ไขฟังก์ชันก้อนนี้ก้อนเดียว ในไฟล์ add_data.js
    // 🟢 1. ฟังก์ชันแฮ็กปี พ.ศ. (ฉบับล็อคคีย์บอร์ด ป้องกันบั๊ก)
    // 🟢 แก้ไขฟังก์ชันก้อนนี้ในไฟล์ add_data.js
    
    const updateThaiYear = function(selectedDates, dateStr, instance) {
        // หน่วงเวลา 10 มิลลิวินาที ให้ปฏิทินวาดตัวเองให้เสร็จก่อน แล้วค่อยเปลี่ยนเลข
        setTimeout(() => {
            const yearInput = instance.currentYearElement;
            if (yearInput) {
                // บังคับเปลี่ยนเป็น พ.ศ.
                yearInput.value = instance.currentYear + 543;
                
                // ปิดไม่ให้คลิก/พิมพ์ ป้องกันบั๊ก
                yearInput.style.pointerEvents = "none";
                yearInput.tabIndex = -1;
                yearInput.style.color = "inherit";
            }
        }, 10); 
    };

    // 🟢 2. แก้ไขการตั้งค่า Flatpickr ใน DOMContentLoaded
    flatpickr(".datepicker", {
        altInput: true,
        altFormat: "thai", 
        dateFormat: "Y-m-d",
        locale: "th",
        disableMobile: true,
        
        // ดักจับทุกการเคลื่อนไหวของปฏิทิน ให้โชว์ พ.ศ. เสมอ
        onReady: updateThaiYear,
        onOpen: updateThaiYear,
        onMonthChange: updateThaiYear, // <--- สำคัญมาก ตัวนี้คือตอนกดลูกศรเปลี่ยนเดือน
        onYearChange: updateThaiYear,
        onValueUpdate: updateThaiYear,
        onChange: updateThaiYear,

        formatDate: function (date, formatStr, locale) {
            if (formatStr === "thai") {
                const d = date.getDate();
                const m = locale.months.longhand[date.getMonth()];
                const y = date.getFullYear() + 543;
                return `${d} ${m} ${y}`;
            }
            return flatpickr.formatDate(date, formatStr, locale);
        }
    });
    
    // 3. เรียกคืนข้อมูลทั้งหมดที่เคยพิมพ์ไว้ (จะทำงานได้ก็ต่อเมื่อไม่ได้โดนลบทิ้งในข้อ 1)
    restoreFormData();

    // 4. หยอดพิกัดใหม่ที่ได้มาจาก URL (เมื่อกลับมาจากหน้าแผนที่)
    if (hasCoordinates) {
        const lat = urlParams.get('lat');
        const lng = urlParams.get('lng');
        const set = urlParams.get('set');

        if (set === "2") {
            toggleSecondAddress(true);
            document.getElementById('pat_latitude2').value = lat;
            document.getElementById('pat_longitude2').value = lng;
        } else {
            document.getElementById('pat_latitude').value = lat;
            document.getElementById('pat_longitude').value = lng;
        }
    }

    // 5. บล็อคการพิมพ์ตัวอักษรในช่องตัวเลข
    const phoneInput = document.getElementById('pat_phone');
    if (phoneInput) {
        phoneInput.addEventListener('input', function() {
            this.value = this.value.replace(/[^0-9]/g, ''); 
        });
    }

    const houseInputs = ['addr_house', 'addr_house2'];
    houseInputs.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('input', function() {
                this.value = this.value.replace(/[^0-9/]/g, '');
            });
        }
    });

    const numberOnlyInputs = ['addr_moo', 'addr_moo2', 'addr_post', 'addr_post2'];
    numberOnlyInputs.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('input', function() {
                this.value = this.value.replace(/[^0-9]/g, '');
            });
        }
    });

    document.getElementById('addDataForm').addEventListener('submit', validateAndSave);
});

// ฟังก์ชันล้างสีแดงออกเมื่อเริ่มพิมพ์แก้
document.querySelectorAll('input').forEach(input => {
    input.addEventListener('input', function() {
        const group = this.closest('.input-group');
        if (group) group.classList.remove('has-error');
    });
});

// ฟังก์ชันเช็คและแสดง Error
function validateForm() {
    let isValid = true;

    const checkRequired = (id, errorMsg) => {
        const el = document.getElementById(id);
        if (!el) return;
        const group = el.closest('.input-group');
        if (!group) return;

        // ถ้ายังไม่มี div แจ้งเตือน ให้สร้างขึ้นมาใหม่แทรกไว้ใต้ input
        let errorDiv = group.querySelector('.error-text');
        if (!errorDiv) {
            errorDiv = document.createElement('div');
            errorDiv.className = 'error-text';
            group.appendChild(errorDiv);
        }

        // เช็คว่ากรอกหรือยัง
        if (el.value.trim() === '') {
            group.classList.add('has-error');
            errorDiv.innerText = errorMsg;
            isValid = false;
        } else {
            group.classList.remove('has-error');
        }
    };

    // ชุดข้อมูลหลัก
    checkRequired('pat_name', 'กรุณากรอกชื่อ');
    checkRequired('pat_epidemic', 'กรุณากรอกโรค');
    checkRequired('pat_infection_date', 'กรุณากรอกวันรับเชื้อ');
    checkRequired('pat_sick_date', 'กรุณากรอกวันเริ่มป่วย');
    checkRequired('pat_recovery_date', 'กรุณากรอกวันสิ้นสุดการควบคุมโรค');
    const phoneEl = document.getElementById('pat_phone');
    if (phoneEl) {
        const phoneGroup = phoneEl.closest('.input-group');
        let phoneErrorDiv = phoneGroup.querySelector('.error-text');
        if (!phoneErrorDiv) {
            phoneErrorDiv = document.createElement('div');
            phoneErrorDiv.className = 'error-text';
            phoneGroup.appendChild(phoneErrorDiv);
        }

        const phoneVal = phoneEl.value.trim();
        if (phoneVal === '') {
            phoneGroup.classList.add('has-error');
            phoneErrorDiv.innerText = 'กรุณากรอกเบอร์โทรศัพท์';
            isValid = false;
        } else if (phoneVal.length < 9) {
            phoneGroup.classList.add('has-error');
            phoneErrorDiv.innerText = 'เบอร์โทรศัพท์ต้องมีอย่างน้อย 9-10 ตัว';
            isValid = false;
        } else {
            phoneGroup.classList.remove('has-error');
        }
    }
    
    // ชุดที่อยู่ 1
    checkRequired('pat_latitude', 'กรุณากรอกละติจูด');
    checkRequired('pat_longitude', 'กรุณากรอกลองจิจูด');
    checkRequired('addr_house', 'กรุณากรอกบ้านเลขที่');
    checkRequired('addr_moo', 'กรุณากรอกหมู่');
    checkRequired('addr_sub', 'กรุณากรอกตำบล/แขวง');
    checkRequired('addr_dist', 'กรุณากรอกอำเภอ/เขต');
    checkRequired('addr_prov', 'กรุณากรอกจังหวัด');
    checkRequired('addr_post', 'กรุณากรอกรหัสไปรษณีย์');

    // ถ้าเปิดที่อยู่ 2 ให้เช็คด้วย
    if (isSecondAddressOpen) {
        checkRequired('pat_latitude2', 'กรุณากรอกละติจูด');
        checkRequired('pat_longitude2', 'กรุณากรอกลองจิจูด');
        checkRequired('addr_house2', 'กรุณากรอกบ้านเลขที่');
        checkRequired('addr_moo2', 'กรุณากรอกหมู่');
        checkRequired('addr_sub2', 'กรุณากรอกตำบล/แขวง');
        checkRequired('addr_dist2', 'กรุณากรอกอำเภอ/เขต');
        checkRequired('addr_prov2', 'กรุณากรอกจังหวัด');
        checkRequired('addr_post2', 'กรุณากรอกรหัสไปรษณีย์');
    }

    return isValid;
}

let isSecondAddressOpen = false;

function toggleSecondAddress(show) {
    isSecondAddressOpen = show;
    document.getElementById('secondAddressSection').style.display = show ? 'block' : 'none';
    document.getElementById('addAddr2Wrapper').style.display = show ? 'none' : 'block';
    
    // ตั้งค่า required สำหรับที่อยู่ 2 เมื่อเปิดใช้งาน
    const fields2 = ['pat_latitude2', 'pat_longitude2', 'addr_house2', 'addr_sub2', 'addr_dist2', 'addr_prov2', 'addr_post2'];
    fields2.forEach(id => {
        document.getElementById(id).required = show;
    });
}

function goBack() {
    window.location.href = 'map';
}

function pickLocation(setNumber) {
    // 🟢 บันทึกข้อมูลทุกช่องในหน้าจออัตโนมัติ แล้วกระโดดไปหน้าแผนที่
    saveFormDataToSession();
    window.location.href = `map?mode=pick&set=${setNumber}`;
}

async function validateAndSave(e) {
    e.preventDefault();
    if (!validateForm()) {
        // เลื่อนหน้าจอไปหาจุดที่ Error จุดแรก เพื่อให้ผู้ใช้เห็น
        const firstError = document.querySelector('.has-error');
        if (firstError) {
            firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return; // หยุดการทำงาน ไม่ส่งข้อมูลไป Database
    }
    // 📦 1. รวบรวมข้อมูล "ชุดหลัก" (ข้อมูลส่วนตัว + ที่อยู่ชุดที่ 1)
    const payload = {
        pat_name: document.getElementById('pat_name').value,
        pat_surname: document.getElementById('pat_surname').value,
        pat_epidemic: document.getElementById('pat_epidemic').value,
        pat_infection_date: document.getElementById('pat_infection_date').value,
        pat_sick_date: document.getElementById('pat_sick_date').value,
        pat_recovery_date: document.getElementById('pat_recovery_date').value,
        pat_phone: document.getElementById('pat_phone').value,
        pat_danger_level: document.getElementById('pat_danger_level').value,
        pat_latitude: document.getElementById('pat_latitude').value,
        pat_longitude: document.getElementById('pat_longitude').value,
        pat_danger_range: document.getElementById('pat_danger_range').value || 0,
        pat_description: document.getElementById('pat_description').value,
        
        // ข้อมูลที่อยู่ชุดที่ 1
        pat_address_house_no: document.getElementById('addr_house').value,
        pat_address_moo: document.getElementById('addr_moo').value,
        pat_address_village: document.getElementById('addr_village').value,
        pat_address_soi: document.getElementById('addr_soi').value,
        pat_address_road: document.getElementById('addr_road').value,
        pat_address_subdistrict: document.getElementById('addr_sub').value,
        pat_address_district: document.getElementById('addr_dist').value,
        pat_address_province: document.getElementById('addr_prov').value,
        pat_address_postcode: document.getElementById('addr_post').value,
        pat_address_landmark: document.getElementById('addr_land').value
    };

    try {
        Swal.fire({ title: 'กำลังบันทึก...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });

        // 🚀 2. ยิง API ส่งข้อมูลชุดที่ 1 ไปบันทึก
        const response1 = await fetch(`${API}add_data.php`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const result1 = await response1.json();

        if (!result1.success) throw new Error(result1.message);

        // 📦 3. ถ้าผู้ใช้กดเปิด "ที่อยู่ที่ 2" ให้ส่งข้อมูลอีกรอบ
        if (isSecondAddressOpen) {
            
            // รวบรวมข้อมูล "ชุดที่ 2" (เอาชื่อ-นามสกุลเดิมมาใช้ แล้วเปลี่ยนแค่ที่อยู่)
            const payload2 = { 
                ...payload, // คำสั่งนี้คือการก๊อปปี้ ข้อมูลส่วนตัวด้านบนมาทั้งหมด จะได้ไม่ต้องพิมพ์ซ้ำ
                pat_latitude: document.getElementById('pat_latitude2').value,
                pat_longitude: document.getElementById('pat_longitude2').value,
                pat_address_house_no: document.getElementById('addr_house2').value,
                pat_address_moo: document.getElementById('addr_moo2').value,
                pat_address_village: document.getElementById('addr_village2').value,
                pat_address_soi: document.getElementById('addr_soi2').value,
                pat_address_road: document.getElementById('addr_road2').value,
                pat_address_subdistrict: document.getElementById('addr_sub2').value,
                pat_address_district: document.getElementById('addr_dist2').value,
                pat_address_province: document.getElementById('addr_prov2').value,
                pat_address_postcode: document.getElementById('addr_post2').value,
                pat_address_landmark: document.getElementById('addr_land2').value
            };
            
            // 🚀 4. ยิง API ส่งข้อมูลชุดที่ 2 ไปบันทึก (ระวัง URL ต้องไม่มี /api/ นะครับ)
            const response2 = await fetch(`${API}add_data.php`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload2)
            });
            const result2 = await response2.json();
            
            if (!result2.success) throw new Error("บันทึกที่อยู่ที่ 2 ไม่สำเร็จ: " + result2.message);
        }

        // 🎉 5. ถ้าบันทึกผ่านทั้งหมด ให้เด้งไปหน้าแผนที่
        sessionStorage.removeItem('tempFormData');
        Swal.fire('สำเร็จ', 'บันทึกข้อมูลเรียบร้อยแล้ว', 'success').then(() => {
            window.location.href = 'map';
        });

    } catch (error) {
        Swal.fire('ผิดพลาด', error.message, 'error');
    }
}

function convertToApiDate(displayDate) {
    if(!displayDate) return "";
    const parts = displayDate.split('/');
    return `${parts[2]}-${parts[1]}-${parts[0]}`; // YYYY-MM-DD
}

// ==========================================
// ระบบเลือกชื่อโรค (Custom Modal เหมือนแอป)
// ==========================================
let diseaseOptions = [];

// 1. ดึงข้อมูลจากฐานข้อมูล
async function fetchDiseases() {
    try {
        const response = await fetch(`${API}add_data.php?mode=diseases`);
        if (response.ok) {
            diseaseOptions = await response.json();
        }
    } catch (error) {
        console.error('ไม่สามารถโหลดรายชื่อโรคได้', error);
    }
}

// 2. เปิด Popup
function openDiseasePicker() {
    if (!diseaseOptions || diseaseOptions.length === 0) {
        Swal.fire({ icon: 'info', title: 'ไม่มีข้อมูลโรค', text: 'กรุณาพิมพ์เองในช่อง' });
        return;
    }
    renderDiseaseList(diseaseOptions); // แสดงรายการทั้งหมด
    document.getElementById('diseaseSearchInput').value = ''; // เคลียร์ช่องค้นหา
    document.getElementById('diseaseModalOverlay').style.display = 'flex'; // แสดง Popup
}

// 3. ปิด Popup
function closeDiseasePicker() {
    document.getElementById('diseaseModalOverlay').style.display = 'none';
}

// 4. สร้างรายการ HTML
function renderDiseaseList(list) {
    const container = document.getElementById('diseaseListContainer');
    if (list.length === 0) {
        container.innerHTML = '<div style="padding: 15px; text-align: center; color: #888;">ไม่พบรายการ</div>';
        return;
    }
    // วนลูปสร้าง div แต่ละรายการ
    container.innerHTML = list.map(d => `<div class="disease-list-item" onclick="selectDisease('${d}')">${d}</div>`).join('');
}

// 5. เมื่อคลิกเลือกโรค
function selectDisease(name) {
    document.getElementById('pat_epidemic').value = name; // นำชื่อไปหยอดใส่ช่อง
    closeDiseasePicker(); // ปิด Popup
}

// 6. ตั้งค่าตอนเปิดหน้า
document.addEventListener('DOMContentLoaded', () => {
    fetchDiseases(); // ดึงข้อมูลรอก่อนเลย

    // ระบบค้นหา Real-time ใน Popup
    const searchInput = document.getElementById('diseaseSearchInput');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const query = e.target.value.toLowerCase();
            const filtered = diseaseOptions.filter(d => d.toLowerCase().includes(query));
            renderDiseaseList(filtered); // วาดรายการใหม่ตามคำค้น
        });
    }
});
// ==========================================
// ระบบบันทึกฟอร์มชั่วคราว (กันข้อมูลหายตอนไปหน้าแผนที่)
// ==========================================
function saveFormDataToSession() {
    // กวาดข้อมูลทุกช่องในฟอร์ม
    const formInputs = document.querySelectorAll('#addDataForm input, #addDataForm select, #addDataForm textarea');
    const formData = {};
    formInputs.forEach(input => {
        if (input.id) {
            formData[input.id] = input.value;
        }
    });
    // แอบจดไว้ใน sessionStorage
    sessionStorage.setItem('tempFormData', JSON.stringify(formData));
}

function restoreFormData() {
    const savedData = sessionStorage.getItem('tempFormData');
    if (savedData) {
        const formData = JSON.parse(savedData);
        Object.keys(formData).forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.value = formData[id];
                // 🟢 ถ้าช่องนั้นเป็นปฏิทิน Flatpickr ต้องสั่งให้ระบบวาดวันที่ใหม่ด้วย
                if (el.classList.contains('datepicker') && el._flatpickr) {
                    el._flatpickr.setDate(formData[id]);
                }
            }
        });
    }
}
// ==========================================
// ระบบเลือก จังหวัด / อำเภอ / ตำบล / รหัสไปรษณีย์ (Custom Modal)
// ==========================================
let locationRawData = []; 
let currentLocationType = ''; // 'province', 'district', 'subdistrict', 'zipcode'
let currentAddressSet = 1;    // 1 หรือ 2
let selectedProvince = '';    
let selectedDistrict = '';    

// 1. โหลดข้อมูลที่อยู่ประเทศไทยทั้งหมด (โหลดครั้งเดียวตอนเปิดหน้า)
async function fetchThaiAddressData() {
    try {
        const response = await fetch('https://raw.githubusercontent.com/earthchie/jquery.Thailand.js/master/jquery.Thailand.js/database/raw_database/raw_database.json');
        if (response.ok) {
            locationRawData = await response.json();
            console.log("โหลดข้อมูลที่อยู่ไทยสำเร็จ");
        }
    } catch (error) {
        console.error('ไม่สามารถโหลดข้อมูลที่อยู่ได้', error);
    }
}

// 2. เปิด Popup (รองรับการค้นหาด้วยรหัสไปรษณีย์)
function openLocationPicker(type, setNum, zip = null) {
    if (locationRawData.length === 0) {
        Swal.fire({ icon: 'warning', title: 'กำลังโหลดข้อมูล', text: 'กรุณารอสักครู่แล้วลองอีกครั้ง' });
        return;
    }

    currentLocationType = type;
    currentAddressSet = setNum;
    
    const provId = setNum === 1 ? 'addr_prov' : 'addr_prov2';
    const distId = setNum === 1 ? 'addr_dist' : 'addr_dist2';
    selectedProvince = document.getElementById(provId).value;
    selectedDistrict = document.getElementById(distId).value;

    let options = [];
    let title = "";

    if (type === 'province') {
        title = "เลือกจังหวัด";
        options = [...new Set(locationRawData.map(item => item.province))].sort();
    } 
    else if (type === 'district') {
        if (!selectedProvince) {
            Swal.fire({ icon: 'error', title: 'ไม่สามารถเลือกได้', text: 'กรุณาเลือกจังหวัดก่อนครับ' });
            return;
        }
        title = `เลือกอำเภอ (จ.${selectedProvince})`;
        const filtered = locationRawData.filter(item => item.province === selectedProvince);
        options = [...new Set(filtered.map(item => item.amphoe))].sort();
    } 
    else if (type === 'subdistrict') {
        if (!selectedProvince || !selectedDistrict) {
            Swal.fire({ icon: 'error', title: 'ไม่สามารถเลือกได้', text: 'กรุณาเลือกจังหวัดและอำเภอก่อนครับ' });
            return;
        }
        title = `เลือกตำบล (อ.${selectedDistrict})`;
        const filtered = locationRawData.filter(item => item.province === selectedProvince && item.amphoe === selectedDistrict);
        
        options = filtered.map(item => ({
            name: item.district,
            zip: item.zipcode
        })).sort((a, b) => a.name.localeCompare(b.name));
        
        options = options.filter((v, i, a) => a.findIndex(t => (t.name === v.name)) === i);
    }
    // 🟢 โหมดใหม่: ค้นหาจากรหัสไปรษณีย์
    else if (type === 'zipcode') {
        title = `เลือกตำบล (รหัสไปรษณีย์ ${zip})`;
        // กรองหาที่อยู่ทั้งหมดที่รหัสไปรษณีย์ตรงกับที่พิมพ์มา
        const matches = locationRawData.filter(item => item.zipcode.toString() === zip.toString());
        
        options = matches.map(item => ({
            prov: item.province,
            dist: item.amphoe,
            sub: item.district,
            zip: item.zipcode
        }));
        
        // ตัดอันที่ชื่อตำบลและอำเภอซ้ำกันออก
        options = options.filter((v, i, a) => a.findIndex(t => (t.sub === v.sub && t.dist === v.dist)) === i);

        // ถ้ารหัสไม่ตรงกับข้อมูลในระบบเลย ให้หยุดทำงาน (ไม่เปิด Popup เปล่าๆ ขึ้นมา)
        if(options.length === 0) return;
    }

    document.getElementById('locationModalTitle').innerText = title;
    renderLocationList(options);
    
    const searchInput = document.getElementById('locationSearchInput');
    searchInput.value = '';
    
    // ตั้งค่าระบบค้นหาภายใน Popup
    searchInput.oninput = (e) => {
        const query = e.target.value.toLowerCase();
        let filteredOptions = [];
        if (type === 'subdistrict') {
            filteredOptions = options.filter(o => o.name.toLowerCase().includes(query));
        } else if (type === 'zipcode') {
            filteredOptions = options.filter(o => o.sub.toLowerCase().includes(query) || o.dist.toLowerCase().includes(query) || o.prov.toLowerCase().includes(query));
        } else {
            filteredOptions = options.filter(o => o.toLowerCase().includes(query));
        }
        renderLocationList(filteredOptions);
    };

    document.getElementById('locationModalOverlay').style.display = 'flex';
}

// 3. ปิด Popup
function closeLocationPicker() {
    document.getElementById('locationModalOverlay').style.display = 'none';
}

// 4. วาดรายการ HTML ลงใน Popup
function renderLocationList(list) {
    const container = document.getElementById('locationListContainer');
    if (list.length === 0) {
        container.innerHTML = '<div style="padding: 15px; text-align: center; color: #888;">ไม่พบรายการ</div>';
        return;
    }

    if (currentLocationType === 'subdistrict') {
        container.innerHTML = list.map(d => `
            <div class="disease-list-item" onclick="selectLocation('${d.name}', '${d.zip}')">
                ${d.name} <span style="color: #888; font-size: 12px;">(รหัส: ${d.zip})</span>
            </div>
        `).join('');
    } 
    // 🟢 จัดหน้าตาตอนแสดงผลให้เลือกจากรหัสไปรษณีย์
    else if (currentLocationType === 'zipcode') {
        container.innerHTML = list.map(d => `
            <div class="disease-list-item" onclick="selectLocationZip('${d.prov}', '${d.dist}', '${d.sub}', '${d.zip}')">
                <div style="font-weight: 500;">ต.${d.sub}</div>
                <div style="color: #666; font-size: 13px;">อ.${d.dist} > จ.${d.prov}</div>
            </div>
        `).join('');
    } 
    else {
        container.innerHTML = list.map(d => `
            <div class="disease-list-item" onclick="selectLocation('${d}')">
                ${d}
            </div>
        `).join('');
    }
}

// 5. เมื่อกดเลือกสถานที่ (กรณีไล่กดทีละช่อง)
function selectLocation(name, zip = null) {
    const isSet1 = currentAddressSet === 1;
    
    if (currentLocationType === 'province') {
        document.getElementById(isSet1 ? 'addr_prov' : 'addr_prov2').value = name;
        document.getElementById(isSet1 ? 'addr_dist' : 'addr_dist2').value = '';
        document.getElementById(isSet1 ? 'addr_sub' : 'addr_sub2').value = '';
        document.getElementById(isSet1 ? 'addr_post' : 'addr_post2').value = '';
    } 
    else if (currentLocationType === 'district') {
        document.getElementById(isSet1 ? 'addr_dist' : 'addr_dist2').value = name;
        document.getElementById(isSet1 ? 'addr_sub' : 'addr_sub2').value = '';
        document.getElementById(isSet1 ? 'addr_post' : 'addr_post2').value = '';
    } 
    else if (currentLocationType === 'subdistrict') {
        document.getElementById(isSet1 ? 'addr_sub' : 'addr_sub2').value = name;
        if (zip) {
            document.getElementById(isSet1 ? 'addr_post' : 'addr_post2').value = zip;
        }
    }
    
    closeLocationPicker();
}

// 🟢 6. ฟังก์ชันเมื่อกดเลือกตำบลหลังจากพิมพ์รหัสไปรษณีย์ (กรอกรวดเดียว 4 ช่อง)
function selectLocationZip(prov, dist, sub, zip) {
    const isSet1 = currentAddressSet === 1;
    document.getElementById(isSet1 ? 'addr_prov' : 'addr_prov2').value = prov;
    document.getElementById(isSet1 ? 'addr_dist' : 'addr_dist2').value = dist;
    document.getElementById(isSet1 ? 'addr_sub' : 'addr_sub2').value = sub;
    document.getElementById(isSet1 ? 'addr_post' : 'addr_post2').value = zip;
    closeLocationPicker();
}

// โหลดข้อมูลและดักจับการพิมพ์
document.addEventListener('DOMContentLoaded', () => {
    fetchThaiAddressData(); 

    // 🟢 ดักจับการพิมพ์ช่องรหัสไปรษณีย์ (ชุดที่ 1)
    const zip1 = document.getElementById('addr_post');
    if (zip1) {
        zip1.addEventListener('input', function() {
            // ถ้าพิมพ์ครบ 5 หลักปุ๊บ ให้เปิด Popup ขึ้นมาทันที
            if (this.value.length === 5) {
                openLocationPicker('zipcode', 1, this.value);
            }
        });
    }

    // 🟢 ดักจับการพิมพ์ช่องรหัสไปรษณีย์ (ชุดที่ 2)
    const zip2 = document.getElementById('addr_post2');
    if (zip2) {
        zip2.addEventListener('input', function() {
            if (this.value.length === 5) {
                openLocationPicker('zipcode', 2, this.value);
            }
        });
    }
});