// ==========================================
// ตัวแปร Global (Global Variables)
// ==========================================
let currentId = null;
let allRecords = [];
let filteredRecordsForPrint = []; // ตัวแปรเก็บข้อมูลหลังกรองเอาไว้ปริ้น
let currentUserRole = '';
const API = CONFIG.BASE_URL;

// ตัวแปรสำหรับ Filter
let allDiseasesForSearch = []; 
let currentDisplayList = [];   
window.filterDates = { infStart: '', infEnd: '', recStart: '', recEnd: '' };
window.filterState = { disease: '', danger: '' };
let infPickerInstance, recPickerInstance;

// ==========================================
// ฟังก์ชันจัดการข้อความและวันที่
// ==========================================
function fullAddress(record) {
    const p = [
        record.pat_address_house_no ? `บ้านเลขที่ ${record.pat_address_house_no}` : "",
        record.pat_address_moo ? `หมู่ ${record.pat_address_moo}` : "",
        record.pat_address_village || "",
        record.pat_address_soi ? `ซอย ${record.pat_address_soi}` : "",
        record.pat_address_road ? `ถนน ${record.pat_address_road}` : "",
        record.pat_address_subdistrict ? `ต.${record.pat_address_subdistrict}` : "",
        record.pat_address_district ? `อ.${record.pat_address_district}` : "",
        record.pat_address_province ? `จ.${record.pat_address_province}` : "",
        record.pat_address_postcode || ""
    ];
    return p.filter(x => x.trim() !== "").join(" ");
}

