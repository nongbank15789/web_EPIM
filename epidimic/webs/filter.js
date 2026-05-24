const API = CONFIG.BASE_URL;
document.addEventListener('DOMContentLoaded', function () {
    // --- State เก็บค่าตัวกรอง ---
    let filters = {
        infectedStart: '', infectedEnd: '',
        recoveryStart: '', recoveryEnd: '',
        disease: 'ทั้งหมด',
        danger: 'ทั้งหมด'
    };

    // ==========================================
    // 1. ระบบจัดการปฏิทิน (Flatpickr)
    // ==========================================
    // 🟢 1. สร้างฟังก์ชันเปลี่ยนปีเป็น พ.ศ. แยกไว้ต่างหาก
// ==========================================
    // 1. ระบบจัดการปฏิทิน (Flatpickr)
    // ==========================================
    
    // 🟢 1. สร้างฟังก์ชันเปลี่ยนปีเป็น พ.ศ. แยกไว้ต่างหาก
    const updateThaiYear = function(selectedDates, dateStr, instance) {
        // ใช้ setTimeout เพื่อหน่วงเวลาให้ปฏิทินวาด UI เสร็จก่อน แล้วค่อยเปลี่ยนปี
        setTimeout(() => {
            const yearInput = instance.currentYearElement;
            if (yearInput) {
                // เปลี่ยนเป็น พ.ศ.
                yearInput.value = instance.currentYear + 543;
                
                // 🟢 ปิดไม่ให้เมาส์คลิกหรือคีย์บอร์ดพิมพ์ตัวเลขได้ (ป้องกันปีรวน)
                yearInput.style.pointerEvents = "none";
                yearInput.tabIndex = -1;
                yearInput.style.color = "inherit";
            }
        }, 10);
    };

    const flatpickrConfig = {
        mode: "range",
        locale: "th",
        dateFormat: "Y-m-d", // ค่าที่จะส่งเข้า API
        disableMobile: true, // บังคับ UI สวยๆ บนมือถือ
        
        // 🟢 2. ดักทุกจังหวะการขยับของปฏิทิน ให้รันฟังก์ชันเปลี่ยน พ.ศ. เสมอ
        onReady: updateThaiYear,
        onOpen: updateThaiYear,
        onValueUpdate: updateThaiYear,
        onMonthChange: updateThaiYear, // ดักตอนเปลี่ยนเดือน
        onYearChange: updateThaiYear,  // ดักตอนลูกศรเปลี่ยนปี
        onChange: updateThaiYear,
        
        onClose: function (selectedDates, dateStr, instance) {
            // เช็คว่ากดมาจากปฏิทินตัวไหน
            const isInf = instance.element.id === "infectionPicker";
            const btnId = isInf ? 'infUiBtn' : 'recUiBtn';
            const textId = isInf ? 'infUiText' : 'recUiText';
            const summaryId = isInf ? 'infectionSummary' : 'recoverySummary';

            if (selectedDates.length === 2) {
                
                // สร้างฟังก์ชันแปลงวันที่ให้เป็น วัน เดือน ปีพ.ศ. (ใช้ชื่อเดือนเต็ม)
                const formatThai = (date) => {
                    const d = date.getDate();
                    const m = instance.l10n.months.longhand[date.getMonth()]; 
                    const y = date.getFullYear() + 543;
                    return `${d} ${m} ${y}`;
                };

                // แปลงวันที่สำหรับโชว์ให้ผู้ใช้เห็น
                const startShow = formatThai(selectedDates[0]);
                const endShow = formatThai(selectedDates[1]);
                const uiDisplay = `${startShow} - ${endShow}`;

                // บันทึกค่าลง State
                if (isInf) {
                    filters.infectedStart = instance.formatDate(selectedDates[0], "Y-m-d");
                    filters.infectedEnd = instance.formatDate(selectedDates[1], "Y-m-d");
                } else {
                    filters.recoveryStart = instance.formatDate(selectedDates[0], "Y-m-d");
                    filters.recoveryEnd = instance.formatDate(selectedDates[1], "Y-m-d");
                }

                // อัปเดต UI ให้เปลี่ยนเป็นสีน้ำเงิน
                document.getElementById(btnId).classList.add('selected');
                document.getElementById(btnId).querySelector('.status-icon').innerText = 'check_circle';
                document.getElementById(textId).innerText = uiDisplay;
                document.getElementById(summaryId).innerText = uiDisplay;
            }
        }
    };

    // ผูก Flatpickr เข้ากับตัวซ่อน
    const infPicker = flatpickr("#infectionPicker", {
        ...flatpickrConfig,
        positionElement: document.getElementById('infUiBtn') // บอกให้ปฏิทินเกาะติดปุ่มนี้
    });
    
    const recPicker = flatpickr("#recoveryPicker", {
        ...flatpickrConfig,
        positionElement: document.getElementById('recUiBtn') // บอกให้ปฏิทินเกาะติดปุ่มนี้
    });
    
    // เมื่อกดที่กล่อง UI สวยๆ ให้ไปสั่งเปิด Flatpickr
    document.getElementById('infUiBtn').onclick = () => infPicker.open();
    document.getElementById('recUiBtn').onclick = () => recPicker.open();

    // ปุ่มล้างค่าปฏิทิน
    document.getElementById('clearInfection').onclick = () => resetPicker(infPicker, 'infUiBtn', 'infUiText', 'infectionSummary', 'infected');
    document.getElementById('clearRecovery').onclick = () => resetPicker(recPicker, 'recUiBtn', 'recUiText', 'recoverySummary', 'recovery');

    function resetPicker(picker, btnId, textId, summaryId, type) {
        picker.clear();
        document.getElementById(btnId).classList.remove('selected');
        document.getElementById(btnId).querySelector('.status-icon').innerText = 'calendar_month';
        document.getElementById(textId).innerText = 'เลือกช่วงวันที่';
        document.getElementById(summaryId).innerText = 'ทั้งหมด';
        
        if (type === 'infected') {
            filters.infectedStart = filters.infectedEnd = '';
        } else {
            filters.recoveryStart = filters.recoveryEnd = '';
        }
    }

// ==========================================
    // 2. ระบบดึงชื่อโรคจาก Database (แสดง Top 3 + อื่นๆ)
    // ==========================================
    const diseaseGroup = document.getElementById('diseaseGroup');
    let allDiseasesForSearch = []; // เก็บรายชื่อโรคทั้งหมด
    let currentDisplayList = [];   // เก็บรายชื่อปุ่ม (Top 3 + อื่นๆ + ทั้งหมด)

    async function loadDiseases() {
        try {
            // 🟢 1. แก้ไข URL ให้ชี้ไปที่ไฟล์ PHP ตรงๆ (เหมือนที่คุณใช้ใน map.js)
            const response = await fetch(`${API}get_all_patients.php`); 
            if (!response.ok) throw new Error("HTTP Error");
            const patients = await response.json();

            // 🟢 2. นับสถิติใหม่ + ใช้ trim() ตัดช่องว่างทิ้ง เผื่อพิมพ์ในฐานข้อมูลแล้วมีสเปซบาร์ติดไป
            const diseaseCounts = {};
            patients.forEach(p => {
                const d = p.pat_epidemic ? p.pat_epidemic.trim() : "";
                if (d && d !== "") { // ไม่นับค่าว่าง
                    diseaseCounts[d] = (diseaseCounts[d] || 0) + 1;
                }
            });

            // 3. เรียงลำดับจากมากไปน้อย แล้วตัดมาแค่ 3 อันดับแรก
            allDiseasesForSearch = Object.keys(diseaseCounts).sort((a, b) => diseaseCounts[b] - diseaseCounts[a]);
            const top3Diseases = allDiseasesForSearch.slice(0, 3);

            // 4. กำหนดปุ่มที่จะโชว์หน้าจอ
            currentDisplayList = [...top3Diseases, "อื่น ๆ ...", "ทั้งหมด"];
            renderDiseaseButtons(currentDisplayList);

        } catch (error) {
            console.error('โหลดข้อมูลโรคไม่สำเร็จ', error);
            allDiseasesForSearch = ["โควิด-19", "ไข้หวัดใหญ่", "ไข้เลือดออก", "วัณโรค", "อีสุกอีใส"];
            currentDisplayList = ["โควิด-19", "ไข้หวัดใหญ่", "ไข้เลือดออก", "อื่น ๆ ...", "ทั้งหมด"];
            renderDiseaseButtons(currentDisplayList);
        }
    }

    function renderDiseaseButtons(dataList) {
        if (!diseaseGroup) return;
        diseaseGroup.innerHTML = '';

        dataList.forEach(name => {
            const btn = document.createElement('button');
            
            // 🟢 ตรรกะจัดการปุ่ม "อื่น ๆ ..."
            let isOtherActive = false;
            let displayText = name;

            if (name === "อื่น ๆ ...") {
                // เช็คว่าโรคที่กำลังเลือกอยู่ มันไม่ใช่ Top 3 และไม่ใช่คำว่า "ทั้งหมด" ใช่ไหม
                const isCustomDisease = !dataList.slice(0, 3).includes(filters.disease) && filters.disease !== "ทั้งหมด";
                if (isCustomDisease) {
                    isOtherActive = true;
                    displayText = filters.disease; // เปลี่ยนข้อความปุ่มเป็นชื่อโรคที่เลือก
                }
            }

            const isActive = filters.disease === name || isOtherActive;
            btn.className = `pill ${isActive ? 'active' : ''}`;
            btn.innerHTML = `<span class="material-icons-round pill-check-icon">check_circle</span>${displayText}`;

            btn.onclick = () => {
                if (name === "อื่น ๆ ...") {
                    openOtherDiseasePicker(); // ถ้ากด อื่นๆ ให้เปิด Popup
                } else {
                    filters.disease = name;
                    document.getElementById('diseaseSummary').innerText = name;
                    renderDiseaseButtons(dataList); // วาดปุ่มใหม่เพื่อย้ายสีน้ำเงิน
                }
            };
            diseaseGroup.appendChild(btn);
        });
    }

    // 🟢 ฟังก์ชันเปิด Popup ให้เลือกโรคที่ไม่อยู่ใน 3 อันดับแรก
    function openOtherDiseasePicker() {
        const top3 = currentDisplayList.slice(0, 3);
        const otherOptions = allDiseasesForSearch.filter(d => !top3.includes(d));

        if (otherOptions.length === 0) {
            Swal.fire({ icon: 'info', title: 'ไม่มีโรคอื่นเพิ่มเติม', text: 'ข้อมูลในระบบมีเพียงเท่านี้ครับ', confirmButtonColor: '#0D47A1' });
            return;
        }

        // สร้าง HTML สำหรับ Dropdown ใน Popup
        let selectHtml = `<select id="swalDiseaseSelect" class="swal2-select" style="width: 80%; padding: 10px; font-size: 16px; border-radius: 10px;">`;
        otherOptions.forEach(d => {
            selectHtml += `<option value="${d}">${d}</option>`;
        });
        selectHtml += `</select>`;

        // โชว์ Popup
        Swal.fire({
            title: 'เลือกโรคระบาดอื่น ๆ',
            html: selectHtml,
            showCancelButton: true,
            confirmButtonText: 'เลือก',
            cancelButtonText: 'ยกเลิก',
            confirmButtonColor: '#0D47A1',
            reverseButtons: true,
            preConfirm: () => {
                return document.getElementById('swalDiseaseSelect').value;
            }
        }).then((result) => {
            if (result.isConfirmed) {
                filters.disease = result.value;
                document.getElementById('diseaseSummary').innerText = filters.disease;
                renderDiseaseButtons(currentDisplayList);
            }
        });
    }

    // ==========================================
    // 3. ระบบเลือกระดับความอันตราย
    // ==========================================
    const dangerPills = document.querySelectorAll('#dangerGroup .pill');
    dangerPills.forEach(pill => {
        pill.onclick = () => {
            // ล้างสีอันเก่า
            dangerPills.forEach(p => p.classList.remove('active'));
            // เติมสีอันที่กด
            pill.classList.add('active');
            
            // ดึงค่าจาก data-val ที่ตั้งไว้ใน HTML
            filters.danger = pill.getAttribute('data-val');
            document.getElementById('dangerSummary').innerText = filters.danger;
        };
    });

    // ==========================================
    // 4. ปุ่มล้างค่าทั้งหมด และ ยืนยัน
    // ==========================================
    document.getElementById('resetBtn').onclick = () => location.reload();

    document.getElementById('confirmBtn').onclick = () => {
        // จัดแพคเกจส่งไปหน้าแผนที่
        const params = new URLSearchParams({
            inf_start: filters.infectedStart,
            inf_end: filters.infectedEnd,
            rec_start: filters.recoveryStart,
            rec_end: filters.recoveryEnd,
            disease: filters.disease,
            danger: filters.danger
        });
        
        window.location.href = `map?${params.toString()}`;
    };

    // โหลดข้อมูลโรคเมื่อเริ่มหน้าเว็บ
    loadDiseases();
});