function formatThaiDate(dateString) {
    if (!dateString || dateString === '-' || dateString.startsWith('0000')) return '-';
    
    const months = [ 
        "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", 
        "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม" 
    ];
    
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString; 
    
    return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear() + 543}`;
}

function getDaysLeft(endDate) {
    if (!endDate) return 0;

    const today = new Date();
    const end = new Date(endDate);

    today.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);

    const diff = end - today;
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function recoveryStatus(endDate) {
    const days = getDaysLeft(endDate);

    if (days <= 3) {
        return { text: `กำลังจะหายในอีก ${days} วัน`, className: "status-red" };
    }
    if (days <= 7) {
        return { text: `กำลังจะหายในอีก ${days} วัน`, className: "status-red" };
    }
    return { text: `กำลังจะหายในอีก ${days} วัน`, className: "status-red" };
}


// ==========================================
// ระบบโหลดข้อมูลและแสดงผล (Load & Render)
// ==========================================
async function loadHistory() {
    try {
        Swal.fire({ 
            title: 'กำลังโหลดข้อมูล...', 
            allowOutsideClick: false, 
            didOpen: () => Swal.showLoading() 
        });

        const response = await fetch(`${API}/get_history.php`);
        const data = await response.json();
        
        const validRecords = [];
        
        for (let i = 0; i < data.length; i++) {
            const record = data[i];
            
            // เช็คว่ามีวันที่สิ้นสุดหรือไม่
            if (record.pat_recovery_date && record.pat_recovery_date !== '-' && !record.pat_recovery_date.startsWith('0000')) {
                
                // 🌟 เปลี่ยนมาใช้ฟังก์ชัน getDaysLeft ของคุณเองในการเช็คจำนวนวัน
                const daysLeft = getDaysLeft(record.pat_recovery_date);
                
                // ถ้าจำนวนวันเหลือน้อยกว่า 0 (คือติดลบ = หมดเวลาแล้ว)
                if (daysLeft < 0) {
                    await autoMovePatient(record.pat_id); // ยิง API ไปย้ายข้อมูล
                    continue; // ข้ามผู้ป่วยคนนี้ไป ไม่ต้องเอาไปแสดงในการ์ด
                }
            }
            validRecords.push(record); // ถ้ายังไม่หมดเวลา หรือเป็น 0 (วันสุดท้ายพอดี) ให้เก็บไว้แสดงผล
        }
        
        allRecords = validRecords;

        Swal.close();

        // ดึงโรคมาสร้างปุ่มกรอง
        populateFilterDiseaseDropdown(); 

        // กรองแล้ววาดการ์ด
        applyFilters(); 

    } catch (e) {
        console.log(e);
        Swal.fire('ข้อผิดพลาด', 'โหลดข้อมูลไม่สำเร็จ', 'error');
    }
}

function renderCards(dataToRender) {
    const container = document.getElementById("historyContainer");
    container.innerHTML = "";

    if (dataToRender.length === 0) {
        container.innerHTML = `
            <div style="text-align:center; padding: 40px 20px; color: #888;">
                <i class="fa-solid fa-box-open" style="font-size: 40px; margin-bottom: 10px; color: #ccc;"></i>
                <p>ไม่พบข้อมูลที่ตรงกับเงื่อนไข</p>
            </div>
        `;
        return;
    }

    dataToRender.forEach(record => {
        const status = recoveryStatus(record.pat_recovery_date);
        const card = document.createElement("div");
        card.className = "card";
        
        card.innerHTML = `
            <div class="card-top">
                <div class="name-group">
                    <div class="name-text">ชื่อ: <span style="color: #222; font-weight: normal;">${record.pat_name || "-"}</span></div>
                    <div class="name-text">นามสกุล: <span style="color: #222; font-weight: normal;">${record.pat_surname || "-"}</span></div>
                </div>
                <div class="icon-group">
                    <button onclick="goToMap('${record.pat_latitude}', '${record.pat_longitude}')">
                        <i class="fa-solid fa-location-dot"></i>
                    </button>
                    <button onclick='openEditModal(${JSON.stringify(record)})' title="${currentUserRole === 'อสม.' ? 'ดูข้อมูล' : 'แก้ไขข้อมูล'}">
                        <i class="fa-solid ${currentUserRole === 'อสม.' ? 'fa-eye' : 'fa-pen'}"></i>
                    </button>
                </div>
            </div>

            <div class="divider"></div>

            <div class="row-2">
                <div class="info-group">
                    <div class="label">โรคที่ติด</div>
                    <div class="value">${record.pat_epidemic || "-"}</div>
                </div>
                <div>
                    <div class="status-badge ${status.className}">
                        <i class="fa-regular fa-clock"></i> ${status.text}
                    </div>
                </div>
            </div>

            <div class="row-2">
                <div class="info-group">
                    <div class="label">วันเริ่มป่วย</div>
                    <div class="value">${formatThaiDate(record.pat_sick_date)}</div>
                </div>
                <div class="info-group">
                    <div class="label">วันรับเชื้อ</div>
                    <div class="value">${formatThaiDate(record.pat_infection_date)}</div>
                </div>
            </div>

            <div class="info-group">
                <div class="label">วันสิ้นสุดการควบคุมโรค</div>
                <div class="value">${formatThaiDate(record.pat_recovery_date)}</div>
            </div>

            <div class="info-group">
                <div class="label">เบอร์</div>
                <div class="value">${record.pat_phone || "-"}</div>
            </div>

            <div class="info-group">
                <div class="label">ระดับความอันตราย</div>
                <div class="value">${record.pat_danger_level || "-"}</div>
            </div>

            <div class="info-group">
                <div class="label">ที่อยู่</div>
                <div class="value">${fullAddress(record) || "-"}</div>
            </div>
        `;

        container.appendChild(card);
    });
}

function goToMap(lat, lng) {
    if (!lat || !lng) {
        Swal.fire('ข้อมูลไม่ครบ', 'ไม่พบพิกัดของผู้ป่วยรายนี้', 'warning');
        return;
    }
    window.location.href = `map?lat=${lat}&lng=${lng}&action=focus`;
}


// ==========================================
// ระบบตัวกรองข้อมูล (Filter System)
// ==========================================
function openFilterModal() { 
    document.getElementById("filterModal").style.display = "block"; 
}

function closeFilterModal() { 
    document.getElementById("filterModal").style.display = "none"; 
    clearFilters();
}

window.clearFilters = function() {
    window.setDiseaseFilter('');
    window.setDangerFilter('');

    if (window.clearDatePicker) {
        window.clearDatePicker('infection');
        window.clearDatePicker('recovery');
    }
};

function applyFilters() {
    const searchText = document.getElementById("searchInput").value.toLowerCase().trim();
    const filterDisease = window.filterState.disease;
    const filterDanger = window.filterState.danger;

    const filteredData = allRecords.filter(record => {
        // 1. ตรวจสอบข้อความค้นหา
        let matchSearch = true;
        if (searchText !== "") {
            const fullString = `
                ${record.pat_name} ${record.pat_surname} 
                ${record.pat_epidemic} 
                ${record.pat_phone} 
                ${record.pat_danger_level} 
                ${fullAddress(record)} 
                ${formatThaiDate(record.pat_sick_date)} 
                ${formatThaiDate(record.pat_infection_date)} 
                ${formatThaiDate(record.pat_recovery_date)}
            `.toLowerCase();
            matchSearch = fullString.includes(searchText);
        }

        // 2. ตรวจสอบโรค และ ระดับความอันตราย
        const matchDisease = (filterDisease === "") || (record.pat_epidemic === filterDisease);
        const matchDanger = (filterDanger === "") || (record.pat_danger_level === filterDanger);

        // 3. ตรวจสอบวันรับเชื้อ
        let matchInfDate = true;
        const infDate = record.pat_infection_date;
        if (window.filterDates.infStart && infDate < window.filterDates.infStart) matchInfDate = false;
        if (window.filterDates.infEnd && infDate > window.filterDates.infEnd) matchInfDate = false;

        // 4. ตรวจสอบวันสิ้นสุด
        let matchRecDate = true;
        const recDate = record.pat_recovery_date;
        if (window.filterDates.recStart && recDate < window.filterDates.recStart) matchRecDate = false;
        if (window.filterDates.recEnd && recDate > window.filterDates.recEnd) matchRecDate = false;

        return matchSearch && matchDisease && matchDanger && matchInfDate && matchRecDate;
    });

    // เก็บไว้สำหรับปริ้น
    filteredRecordsForPrint = filteredData; 
    // 🟢 แทรกโค้ดชุดนี้เพิ่มเข้าไป เพื่ออัปเดตตัวเลขโชว์บนหน้าจอ
    const countEl = document.getElementById("resultCount");
    if (countEl) {
        countEl.style.display = "block";
        countEl.innerHTML = `<i class="fa-solid fa-users" style="margin-right: 5px;"></i> พบข้อมูลทั้งหมด ${filteredData.length} รายการ`;
    }
    // วาดการ์ด
    renderCards(filteredData);
}

function populateFilterDiseaseDropdown() {
    const container = document.getElementById("filterDiseaseGroup");
    if (!container) return;

    const diseaseCounts = {};
    if (typeof allRecords !== 'undefined') {
        allRecords.forEach(p => {
            const d = p.pat_epidemic ? p.pat_epidemic.trim() : "";
            if (d !== "") diseaseCounts[d] = (diseaseCounts[d] || 0) + 1;
        });
    }

    let uniqueDiseases = [...new Set([
        ...Object.keys(diseaseCounts), 
        ...(typeof diseaseOptions !== 'undefined' ? diseaseOptions : [])
    ])];

    uniqueDiseases.sort((a, b) => (diseaseCounts[b] || 0) - (diseaseCounts[a] || 0));
    
    allDiseasesForSearch = uniqueDiseases;
    const top3Diseases = allDiseasesForSearch.slice(0, 3);

    currentDisplayList = [...top3Diseases, "อื่น ๆ ...", "ทั้งหมด"];
    renderDiseaseButtons();
}

function renderDiseaseButtons() {
    const container = document.getElementById("filterDiseaseGroup");
    if (!container) return;

    container.innerHTML = '';

    currentDisplayList.forEach(name => {
        const btn = document.createElement('button');
        let isOtherActive = false;
        let displayText = name;

        const top3 = currentDisplayList.filter(d => d !== "ทั้งหมด" && d !== "อื่น ๆ ...");

        if (name === "อื่น ๆ ...") {
            const isCustomDisease = !top3.includes(window.filterState.disease) && window.filterState.disease !== "";
            if (isCustomDisease) {
                isOtherActive = true;
                displayText = window.filterState.disease;
            }
        }

        const isActive = (window.filterState.disease === name) || 
                         (name === "ทั้งหมด" && window.filterState.disease === "") || 
                         isOtherActive;

        btn.className = `pill ${isActive ? 'active' : ''}`;
        btn.innerHTML = `<i class="fa-solid fa-circle-check pill-check-icon"></i> ${displayText}`;

        btn.onclick = () => {
            if (name === "อื่น ๆ ...") {
                openOtherDiseasePicker(); 
            } else if (name === "ทั้งหมด") {
                setDiseaseFilter("");
            } else {
                setDiseaseFilter(name);
            }
        };

        container.appendChild(btn);
    });
}

window.setDiseaseFilter = function(val) {
    window.filterState.disease = val;
    renderDiseaseButtons();
};

window.setDangerFilter = function(val) {
    window.filterState.danger = val;
    document.querySelectorAll('#filterDangerGroup .pill').forEach(btn => {
        if(btn.getAttribute('data-val') === val) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
};

function openOtherDiseasePicker() {
    const top3 = currentDisplayList.filter(d => d !== "ทั้งหมด" && d !== "อื่น ๆ ...");
    const otherOptions = allDiseasesForSearch.filter(d => !top3.includes(d));

    if (otherOptions.length === 0) {
        Swal.fire({ 
            icon: 'info', 
            title: 'ไม่มีโรคอื่นเพิ่มเติม', 
            confirmButtonColor: '#0D47A1', 
            customClass: { container: 'swal2-container-high-zindex' } 
        });
        return;
    }

    let selectHtml = `
        <select id="swalDiseaseSelect" class="swal2-select" style="width: 80%; padding: 10px; font-size: 16px; border-radius: 10px;">
    `;
    
    otherOptions.forEach(d => {
        const selected = window.filterState.disease === d ? 'selected' : '';
        selectHtml += `<option value="${d}" ${selected}>${d}</option>`;
    });
    selectHtml += `</select>`;

    Swal.fire({
        title: 'เลือกโรคระบาดอื่น ๆ',
        html: selectHtml,
        showCancelButton: true,
        confirmButtonText: 'เลือก',
        cancelButtonText: 'ยกเลิก',
        confirmButtonColor: '#0D47A1',
        customClass: { container: 'swal2-container-high-zindex' } 
    }).then((result) => {
        if (result.isConfirmed) {
            setDiseaseFilter(document.getElementById('swalDiseaseSelect').value);
        }
    });
}


// ==========================================
// ระบบพิมพ์รายงาน (Print Report)
// ==========================================
function printReport() {
    if (typeof filteredRecordsForPrint === 'undefined' || filteredRecordsForPrint.length === 0) {
        Swal.fire('ไม่มีข้อมูล', 'ไม่พบข้อมูลสำหรับพิมพ์รายงาน (โปรดตรวจสอบตัวกรองอีกครั้ง)', 'warning');
        return;
    }

    let printContents = `
        <div class="print-container">
            <div class="no-print action-bar">
                <button class="btn-close" onclick="window.close()">
                    <i class="fa-solid fa-xmark"></i> ปิดหน้าต่าง
                </button>
                <button class="btn-print" onclick="window.print()">
                    <i class="fa-solid fa-print"></i> พิมพ์รายงาน
                </button>
            </div>

            <h2 style="text-align:center; color: #0D47A1; margin-top: 0;">รายงานข้อมูลผู้ป่วย(ติดเชื้ออยู่)</h2>
            
            <table border="1">
                <thead>
                    <tr>
                        <th>ลำดับ</th>
                        <th>ชื่อ-นามสกุล</th>
                        <th>โรค</th>
                        <th>วันเริ่มป่วย</th>
                        <th>วันที่หาย/สิ้นสุด</th>
                        <th>เบอร์โทรศัพท์</th>
                    </tr>
                </thead>
                <tbody>
    `;

    const sortedRecords = [...filteredRecordsForPrint].sort((a, b) => 
        new Date(b.pat_created_at || 0) - new Date(a.pat_created_at || 0)
    );

    sortedRecords.forEach((record, index) => {
        printContents += `
            <tr>
                <td style="text-align: center;">${index + 1}</td> 
                <td>${record.pat_name} ${record.pat_surname}</td>
                <td>${record.pat_epidemic}</td>
                <td style="text-align: center;">${formatThaiDate(record.pat_sick_date)}</td>
                <td style="text-align: center;">${formatThaiDate(record.pat_recovery_date)}</td>
                <td style="text-align: center;">${record.pat_phone}</td>
            </tr>
        `;
    });

    printContents += `
                </tbody>
            </table>
            
            <div class="summary-footer">
                <p>พิมพ์เมื่อวันที่: ${new Date().toLocaleDateString('th-TH')}</p>
                <p>จำนวนทั้งหมด: ${sortedRecords.length} รายการ</p>
            </div>
        </div>
    `;

    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
        <html>
            <head>
                <title>ตัวอย่างก่อนพิมพ์ - รายงานผู้ป่วยติดเชื้อ</title>
                <link href="https://fonts.googleapis.com/css2?family=Prompt:wght@400;600&display=swap" rel="stylesheet">
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css">
                <style>
                    body { font-family: 'Prompt', sans-serif; background-color: #f0f2f5; margin: 0; padding: 40px 20px; }
                    .print-container { background-color: white; max-width: 800px; margin: 0 auto; padding: 40px; box-shadow: 0 4px 15px rgba(0,0,0,0.1); border-radius: 12px; }
                    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                    th { border: 1px solid #333; padding: 10px 4px; text-align: center; background-color: #f2f2f2; font-size: 14px; white-space: nowrap; }
                    td { border: 1px solid #333; padding: 8px 4px; font-size: 13px; vertical-align: middle; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
                    td:first-child, th:first-child { width: 40px; text-align: center; }
                    .action-bar { display: flex; justify-content: flex-end; gap: 10px; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 2px dashed #eee; }
                    .btn-print { background-color: #0D47A1; color: white; border: none; padding: 10px 20px; border-radius: 8px; font-family: 'Prompt', sans-serif; font-size: 15px; cursor: pointer; box-shadow: 0 2px 6px rgba(13, 71, 161, 0.3); transition: 0.2s; }
                    .btn-print:hover { background-color: #1565C0; transform: translateY(-2px); }
                    .btn-close { background-color: #f5f5f5; color: #555; border: 1px solid #ccc; padding: 10px 20px; border-radius: 8px; font-family: 'Prompt', sans-serif; font-size: 15px; cursor: pointer; transition: 0.2s; }
                    .btn-close:hover { background-color: #e0e0e0; }
                    .summary-footer { display: flex; justify-content: space-between; margin-top: 20px; font-size: 14px; color: #555; }
                    @media print { body { background-color: white; padding: 0; } .print-container { box-shadow: none; padding: 0; max-width: 100%; border-radius: 0; } .no-print { display: none !important; } }
                </style>
            </head>
            <body>${printContents}</body>
        </html>
    `);
    
    printWindow.document.close();
    printWindow.focus();
}


// ==========================================
// ระบบฟอร์มแก้ไขข้อมูลผู้ป่วย (Edit Form)
// ==========================================
function openEditModal(record) {
    document.querySelectorAll('#editModal .has-error').forEach(el => el.classList.remove('has-error'));
    document.body.style.overflow = 'hidden';
    
    currentId = record.pat_id;
    document.getElementById("editModal").style.display = "block";
    
    // เติมข้อมูลลงช่อง Input
    document.getElementById("editId").value = record.pat_id || "";
    document.getElementById("editName").value = record.pat_name || "";
    document.getElementById("editSurname").value = record.pat_surname || "";
    document.getElementById("editDisease").value = record.pat_epidemic || "";
    
    document.querySelector("#editInfectionDate")._flatpickr.setDate(record.pat_infection_date || "");
    document.querySelector("#editSickDate")._flatpickr.setDate(record.pat_sick_date || "");
    document.querySelector("#editRecoveryDate")._flatpickr.setDate(record.pat_recovery_date || "");
    
    document.getElementById("editPhone").value = record.pat_phone || "";
    document.getElementById("editDangerLevel").value = record.pat_danger_level || "";
    document.getElementById("editDescription").value = record.pat_description || "";
    document.getElementById("editDangerRange").value = record.pat_danger_range || "";
    document.getElementById("editHouseNo").value = record.pat_address_house_no || "";
    document.getElementById("editMoo").value = record.pat_address_moo || "";
    document.getElementById("editVillage").value = record.pat_address_village || "";
    document.getElementById("editSoi").value = record.pat_address_soi || "";
    document.getElementById("editRoad").value = record.pat_address_road || "";
    document.getElementById("editSubdistrict").value = record.pat_address_subdistrict || "";
    document.getElementById("editDistrict").value = record.pat_address_district || "";
    document.getElementById("editProvince").value = record.pat_address_province || "";
    document.getElementById("editPostcode").value = record.pat_address_postcode || "";
    document.getElementById("editLandmark").value = record.pat_address_landmark || "";
    document.getElementById("editLatitude").value = record.pat_latitude || "";
    document.getElementById("editLongitude").value = record.pat_longitude || "";

    // ระบบสิทธิ์ อสม. (อ่านได้อย่างเดียว)
    const isReadOnly = (currentUserRole === 'อสม.');
    
    document.querySelectorAll('#editModal input, #editModal select, #editModal textarea').forEach(el => {
        el.disabled = isReadOnly;
        el.style.backgroundColor = isReadOnly ? '#f9f9f9' : 'transparent'; 
        el.style.color = isReadOnly ? '#555' : '#333';
    });

    const saveBtn = document.querySelector('.save-btn');
    const deleteBtn = document.querySelector('.delete-btn');
    
    if (saveBtn) saveBtn.style.display = isReadOnly ? 'none' : 'block';
    if (deleteBtn) deleteBtn.style.display = isReadOnly ? 'none' : 'block';
    
    document.querySelectorAll('#editModal .input-with-icon i').forEach(icon => {
        icon.style.display = isReadOnly ? 'none' : 'block';
    });

    const modalTitle = document.querySelector('.modal-title');
    if (modalTitle) {
        modalTitle.innerText = isReadOnly ? 'ข้อมูลผู้ป่วย' : 'แก้ไขข้อมูลผู้ป่วย';
    }

    const cancelBtn = document.querySelector('.cancel-btn') || document.querySelector('.close-only-btn');
    if (cancelBtn) {
        if (isReadOnly) {
            cancelBtn.innerHTML = '<i class="fa-solid fa-xmark"></i> ปิดหน้าต่าง';
            cancelBtn.className = 'close-only-btn';
            cancelBtn.style.flex = '1';
        } else {
            cancelBtn.innerText = 'ยกเลิก';
            cancelBtn.className = 'cancel-btn';
            cancelBtn.style.flex = '';
        }
    }
}

function closeModal() {
    document.getElementById("editModal").style.display = "none";
    document.body.style.overflow = 'auto';
}

function validateEditForm() {
    let isValid = true;

    const checkRequired = (id, errorMsg) => {
        const el = document.getElementById(id);
        if (!el) return;

        const group = el.closest('.input-group');
        if (!group) return;

        let errorDiv = group.querySelector('.error-text');
        if (!errorDiv) {
            errorDiv = document.createElement('div');
            errorDiv.className = 'error-text';
            group.appendChild(errorDiv);
        }

        if (el.value.trim() === '') {
            group.classList.add('has-error');
            errorDiv.innerText = errorMsg;
            isValid = false;
        } else { 
            group.classList.remove('has-error'); 
        }
    };

    checkRequired('editName', 'กรุณากรอกชื่อ');
    checkRequired('editDisease', 'กรุณากรอกโรค');
    checkRequired('editInfectionDate', 'กรุณากรอกวันรับเชื้อ');
    checkRequired('editSickDate', 'กรุณากรอกวันเริ่มป่วย');
    checkRequired('editRecoveryDate', 'กรุณากรอกวันสิ้นสุดการควบคุมโรค');
    checkRequired('editHouseNo', 'กรุณากรอกบ้านเลขที่');
    checkRequired('editMoo', 'กรุณากรอกหมู่');
    checkRequired('editSubdistrict', 'กรุณากรอกตำบล/แขวง');
    checkRequired('editDistrict', 'กรุณากรอกอำเภอ/เขต');
    checkRequired('editProvince', 'กรุณากรอกจังหวัด');
    checkRequired('editPostcode', 'กรุณากรอกรหัสไปรษณีย์');

    const phoneEl = document.getElementById('editPhone');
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

    return isValid;
}

async function saveRecord() {
    if (!validateEditForm()) {
        const firstError = document.querySelector('#editModal .has-error');
        if (firstError) {
            firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return;
    }

    const data = {
        pat_id: currentId,
        pat_name: document.getElementById("editName").value,
        pat_surname: document.getElementById("editSurname").value,
        pat_epidemic: document.getElementById("editDisease").value,
        pat_sick_date: document.getElementById("editSickDate").value,
        pat_infection_date: document.getElementById("editInfectionDate").value,
        pat_recovery_date: document.getElementById("editRecoveryDate").value,
        pat_phone: document.getElementById("editPhone").value,
        pat_danger_level: document.getElementById("editDangerLevel").value,
        pat_latitude: document.getElementById("editLatitude").value,
        pat_longitude: document.getElementById("editLongitude").value,
        pat_description: document.getElementById("editDescription").value,
        pat_danger_range: document.getElementById("editDangerRange").value,
        pat_address_house_no: document.getElementById("editHouseNo").value,
        pat_address_moo: document.getElementById("editMoo").value,
        pat_address_village: document.getElementById("editVillage").value,
        pat_address_soi: document.getElementById("editSoi").value,
        pat_address_road: document.getElementById("editRoad").value,
        pat_address_subdistrict: document.getElementById("editSubdistrict").value,
        pat_address_district: document.getElementById("editDistrict").value,
        pat_address_province: document.getElementById("editProvince").value,
        pat_address_postcode: document.getElementById("editPostcode").value,
        pat_address_landmark: document.getElementById("editLandmark").value
    };

    try {
        Swal.fire({ 
            title: 'กำลังบันทึก...', 
            allowOutsideClick: false, 
            didOpen: () => Swal.showLoading() 
        });

        const response = await fetch(`${API}save_patient.php`, {
            method: "POST", 
            headers: { "Content-Type": "application/json" }, 
            body: JSON.stringify(data)
        });

        if (response.ok) {
            Swal.fire('สำเร็จ', 'บันทึกข้อมูลเรียบร้อยแล้ว', 'success').then(() => {
                closeModal(); 
                loadHistory();
            });
        } else { 
            Swal.fire('ผิดพลาด', 'บันทึกข้อมูลไม่สำเร็จ', 'error'); 
        }

    } catch (e) { 
        Swal.fire('ข้อผิดพลาด', 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้', 'error'); 
    }
}

async function deleteRecord() {
    Swal.fire({
        title: 'ยืนยันการลบข้อมูล?', 
        text: "ข้อมูลนี้จะถูกลบออกอย่างถาวร!", 
        icon: 'warning',
        showCancelButton: true, 
        confirmButtonColor: '#d33', 
        cancelButtonColor: '#888',
        confirmButtonText: 'ใช่, ลบเลย!', 
        cancelButtonText: 'ยกเลิก', 
        customClass: { popup: 'swal2-rounded' }
    }).then(async (result) => {
        if (result.isConfirmed) {
            try {
                Swal.fire({ title: 'กำลังลบ...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });

                const response = await fetch(`${API}/delete_history.php`, {
                    method: "POST", 
                    headers: { "Content-Type": "application/json" }, 
                    body: JSON.stringify({ id: currentId })
                });

                if (response.ok) {
                    Swal.fire('ลบสำเร็จ!', 'ข้อมูลผู้ป่วยถูกลบแล้ว', 'success').then(() => { 
                        closeModal(); 
                        loadHistory(); 
                    });
                } else { 
                    Swal.fire('ผิดพลาด', 'ลบข้อมูลไม่สำเร็จ', 'error'); 
                }

            } catch (e) { 
                Swal.fire('ข้อผิดพลาด', 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้', 'error'); 
            }
        }
    });
}


// ==========================================
// ระบบเลือกโรคในหน้าแก้ไข (Edit Modal)
// ==========================================
let diseaseOptions = [];

async function fetchDiseases() {
    try {
        const response = await fetch(`${API}add_data.php?mode=diseases`);
        if (response.ok) diseaseOptions = await response.json();
    } catch (error) { 
        console.error('ไม่สามารถโหลดรายชื่อโรคได้', error); 
    }
}

function openDiseasePicker() {
    if (!diseaseOptions || diseaseOptions.length === 0) { 
        Swal.fire({ icon: 'info', title: 'ไม่มีข้อมูลโรค', text: 'กรุณาพิมพ์เองในช่อง', zIndex: 99999 }); 
        return; 
    }
    renderDiseaseList(diseaseOptions); 
    document.getElementById('diseaseSearchInput').value = ''; 
    document.getElementById('diseaseModalOverlay').style.display = 'flex'; 
}

function closeDiseasePicker() { 
    document.getElementById('diseaseModalOverlay').style.display = 'none'; 
}

function renderDiseaseList(list) {
    const container = document.getElementById('diseaseListContainer');
    if (list.length === 0) { 
        container.innerHTML = '<div style="padding: 15px; text-align: center; color: #888;">ไม่พบรายการ</div>'; 
        return; 
    }
    container.innerHTML = list.map(d => `
        <div class="disease-list-item" onclick="selectDisease('${d}')">${d}</div>
    `).join('');
}

function selectDisease(name) {
    const epidemicInput = document.getElementById('editDisease');
    if (epidemicInput) epidemicInput.value = name; 
    closeDiseasePicker(); 
}


// ==========================================
// ระบบเลือกที่อยู่อัจฉริยะ (Address Picker)
// ==========================================
let locationRawData = []; 
let currentLocationType = ''; 
let selectedProvince = '';    
let selectedDistrict = '';    

async function fetchThaiAddressData() {
    try {
        const response = await fetch('https://raw.githubusercontent.com/earthchie/jquery.Thailand.js/master/jquery.Thailand.js/database/raw_database/raw_database.json');
        if (response.ok) locationRawData = await response.json();
    } catch (error) { 
        console.error('ไม่สามารถโหลดข้อมูลที่อยู่ได้', error); 
    }
}

function openLocationPicker(type, zip = null) {
    if (typeof currentUserRole !== 'undefined' && currentUserRole === 'อสม.') return; 

    if (locationRawData.length === 0) { 
        Swal.fire({ icon: 'warning', title: 'กำลังโหลดข้อมูล', text: 'กรุณารอสักครู่แล้วลองอีกครั้ง', zIndex: 99999 }); 
        return; 
    }

    currentLocationType = type;
    selectedProvince = document.getElementById('editProvince').value;
    selectedDistrict = document.getElementById('editDistrict').value;

    let options = []; 
    let title = "";

    if (type === 'province') { 
        title = "เลือกจังหวัด"; 
        options = [...new Set(locationRawData.map(item => item.province))].sort(); 
    } 
    else if (type === 'district') {
        if (!selectedProvince) { 
            Swal.fire({ icon: 'error', title: 'ไม่สามารถเลือกได้', text: 'กรุณาเลือกจังหวัดก่อนครับ', zIndex: 99999 }); 
            return; 
        }
        title = `เลือกอำเภอ (จ.${selectedProvince})`; 
        const filtered = locationRawData.filter(item => item.province === selectedProvince); 
        options = [...new Set(filtered.map(item => item.amphoe))].sort();
    } 
    else if (type === 'subdistrict') {
        if (!selectedProvince || !selectedDistrict) { 
            Swal.fire({ icon: 'error', title: 'ไม่สามารถเลือกได้', text: 'กรุณาเลือกจังหวัดและอำเภอก่อนครับ', zIndex: 99999 }); 
            return; 
        }
        title = `เลือกตำบล (อ.${selectedDistrict})`; 
        const filtered = locationRawData.filter(item => item.province === selectedProvince && item.amphoe === selectedDistrict); 
        options = filtered.map(item => ({ name: item.district, zip: item.zipcode })).sort((a, b) => a.name.localeCompare(b.name)); 
        options = options.filter((v, i, a) => a.findIndex(t => (t.name === v.name)) === i);
    }
    else if (type === 'zipcode') {
        title = `เลือกตำบล (รหัสไปรษณีย์ ${zip})`; 
        const matches = locationRawData.filter(item => item.zipcode.toString() === zip.toString()); 
        options = matches.map(item => ({ prov: item.province, dist: item.amphoe, sub: item.district, zip: item.zipcode })); 
        options = options.filter((v, i, a) => a.findIndex(t => (t.sub === v.sub && t.dist === v.dist)) === i); 
        if(options.length === 0) return;
    }

    document.getElementById('locationModalTitle').innerText = title;
    renderLocationListAddress(options);
    
    document.getElementById('locationSearchInput').value = '';
    document.getElementById('locationSearchInput').oninput = (e) => {
        const query = e.target.value.toLowerCase(); 
        let filteredOptions = [];
        
        if (type === 'subdistrict') {
            filteredOptions = options.filter(o => o.name.toLowerCase().includes(query));
        } else if (type === 'zipcode') {
            filteredOptions = options.filter(o => o.sub.toLowerCase().includes(query) || o.dist.toLowerCase().includes(query) || o.prov.toLowerCase().includes(query));
        } else {
            filteredOptions = options.filter(o => o.toLowerCase().includes(query));
        }
        renderLocationListAddress(filteredOptions);
    };

    document.getElementById('locationModalOverlay').style.display = 'flex';
}

function closeLocationPicker() { 
    document.getElementById('locationModalOverlay').style.display = 'none'; 
}

function renderLocationListAddress(list) {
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
            <div class="disease-list-item" onclick="selectLocation('${d}')">${d}</div>
        `).join(''); 
    }
}

function selectLocation(name, zip = null) {
    if (currentLocationType === 'province') { 
        document.getElementById('editProvince').value = name; 
        document.getElementById('editDistrict').value = ''; 
        document.getElementById('editSubdistrict').value = ''; 
        document.getElementById('editPostcode').value = ''; 
    } 
    else if (currentLocationType === 'district') { 
        document.getElementById('editDistrict').value = name; 
        document.getElementById('editSubdistrict').value = ''; 
        document.getElementById('editPostcode').value = ''; 
    } 
    else if (currentLocationType === 'subdistrict') { 
        document.getElementById('editSubdistrict').value = name; 
        if (zip) document.getElementById('editPostcode').value = zip; 
    }
    closeLocationPicker();
}

function selectLocationZip(prov, dist, sub, zip) {
    document.getElementById('editProvince').value = prov; 
    document.getElementById('editDistrict').value = dist; 
    document.getElementById('editSubdistrict').value = sub; 
    document.getElementById('editPostcode').value = zip; 
    closeLocationPicker();
}


// ==========================================
// Event Listeners ตอนโหลดหน้าเว็บ (Init)
// ==========================================
document.addEventListener('DOMContentLoaded', async () => {
    
    // 1. ตรวจสอบสิทธิ์ผู้ใช้
    const userId = localStorage.getItem('userId');
    if (userId) {
        try {
            const res = await fetch(`${API}get_user.php?stf_id=${userId}`);
            const data = await res.json();
            if (data && data.length > 0) currentUserRole = data[0].stf_role;
        } catch (e) { 
            console.error("ดึงข้อมูลสิทธิ์ล้มเหลว:", e); 
        }
    }
    
    // 2. ตั้งค่าปฏิทิน Flatpickr ภาษาไทยและพ.ศ.
    const updateThaiYear = function(selectedDates, dateStr, instance) {
        setTimeout(() => {
            const yearInput = instance.currentYearElement;
            if (yearInput) {
                yearInput.value = instance.currentYear + 543;
                yearInput.style.pointerEvents = "none";
                yearInput.tabIndex = -1;
                yearInput.style.color = "inherit";
            }
        }, 10);
    };

    // ปฏิทินแบบปกติในหน้า Edit Modal
    flatpickr(".datepicker", {
        altInput: true, 
        altFormat: "thai", 
        dateFormat: "Y-m-d", 
        locale: "th", 
        disableMobile: true,
        onReady: updateThaiYear, 
        onOpen: updateThaiYear, 
        onValueUpdate: updateThaiYear,
        onMonthChange: updateThaiYear, 
        onYearChange: updateThaiYear, 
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

    // ปฏิทินแบบ Range ในกล่อง Filter
    const fpConfigFilter = {
        mode: "range", 
        locale: "th", 
        dateFormat: "Y-m-d", 
        disableMobile: true,
        onReady: updateThaiYear, 
        onOpen: updateThaiYear, 
        onValueUpdate: updateThaiYear,
        onMonthChange: updateThaiYear, 
        onYearChange: updateThaiYear, 
        onChange: updateThaiYear,
        onClose: function (selectedDates, dateStr, instance) {
            const isInf = instance.element.id === "infectionPicker";
            const btnId = isInf ? 'infUiBtn' : 'recUiBtn';
            const textId = isInf ? 'infUiText' : 'recUiText';

            if (selectedDates.length === 2) {
                const formatThai = (date) => {
                    const d = date.getDate(); 
                    const m = instance.l10n.months.longhand[date.getMonth()]; 
                    const y = date.getFullYear() + 543; 
                    return `${d} ${m} ${y}`;
                };

                const uiDisplay = `${formatThai(selectedDates[0])} - ${formatThai(selectedDates[1])}`;

                if (isInf) {
                    window.filterDates.infStart = instance.formatDate(selectedDates[0], "Y-m-d");
                    window.filterDates.infEnd = instance.formatDate(selectedDates[1], "Y-m-d");
                } else {
                    window.filterDates.recStart = instance.formatDate(selectedDates[0], "Y-m-d");
                    window.filterDates.recEnd = instance.formatDate(selectedDates[1], "Y-m-d");
                }

                document.getElementById(btnId).classList.add('selected');
                document.getElementById(btnId).querySelector('.status-icon').className = 'fa-solid fa-circle-check status-icon';
                document.getElementById(textId).innerText = uiDisplay;
            }
        }
    };

    infPickerInstance = flatpickr("#infectionPicker", { 
        ...fpConfigFilter, 
        positionElement: document.getElementById('infUiBtn') 
    });

    recPickerInstance = flatpickr("#recoveryPicker", { 
        ...fpConfigFilter, 
        positionElement: document.getElementById('recUiBtn') 
    });

    document.getElementById('infUiBtn').onclick = () => infPickerInstance.open();
    document.getElementById('recUiBtn').onclick = () => recPickerInstance.open();

    window.clearDatePicker = function(type) {
        if(type === 'infection') {
            infPickerInstance.clear();
            window.filterDates.infStart = ''; 
            window.filterDates.infEnd = '';
            document.getElementById('infUiBtn').classList.remove('selected');
            document.getElementById('infUiBtn').querySelector('.status-icon').className = 'fa-regular fa-calendar status-icon';
            document.getElementById('infUiText').innerText = 'เลือกช่วงวันที่';
        } else {
            recPickerInstance.clear();
            window.filterDates.recStart = ''; 
            window.filterDates.recEnd = '';
            document.getElementById('recUiBtn').classList.remove('selected');
            document.getElementById('recUiBtn').querySelector('.status-icon').className = 'fa-regular fa-calendar status-icon';
            document.getElementById('recUiText').innerText = 'เลือกช่วงวันที่';
        }
    };

    // 3. ดึงรายชื่อโรคและที่อยู่ประเทศไทย
    fetchDiseases(); 
    fetchThaiAddressData(); 

    // 4. ดึงข้อมูลประวัติและแสดงการ์ด
    loadHistory(); 

    // 5. ดักจับการพิมพ์ค้นหาโรคใน Popup Edit Modal
    const searchInputDisease = document.getElementById('diseaseSearchInput');
    if (searchInputDisease) {
        searchInputDisease.addEventListener('input', (e) => {
            const query = e.target.value.toLowerCase();
            const filtered = diseaseOptions.filter(d => d.toLowerCase().includes(query));
            renderDiseaseList(filtered); 
        });
    }

    // 6. ดักจับการพิมพ์ช่องรหัสไปรษณีย์
    const zipEdit = document.getElementById('editPostcode');
    if (zipEdit) {
        zipEdit.addEventListener('input', function() {
            if (this.value.length === 5) {
                if (typeof currentUserRole === 'undefined' || currentUserRole !== 'อสม.') {
                    openLocationPicker('zipcode', this.value);
                }
            }
        });
    }

    // 7. จัดการล็อกการพิมพ์ฟอร์ม (Validation UI)
    window.onclick = function (event) {
        const modal = document.getElementById("editModal");
        if (event.target === modal) closeModal();
    }

    document.querySelectorAll('#editModal input, #editModal textarea, #editModal select').forEach(input => {
        input.addEventListener('input', function() {
            const group = this.closest('.input-group');
            if (group) group.classList.remove('has-error');
        });
    });

    const editPhoneEl = document.getElementById('editPhone');
    if (editPhoneEl) {
        editPhoneEl.addEventListener('input', function() { 
            this.value = this.value.replace(/[^0-9]/g, ''); 
        });
    }

    ['editHouseNo', 'editMoo', 'editPostcode'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('input', function() {
                if (id === 'editHouseNo') {
                    this.value = this.value.replace(/[^0-9/]/g, '');
                } else {
                    this.value = this.value.replace(/[^0-9]/g, '');
                }
            });
        }
    });

});
// ==========================================
// ฟังก์ชันสำหรับย้ายข้อมูลไปตาราง "หายแล้ว" อัตโนมัติ
// ==========================================
async function autoMovePatient(patId) {
    try {
        const response = await fetch(`${API}move_to_recovered.php`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pat_id: patId })
        });
        
        const result = await response.json();
        if (result.ok) {
            console.log(`[Auto Move] ย้ายผู้ป่วย ID ${patId} ไปหน้าหายแล้วสำเร็จ`);
        }
    } catch (error) {
        console.error(`[Auto Move Error] ไม่สามารถย้ายผู้ป่วย ID ${patId} ได้:`, error);
    }
}