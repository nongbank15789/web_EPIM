// ==========================================
// 🌟 ตัวแปร Global 
// ==========================================
var API = CONFIG.BASE_URL; 
let map;
let allPatientsData = [];
let patientMarkers = []; // เก็บหมุดทั้งหมด
let markerCluster = null; // ตัวจัดการกลุ่มหมุด
let activeDangerCircle = null;

let currentFilterRadius = 0; // 0 = แสดงทั้งหมด, ตัวเลข = รัศมีกี่เมตร
let userRadiusCircle = null; // เก็บออบเจกต์วงกลมรัศมีของผู้ใช้
let currentLimitFilter = 0; // 0 = แสดงทั้งหมด, ตัวเลข = จำนวนรายการล่าสุด

let userMarker = null; 
let showInfected = true;
let showRecovered = true;
let myLocationMarker = null; 
let myLocationWatchId = null;
let currentUserRole = '';
let hasShownFilterPopup = false;
let isPickMode = false;
let targetSet = 1;

// 🌟 ไอคอนมินิมอลแบบ Base64 (เบาเครื่อง โหลดไว)
const minIconBase = "data:image/svg+xml;charset=UTF-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='20'%3E%3Ccircle cx='10' cy='10' r='8' stroke='white' stroke-width='2' fill=";
const ICONS = {
    blue: minIconBase + "'%234285F4'/%3E%3C/svg%3E",
    green: minIconBase + "'%234CAF50'/%3E%3C/svg%3E",
    red: minIconBase + "'%23F44336'/%3E%3C/svg%3E",
    orange: minIconBase + "'%23FF9800'/%3E%3C/svg%3E",
    yellow: minIconBase + "'%23FFEB3B'/%3E%3C/svg%3E"
};

function getMarkerIcon(danger, recovered) {
    let iconUrl = ICONS.yellow;
    if (recovered) iconUrl = ICONS.green;
    else if (danger === 'เสียชีวิต') iconUrl = ICONS.red;
    else if (danger === 'ระยะที่สอง') iconUrl = ICONS.orange;

    return {
        url: iconUrl,
        anchor: new google.maps.Point(10, 10) // ให้อยู่กึ่งกลางเป๊ะ
    };
}

// ==========================================
// 1. เริ่มต้นระบบแผนที่
// ==========================================
async function initMap() {
    const { Map } = await google.maps.importLibrary("maps");
    
    const urlParams = new URLSearchParams(window.location.search);
    isPickMode = urlParams.get('mode') === 'pick';
    targetSet = urlParams.get('set') || 1;
    
    const actionIcon = document.getElementById('mapActionIcon');
    const actionBtn = document.getElementById('mapActionBtn');

    if (isPickMode) {
        Swal.close();
        const toggleGroup = document.querySelector('.toggle-group');
        if(toggleGroup) toggleGroup.style.display = 'none';
        if(actionIcon) actionIcon.className = 'fa-solid fa-arrow-left';
        if(actionBtn) actionBtn.title = 'ยกเลิกและกลับไปหน้าเพิ่มข้อมูล';
    } else {
        if(actionIcon) actionIcon.className = 'fa-solid fa-rotate';
        if(actionBtn) actionBtn.title = 'อัปเดตข้อมูลล่าสุด';
    }

    map = new Map(document.getElementById("map"), {
        zoom: 14,
        mapId: "DEMO_MAP_ID", 
        disableDefaultUI: true, 
        gestureHandling: "greedy",
    });

    activeDangerCircle = new google.maps.Circle({
        map: map,
        fillOpacity: 0.15,
        strokeWeight: 1, 
        clickable: false,
        visible: false,
        zIndex: 1
    });
    userRadiusCircle = new google.maps.Circle({
        map: map,
        fillColor: "#4285F4", // สีน้ำเงิน Google
        fillOpacity: 0.1,
        strokeColor: "#4285F4",
        strokeOpacity: 0.8,
        strokeWeight: 2,
        clickable: false,
        visible: false,
        zIndex: 0
    });

    fetchPatientData();
    initGeolocation();
    initZoneBadge();
    
    setTimeout(() => {
        fetchUserData();
        const snackbar = document.getElementById('pickModeSnackbar');
        if (isPickMode && snackbar) snackbar.classList.add('show');
    }, 600);

    setupMapListeners(urlParams);

    google.maps.event.addListenerOnce(map, 'tilesloaded', () => {
        const loader = document.getElementById('loader');
        if(loader) {
            loader.style.opacity = '0';
            setTimeout(() => loader.style.display = 'none', 500);
        }
    });

    setInterval(() => fetchPatientData(), 120000);
}

function updateMyLocationMarker(pos) {
    if (!myLocationMarker) {
        myLocationMarker = new google.maps.Marker({
            position: pos,
            map: map,
            icon: {
                url: ICONS.blue,
                anchor: new google.maps.Point(10, 10)
            },
            title: "ตำแหน่งของคุณ",
            zIndex: 9999 
        });
    } else {
        myLocationMarker.setPosition(pos);
    }
    
    // ขยับวงกลมตามตำแหน่งล่าสุด
    if (userRadiusCircle && userRadiusCircle.getVisible()) {
        userRadiusCircle.setCenter(pos);
        
        // 🌟 เพิ่มบรรทัดนี้เข้าไปครับ
        // เพื่อสั่งให้แผนที่คำนวณระยะห่างใหม่และซ่อน/แสดงหมุดรอบตัวตามการก้าวเดินของคุณทันที
        applyFiltersAndRender(); 
    }
    
    checkUserInDangerZone();
}


// ==========================================
// 2. ดึงข้อมูล & สร้างหมุด
// ==========================================
async function fetchPatientData() {
    try {
        const response = await fetch(`${API}get_all_patients.php`);
        if (!response.ok) throw new Error('Network response was not ok');
        allPatientsData = await response.json();
        
        buildMarkers(); 
    } catch (error) {
        console.error("❌ Error fetching patient data:", error);
    }
}

function isRecovered(recoveryDateStr) {
    if (!recoveryDateStr || recoveryDateStr.trim() === '') return false;
    const recoveryDate = new Date(recoveryDateStr);
    const now = new Date();
    if (recoveryDateStr.length === 10) recoveryDate.setHours(0, 0, 0, 0);
    now.setHours(0, 0, 0, 0);
    return now > recoveryDate; 
}

// 🌟 สร้างหมุดทั้งหมดเก็บไว้ (ทำแค่ครั้งเดียวตอนโหลดเสร็จ)
function buildMarkers() {
    if (markerCluster) markerCluster.clearMarkers();
    patientMarkers.forEach(item => item.marker.setMap(null));
    patientMarkers = [];

    allPatientsData.forEach((p) => {
        const lat = parseFloat(p.pat_latitude) || 0;
        const lng = parseFloat(p.pat_longitude) || 0;
        const danger = p.pat_danger_level || 'ไม่ระบุ';
        const recovered = isRecovered(p.pat_recovery_date);

        const marker = new google.maps.Marker({
            position: { lat, lng },
            icon: getMarkerIcon(danger, recovered),
            title: p.pat_name || 'ไม่ระบุ'
        });

        marker.addListener('click', () => {
            if (userMarker) return;
            focusOnPatient(p);
        });

        patientMarkers.push({ marker: marker, data: p });
    });

    applyFiltersAndRender();
}

// 🌟 ฟิลเตอร์และจัดกลุ่มหมุด (Cluster)
// 🌟 ฟิลเตอร์และจัดกลุ่มหมุด (Cluster)
// 🌟 ฟิลเตอร์และจัดกลุ่มหมุด (Cluster)
function applyFiltersAndRender() {
    if (patientMarkers.length === 0) return;

    // 1. ดึงค่าตัวกรองทั้งหมดจาก URL (เพิ่มวันที่เข้ามาด้วย)
    const urlParams = new URLSearchParams(window.location.search);
    const filterDisease = urlParams.get('disease') || 'ทั้งหมด';
    const filterDanger = urlParams.get('danger') || 'ทั้งหมด';
    const infStart = urlParams.get('inf_start');
    const infEnd = urlParams.get('inf_end');
    const recStart = urlParams.get('rec_start');
    const recEnd = urlParams.get('rec_end');

    // เช็คว่ามีการส่งค่าตัวกรองมาจากหน้า filter.html หรือไม่
    const isFromFilterPage = urlParams.has('disease') || urlParams.has('danger') || urlParams.has('inf_start') || urlParams.has('rec_start');

    if (activeDangerCircle) activeDangerCircle.setVisible(false);

    // 🚀 3.1 คัดกรองข้อมูลตามเงื่อนไข
    let filteredItems = patientMarkers.filter(item => {
        const p = item.data;
        const danger = p.pat_danger_level || 'ไม่ระบุ';
        const disease = p.pat_epidemic || 'ไม่ระบุ';
        const recovered = isRecovered(p.pat_recovery_date);
        const pLat = parseFloat(p.pat_latitude) || 0;
        const pLng = parseFloat(p.pat_longitude) || 0;

        let isVisible = true;
        if (!showInfected && !recovered) isVisible = false;
        if (!showRecovered && recovered) isVisible = false;
        if (filterDisease !== 'ทั้งหมด' && disease !== filterDisease) isVisible = false;
        if (filterDanger !== 'ทั้งหมด' && danger !== filterDanger) isVisible = false;

        // 🌟 กรองตามช่วงวันที่รับเชื้อ (ถ้ามีตั้งค่ามา)
        if (infStart && p.pat_infection_date < infStart) isVisible = false;
        if (infEnd && p.pat_infection_date > infEnd) isVisible = false;

        // 🌟 กรองตามช่วงวันที่หาย (ถ้ามีตั้งค่ามา)
        if (recStart && p.pat_recovery_date < recStart) isVisible = false;
        if (recEnd && p.pat_recovery_date > recEnd) isVisible = false;

        // กรองตามระยะทาง (ถ้ามีการตั้งค่ารัศมี)
        if (isVisible && currentFilterRadius > 0) {
            if (myLocationMarker) {
                const userPos = myLocationMarker.getPosition();
                const userLat = typeof userPos.lat === 'function' ? userPos.lat() : userPos.lat;
                const userLng = typeof userPos.lng === 'function' ? userPos.lng() : userPos.lng;
                
                const distance = getDistanceFromLatLonInM(userLat, userLng, pLat, pLng);
                if (distance > currentFilterRadius) {
                    isVisible = false; 
                }
            } else {
                isVisible = false;
            }
        }
        
        return isVisible;
    });

    // 🚀 3.2 เรียงลำดับข้อมูลจาก "ใหม่สุด" ไปหา "เก่าสุด"
    filteredItems.sort((a, b) => {
        const dateA = new Date(a.data.pat_created_at || 0).getTime() || parseInt(a.data.pat_id || 0);
        const dateB = new Date(b.data.pat_created_at || 0).getTime() || parseInt(b.data.pat_id || 0);
        return dateB - dateA; 
    });

    // 🚀 3.3 ตัดเอายอดตามจำนวน Limit ที่ตั้งไว้
    if (currentLimitFilter > 0) {
        filteredItems = filteredItems.slice(0, currentLimitFilter);
    }

    // 🚀 3.4 ดึงเฉพาะออบเจกต์ Marker ออกมาเพื่อวาดลงแผนที่
    let visibleMarkers = filteredItems.map(item => item.marker);

    // 🌟 สั่งให้ Clusterer จัดการกลุ่มหมุดให้สวยงาม
    if (!markerCluster) {
        markerCluster = new markerClusterer.MarkerClusterer({
            map: map,
            markers: visibleMarkers
        });
    } else {
        markerCluster.clearMarkers();
        markerCluster.addMarkers(visibleMarkers);
    }

    checkUserInDangerZone();

    // ====================================================
    // 🌟 ใหม่: เด้ง Popup แจ้งเตือนเมื่อมาจากหน้าตัวกรอง
    // ====================================================
    if (isFromFilterPage && !hasShownFilterPopup) {
        hasShownFilterPopup = true; // ล็อคไว้ไม่ให้เด้งซ้ำเวลาเลื่อนแผนที่
        
        const matchedData = filteredItems.map(item => item.data); // ดึงข้อมูลดิบออกมา
        
        if (matchedData.length > 0) {
            // บังคับโชว์รายการ (ส่ง true ไปด้วย)
            showPatientListPopup(matchedData, `พบข้อมูลที่ตรงกัน`, true); 
        } else {
            Swal.fire({ 
                icon: 'info', 
                title: 'ไม่พบข้อมูล', 
                text: 'ไม่มีผู้ป่วยที่ตรงกับเงื่อนไขตัวกรองที่คุณเลือกครับ', 
                confirmButtonColor: '#0E47A1' 
            });
        }
    }
}

function toggleFilter(type) {
    if (type === 'infected') {
        showInfected = !showInfected;
        document.getElementById('btnInfected').className = showInfected ? 'toggle-btn active' : 'toggle-btn inactive';
    } else {
        showRecovered = !showRecovered;
        document.getElementById('btnRecovered').className = showRecovered ? 'toggle-btn active' : 'toggle-btn inactive';
    }
    applyFiltersAndRender();
}

// ==========================================
// 4. UI Controls (Bottom Sheet)
// ==========================================
let countdownTimer;

function focusOnPatient(patient) {
    const lat = parseFloat(patient.pat_latitude) || 0;
    const lng = parseFloat(patient.pat_longitude) || 0;
    
    map.panTo({ lat, lng });
    if (map.getZoom() < 17) map.setZoom(17); // 🌟 ซูมเข้าไปใกล้ๆ ให้กลุ่มแตกออก
    
    const name = (patient.pat_name || 'ไม่ระบุ') + ' ' + (patient.pat_surname || '');
    const danger = patient.pat_danger_level || 'ไม่ระบุ';
    const disease = patient.pat_epidemic || 'ไม่ระบุ';
    const desc = patient.pat_description || 'ไม่มีคำอธิบาย';
    const sickDate = patient.pat_sick_date || '-';
    const recoveryDate = patient.pat_recovery_date || '';
    const recovered = isRecovered(recoveryDate);
    const dangerRange = parseFloat(patient.pat_danger_range) || 0;

    openBottomSheet({ name, danger, disease, desc, sickDate, recoveryDate, recovered, lat, lng, dangerRange });
}

function openBottomSheet(data) {
    const badge = document.getElementById('zoneStatusBadge');
    if (badge) badge.style.display = 'none';

    document.getElementById('sheetName').innerText = data.name;
    document.getElementById('sheetDanger').innerText = data.danger;
    document.getElementById('sheetDanger').style.color = data.recovered ? '#4CAF50' : '#F44336';
    document.getElementById('sheetDisease').innerText = data.disease;
    
    let descText = data.desc;
    if (data.sickDate !== '-') descText = `เริ่มป่วย: ${formatThaiDate(data.sickDate)}<br><br>${data.desc}`;
    document.getElementById('sheetDesc').innerHTML = descText;

    if (!data.recovered && data.dangerRange > 0) {
        let dColor = "#2196F3";
        if (data.danger === 'เสียชีวิต') dColor = "#F44336";
        else if (data.danger === 'ระยะที่สอง') dColor = "#FF9800";
        else if (data.danger === 'ระยะแรก') dColor = "#FFEB3B";
        
        activeDangerCircle.setOptions({
            center: { lat: data.lat, lng: data.lng },
            radius: data.dangerRange,
            fillColor: dColor,
            strokeColor: dColor,
            visible: true
        });
    } else {
        activeDangerCircle.setVisible(false);
    }

    clearInterval(countdownTimer);
    if (data.recovered) {
        document.getElementById('sheetStatus').innerText = "หายแล้ว";
    } else if (data.recoveryDate) {
        startCountdown(data.recoveryDate);
    } else {
        document.getElementById('sheetStatus').innerText = "ไม่ระบุวันที่หาย";
    }

    document.getElementById('bottomSheet').classList.add('show');
    document.getElementById('confirmBar').classList.remove('show');
}

function closeBottomSheet() {
    clearInterval(countdownTimer);
    document.getElementById('bottomSheet').classList.remove('show');
    if (activeDangerCircle) activeDangerCircle.setVisible(false); 
    checkUserInDangerZone();
}

function startCountdown(recoveryDateStr) {
    const targetDateObj = new Date(recoveryDateStr);
    targetDateObj.setHours(23, 59, 59, 999);
    const targetDate = targetDateObj.getTime();

    countdownTimer = setInterval(() => {
        const now = new Date().getTime();
        const distance = targetDate - now;

        if (distance < 0) {
            clearInterval(countdownTimer);
            document.getElementById('sheetStatus').innerText = "หายแล้ว";
            applyFiltersAndRender(); 
            return;
        }

        const days = Math.floor(distance / (1000 * 60 * 60 * 24));
        const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        
        let timeRemaining = "จะหายภายใน ";
        if (days > 0) timeRemaining += `${days} วัน `;
        timeRemaining += `${hours} ชม.`;

        document.getElementById('sheetStatus').innerText = timeRemaining;
    }, 1000);
}

// ==========================================
// 5. ระบบค้นหา
// ==========================================
function searchLocation() {
    const query = document.getElementById('searchInput').value.trim().toLowerCase();
    if (!query) return;

    const matchedPatients = allPatientsData.filter(patient => {
        const name = `${patient.pat_name || ''} ${patient.pat_surname || ''}`.toLowerCase();
        const disease = (patient.pat_epidemic || '').toLowerCase();
        return name.includes(query) || disease.includes(query); 
    });

    if (matchedPatients.length > 0) {
        showPatientListPopup(matchedPatients, "พบข้อมูลที่ตรงกัน");
    } else {
        const geocoder = new google.maps.Geocoder();
        geocoder.geocode({ address: query }, (results, status) => {
            if (status === "OK") {
                map.panTo(results[0].geometry.location);
                map.setZoom(16);
                closeBottomSheet();
            } else {
                Swal.fire({ icon: 'error', title: 'ไม่พบข้อมูล', text: 'ไม่พบข้อมูล', confirmButtonColor: '#0E47A1' });
            }
        });
    }
}

function showPatientListPopup(matchedPatients, titleText, forceShowList = false) {
    // ถ้าเจอคนเดียว และไม่ได้โดนบังคับให้โชว์เป็น List (เช่น ค้นหาผ่านกล่องค้นหา) ให้เลื่อนไปหาเลย
    if (matchedPatients.length === 1 && !forceShowList) {
        focusOnPatient(matchedPatients[0]);
        return;
    }
    
    // 🌟 เพิ่มสรุปจำนวนรายการไว้ด้านบน
    let listHtml = `<div style="text-align: center; font-size: 15px; margin-bottom: 12px; color: #555; font-weight: 500;">
                        พบข้อมูลทั้งหมด <span style="color: #0E47A1; font-weight: bold;">${matchedPatients.length}</span> รายการ
                    </div>`;
                    
    listHtml += '<div style="max-height: 300px; overflow-y: auto; text-align: left;">';
    
    matchedPatients.forEach((p, index) => {
        const pName = `${p.pat_name || 'ไม่ระบุ'} ${p.pat_surname || ''}`;
        const pDisease = p.pat_epidemic || 'ไม่ระบุโรค';
        const pDanger = p.pat_danger_level || 'ไม่ระบุ'; 
        const isRec = isRecovered(p.pat_recovery_date);
        const pStatus = isRec ? '<span style="color: #4CAF50;">(หายแล้ว)</span>' : '<span style="color: #F44336;">(ติดเชื้อ)</span>';
        let dangerColor = isRec ? "#4CAF50" : (pDanger === 'เสียชีวิต' ? "#F44336" : (pDanger === 'ระยะที่สอง' ? "#FF9800" : "#E6B800"));
        
        listHtml += `
            <div style="padding: 12px; border-bottom: 1px solid #eee; cursor: pointer; border-radius: 8px;" 
                 onclick="selectSearchResult(${index})">
                <div style="font-weight: bold; color: #0E47A1; font-size: 16px;">${pName} ${pStatus}</div>
                <div style="font-size: 14px; color: #555; margin-top: 4px;">โรค: ${pDisease} | ระดับ: <span style="color: ${dangerColor}; font-weight: 600;">${pDanger}</span></div>
            </div>
        `;
    });
    listHtml += '</div>';

    window.tempSearchResults = matchedPatients;
    
    Swal.fire({ 
        title: titleText, 
        html: listHtml, 
        showConfirmButton: false, 
        showCloseButton: true,
        customClass: {
            container: 'swal2-container-high-zindex'
        }
    });
}

window.selectSearchResult = function(index) {
    Swal.close();
    if (window.tempSearchResults && window.tempSearchResults[index]) focusOnPatient(window.tempSearchResults[index]);
};

// ==========================================
// 6. โหมดปักหมุด 
// ==========================================
function addUserMarker(latLng) {
    if (currentUserRole === 'อสม.') {
        Swal.fire({ icon: 'warning', title: 'จำกัดสิทธิ์', text: 'เฉพาะเจ้าหน้าที่ รพ.สต. เท่านั้น', confirmButtonColor: '#0E47A1' });
        return; 
    }
    dismissSnackbar();
    closeBottomSheet();
    if (userMarker) userMarker.setMap(null);

    userMarker = new google.maps.Marker({ position: latLng, map: map });
    const confirmBar = document.getElementById('confirmBar');
    if (confirmBar) confirmBar.classList.add('show');
    
    const badge = document.getElementById('zoneStatusBadge');
    if (badge) badge.style.display = 'none';
    
    const btnConfirm = document.querySelector('.btn-confirm');
    if (btnConfirm) btnConfirm.innerHTML = isPickMode ? '<i class="fa-solid fa-check"></i> ยืนยันตำแหน่ง' : '<i class="fa-solid fa-user-plus"></i> เพิ่มผู้ป่วยที่พิกัดนี้';
}

function clearUserMarker() {
    if (userMarker) userMarker.setMap(null);
    userMarker = null;
    document.getElementById('confirmBar').classList.remove('show');
    checkUserInDangerZone();
}

function confirmLocation() {
    if (userMarker) {
        const lat = userMarker.getPosition().lat();
        const lng = userMarker.getPosition().lng();
        window.location.href = `add_data?lat=${lat}&lng=${lng}&set=${isPickMode ? targetSet : 1}`;
    }
}

// ==========================================
// 7. จัดการเมนู และควบคุมแผนที่
// ==========================================
function openDrawer() {
    const badge = document.getElementById('zoneStatusBadge');
    if (badge) badge.style.display = 'none';
    document.getElementById('drawerOverlay').classList.add('show');
    document.getElementById('drawer').classList.add('show');
}

function closeDrawer() {
    document.getElementById('drawerOverlay').classList.remove('show');
    document.getElementById('drawer').classList.remove('show');
    checkUserInDangerZone();
}

function resetCompass() { map.setHeading(0); map.setTilt(0); }

let isSatellite = false;
function toggleMapType() {
    isSatellite = !isSatellite;
    map.setMapTypeId(isSatellite ? "hybrid" : "roadmap"); 
}

function goToMyLocation() {
    if (myLocationMarker) {
        map.panTo(myLocationMarker.getPosition());
    } else {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(pos => {
                const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                map.setCenter(p);
                updateMyLocationMarker(p);
            }, null, { enableHighAccuracy: true });
        }
    }
}

async function fetchUserData() {
    const userId = localStorage.getItem('userId'); 
    if (!userId) return;
    try {
        const response = await fetch(`${API}get_user.php?stf_id=${userId}`);
        const data = await response.json();
        if (data && data.length > 0) {
            const user = data[0]; 
            currentUserRole = user.stf_role;
            if (currentUserRole === 'อสม.') {
                const addDataMenu = document.querySelector('li[onclick*="add_data"]');
                if (addDataMenu) addDataMenu.style.display = 'none';
            }
            document.getElementById('drawerName').innerText = user.stf_username || user.stf_fname || 'ไม่ระบุชื่อผู้ใช้';
            document.getElementById('drawerEmail').innerText = user.stf_email || 'ไม่ระบุอีเมล';
            if (user.stf_avatar && user.stf_avatar.trim() !== "") {
                document.getElementById('drawerAvatar').innerHTML = `<img src="${API}${user.stf_avatar}" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover; border: 2px solid white;">`;
            } else {
                const shortName = (user.stf_fname || user.stf_username || "U").substring(0, 2).toUpperCase();
                document.getElementById('drawerAvatar').innerHTML = `<img src="https://ui-avatars.com/api/?name=${shortName}&background=0D8ABC&color=fff&size=140" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover; border: 2px solid white;">`;
            }
        }
    } catch (error) { console.error("Error User Data:", error); }
}

function logout() {
    Swal.fire({
        title: 'ยืนยันการออกจากระบบ?', icon: 'warning', showCancelButton: true, confirmButtonColor: '#0E47A1', cancelButtonColor: '#d33',
        confirmButtonText: 'ใช่, ออกจากระบบ', cancelButtonText: 'ยกเลิก', reverseButtons: true, borderRadius: '20px', 
    }).then((result) => {
        if (result.isConfirmed) {
            localStorage.removeItem('userId');
            window.location.replace('index');
        }
    });
}

function dismissSnackbar() {
    const snackbar = document.getElementById('pickModeSnackbar');
    if (snackbar) snackbar.classList.remove('show');
}

function initGeolocation() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition((pos) => {
            const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            updateMyLocationMarker(p);
            const urlParams = new URLSearchParams(window.location.search);
            if (urlParams.get('action') !== 'focus') map.setCenter(p);
        }, null, { timeout: 5000, enableHighAccuracy: false });

        myLocationWatchId = navigator.geolocation.watchPosition(
            (position) => {
                const pos = { lat: position.coords.latitude, lng: position.coords.longitude };
                updateMyLocationMarker(pos);
            }, null, { enableHighAccuracy: true, maximumAge: 10000, timeout: 10000 }
        );
    }
}

function setupMapListeners(urlParams) {
    let longPressTimeout;
    let isMapMoving = false; 
    
    map.addListener('mousedown', (e) => {
        if (e.domEvent && e.domEvent.touches && e.domEvent.touches.length > 1) return; 
        isMapMoving = false; 
        longPressTimeout = setTimeout(() => {
            if (!isMapMoving) {
                addUserMarker(e.latLng);
            }
        }, 800); 
    });
    
    map.addListener('mouseup', () => clearTimeout(longPressTimeout));
    map.addListener('mouseout', () => clearTimeout(longPressTimeout));
    map.addListener('dragstart', () => { isMapMoving = true; clearTimeout(longPressTimeout); });
    map.addListener('bounds_changed', () => { isMapMoving = true; clearTimeout(longPressTimeout); });
    map.addListener("click", () => { closeBottomSheet(); document.getElementById('searchInput').blur(); });

    const latParam = urlParams.get('lat');
    const lngParam = urlParams.get('lng');
    const action = urlParams.get('action');

    if (action === 'focus' && latParam && lngParam) {
        const targetPos = { lat: parseFloat(latParam), lng: parseFloat(lngParam) };
        map.setCenter(targetPos);
        map.setZoom(18);
        const checkDataInterval = setInterval(() => {
            if (allPatientsData.length > 0) {
                clearInterval(checkDataInterval);
                const p = allPatientsData.find(p => parseFloat(p.pat_latitude).toFixed(6) === targetPos.lat.toFixed(6));
                if (p) focusOnPatient(p);
            }
        }, 100);
    }
}

async function refreshData() {
    const icon = document.querySelector('.refresh-btn i');
    icon.classList.add('spinning');
    try {
        await fetchPatientData();
        const Toast = Swal.mixin({ toast: true, position: 'bottom-start', showConfirmButton: false, timer: 2000 });
        Toast.fire({ icon: 'success', title: 'อัปเดตข้อมูลล่าสุดแล้ว' });
    } catch (error) {
        console.error("Refresh failed:", error);
    } finally {
        setTimeout(() => { icon.classList.remove('spinning'); }, 500);
    }
}

function handleMapActionBtn() {
    if (isPickMode) { history.back(); } else { refreshData(); }
}

function formatThaiDate(dateString) {
    if (!dateString || dateString === '-' || dateString.startsWith('0000')) return '-';
    const months = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString; 
    return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear() + 543}`;
}

function initZoneBadge() {
    const badge = document.createElement('div');
    badge.id = 'zoneStatusBadge';
    badge.style.position = 'fixed';
    badge.style.bottom = '40px';
    badge.style.left = '50%';
    badge.style.transform = 'translateX(-50%)';
    badge.style.padding = '8px 16px';
    badge.style.borderRadius = '20px';
    badge.style.fontWeight = 'bold';
    badge.style.fontSize = '14px';
    badge.style.whiteSpace = 'nowrap';
    badge.style.display = 'none'; 
    badge.style.alignItems = 'center';
    badge.style.gap = '8px';
    badge.style.zIndex = '1000';
    badge.style.boxShadow = '0 2px 10px rgba(0,0,0,0.2)';
    badge.style.transition = 'all 0.3s ease';
    document.body.appendChild(badge);
    
    const style = document.createElement('style');
    style.innerHTML = `
        @keyframes pulseDanger { 0% { box-shadow: 0 0 0 0 rgba(244, 67, 54, 0.7); } 70% { box-shadow: 0 0 0 10px rgba(244, 67, 54, 0); } 100% { box-shadow: 0 0 0 0 rgba(244, 67, 54, 0); } }
        .status-safe { background-color: #4CAF50; color: white; border: 2px solid white; }
        .status-danger { background-color: #F44336; color: white; border: 2px solid white; animation: pulseDanger 1.5s infinite; }
    `;
    document.head.appendChild(style);
}

function getDistanceFromLatLonInM(lat1, lon1, lat2, lon2) {
    const R = 6371e3; 
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
}

function checkUserInDangerZone() {
    if (!myLocationMarker || allPatientsData.length === 0) return;
    const userPos = myLocationMarker.getPosition();
    const userLat = typeof userPos.lat === 'function' ? userPos.lat() : userPos.lat;
    const userLng = typeof userPos.lng === 'function' ? userPos.lng() : userPos.lng;
    let inDanger = false;

    for (let i = 0; i < allPatientsData.length; i++) {
        const patient = allPatientsData[i];
        const recovered = isRecovered(patient.pat_recovery_date);
        const dangerRange = parseFloat(patient.pat_danger_range) || 0;
        
        if (!recovered && dangerRange > 0) {
            const distance = getDistanceFromLatLonInM(userLat, userLng, parseFloat(patient.pat_latitude), parseFloat(patient.pat_longitude));
            if (distance <= dangerRange) {
                inDanger = true;
                break; 
            }
        }
    }

    const badge = document.getElementById('zoneStatusBadge');
    if (badge) {
        if (!canShowAlert()) { badge.style.display = 'none'; return; }
        badge.style.display = 'flex';
        if (inDanger) {
            badge.className = 'status-danger';
            badge.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> ระวัง! คุณอยู่ในเขตโรคระบาด`;
        } else {
            badge.className = 'status-safe';
            badge.innerHTML = `<i class="fa-solid fa-shield-halved"></i> คุณอยู่นอกพื้นที่เสี่ยง`;
        }
    }
}

function canShowAlert() {
    if (typeof isPickMode !== 'undefined' && isPickMode) return false;
    const drawer = document.getElementById('drawer');
    const isDrawerOpen = drawer ? drawer.classList.contains('show') : false;
    const bottomSheet = document.getElementById('bottomSheet');
    const isSheetOpen = bottomSheet ? bottomSheet.classList.contains('show') : false;
    const confirmBar = document.getElementById('confirmBar');
    const isConfirmBarOpen = confirmBar ? confirmBar.classList.contains('show') : false;
    const isSwalOpen = typeof Swal !== 'undefined' && Swal.isVisible();
    return !isDrawerOpen && !isSheetOpen && !isConfirmBarOpen && !isSwalOpen;
}

// ==========================================
// 🚀 ฟังก์ชัน Popup เลือกระยะทางรัศมี + จำนวนรายการล่าสุด
// ==========================================
function openMapFilterPopup() {
    if (!myLocationMarker) {
        Swal.fire({ icon: 'warning', title: 'ไม่พบตำแหน่งของคุณ', text: 'กรุณารอระบบจับสัญญาณ GPS หรือกดยืนยันการเข้าถึงตำแหน่งก่อนครับ', confirmButtonColor: '#0E47A1' });
        return;
    }

    Swal.fire({
        title: 'ตั้งค่าการแสดงผล',
        html: `
            <div style="text-align: left; margin-bottom: 5px; font-weight: bold; color: #0E47A1; font-size: 15px;">📍 ระยะทางรอบตัว (รัศมี)</div>
            <select id="radiusSelect" class="swal2-select" style="width: 100%; display: flex; font-size: 15px; padding: 10px; margin: 0 auto 10px;">
                <option value="0" ${currentFilterRadius === 0 ? 'selected' : ''}>🌍 แสดงทั้งหมด</option>
                <option value="100" ${currentFilterRadius === 100 ? 'selected' : ''}>📍 รัศมี 100 เมตร</option>
                <option value="500" ${currentFilterRadius === 500 ? 'selected' : ''}>📍 รัศมี 500 เมตร</option>
                <option value="1000" ${currentFilterRadius === 1000 ? 'selected' : ''}>📍 รัศมี 1 กิโลเมตร</option>
                <option value="5000" ${currentFilterRadius === 5000 ? 'selected' : ''}>📍 รัศมี 5 กิโลเมตร</option>
                <option value="custom" ${currentFilterRadius > 0 && ![100,500,1000,5000].includes(currentFilterRadius) ? 'selected' : ''}>⚙️ กำหนดระยะทางเอง...</option>
            </select>
            <input type="number" id="customRadiusInput" class="swal2-input" placeholder="ระบุระยะทาง (เมตร)" 
                   style="display: ${currentFilterRadius > 0 && ![100,500,1000,5000].includes(currentFilterRadius) ? 'flex' : 'none'}; width: 85%; margin: 0 auto 15px;">

            <hr style="border: 0; border-top: 1px dashed #ccc; margin: 15px 0;">

            <div style="text-align: left; margin-bottom: 5px; font-weight: bold; color: #0E47A1; font-size: 15px;">📋 จำนวนรายการล่าสุด</div>
            <select id="limitSelect" class="swal2-select" style="width: 100%; display: flex; font-size: 15px; padding: 10px; margin: 0 auto 10px;">
                <option value="0" ${currentLimitFilter === 0 ? 'selected' : ''}>📋 แสดงทั้งหมด</option>
                <option value="50" ${currentLimitFilter === 50 ? 'selected' : ''}>⭐ 50 รายการล่าสุด</option>
                <option value="100" ${currentLimitFilter === 100 ? 'selected' : ''}>⭐ 100 รายการล่าสุด</option>
                <option value="300" ${currentLimitFilter === 300 ? 'selected' : ''}>⭐ 300 รายการล่าสุด</option>
                <option value="500" ${currentLimitFilter === 500 ? 'selected' : ''}>⭐ 500 รายการล่าสุด</option>
                <option value="custom" ${currentLimitFilter > 0 && ![50,100,300,500].includes(currentLimitFilter) ? 'selected' : ''}>⚙️ กำหนดจำนวนเอง...</option>
            </select>
            <input type="number" id="customLimitInput" class="swal2-input" placeholder="ระบุจำนวนรายการ" 
                   style="display: ${currentLimitFilter > 0 && ![50,100,300,500].includes(currentLimitFilter) ? 'flex' : 'none'}; width: 85%; margin: 0 auto 10px;">
        `,
        didOpen: () => {
            // ระบบจัดการซ่อน/โชว์ช่องกำหนดเองของ "รัศมี"
            const radiusSelect = document.getElementById('radiusSelect');
            const customRadiusInput = document.getElementById('customRadiusInput');
            if (currentFilterRadius > 0 && ![100,500,1000,5000].includes(currentFilterRadius)) {
                customRadiusInput.value = currentFilterRadius;
            }
            radiusSelect.addEventListener('change', (e) => {
                if (e.target.value === 'custom') {
                    customRadiusInput.style.display = 'flex';
                    customRadiusInput.focus();
                } else {
                    customRadiusInput.style.display = 'none';
                }
            });

            // ระบบจัดการซ่อน/โชว์ช่องกำหนดเองของ "จำนวน"
            const limitSelect = document.getElementById('limitSelect');
            const customLimitInput = document.getElementById('customLimitInput');
            if (currentLimitFilter > 0 && ![50,100,300,500].includes(currentLimitFilter)) {
                customLimitInput.value = currentLimitFilter;
            }
            limitSelect.addEventListener('change', (e) => {
                if (e.target.value === 'custom') {
                    customLimitInput.style.display = 'flex';
                    customLimitInput.focus();
                } else {
                    customLimitInput.style.display = 'none';
                }
            });
        },
        showCancelButton: true,
        confirmButtonText: 'ตกลง',
        cancelButtonText: 'ยกเลิก',
        confirmButtonColor: '#0E47A1',
        preConfirm: () => {
            // ดึงค่า รัศมี
            const radiusSelectVal = document.getElementById('radiusSelect').value;
            let radiusResult = 0;
            if (radiusSelectVal === 'custom') {
                radiusResult = parseInt(document.getElementById('customRadiusInput').value);
                if (!radiusResult || radiusResult < 0) {
                    Swal.showValidationMessage('กรุณาระบุระยะทางให้ถูกต้อง');
                    return false;
                }
            } else {
                radiusResult = parseInt(radiusSelectVal);
            }

            // ดึงค่า จำนวนรายการ
            const limitSelectVal = document.getElementById('limitSelect').value;
            let limitResult = 0;
            if (limitSelectVal === 'custom') {
                limitResult = parseInt(document.getElementById('customLimitInput').value);
                if (!limitResult || limitResult <= 0) {
                    Swal.showValidationMessage('กรุณาระบุจำนวนรายการให้ถูกต้อง');
                    return false;
                }
            } else {
                limitResult = parseInt(limitSelectVal);
            }

            // ส่งค่า 2 ตัวกลับไปประมวลผล
            return { radius: radiusResult, limit: limitResult };
        }
    }).then((result) => {
        if (result.isConfirmed) {
            currentFilterRadius = result.value.radius;
            currentLimitFilter = result.value.limit;
            
            // อัปเดตการแสดงผลวงกลมรัศมี
            if (currentFilterRadius > 0) {
                const pos = myLocationMarker.getPosition();
                userRadiusCircle.setOptions({
                    center: pos,
                    radius: currentFilterRadius,
                    visible: true
                });
                map.panTo(pos); 
                
                // ปรับระยะซูมให้เหมาะสมกับรัศมี
                if(currentFilterRadius <= 100) map.setZoom(17);
                else if(currentFilterRadius <= 500) map.setZoom(15);
                else if(currentFilterRadius <= 1000) map.setZoom(14);
                else map.setZoom(12);
                
            } else {
                userRadiusCircle.setVisible(false); // ปิดวงกลมถ้าเลือก "แสดงทั้งหมด"
            }
            
            // เรียกใช้ฟังก์ชันกรองข้อมูลใหม่
            applyFiltersAndRender();
            
            // สร้างข้อความ Toast เด้งบอกสถานะ
            let toastMsg = 'แสดงข้อมูลทั้งหมด';
            if(currentFilterRadius > 0 && currentLimitFilter > 0) toastMsg = `รัศมี ${currentFilterRadius}ม. | ${currentLimitFilter} รายการล่าสุด`;
            else if (currentFilterRadius > 0) toastMsg = `แสดงเฉพาะในรัศมี ${currentFilterRadius} เมตร`;
            else if (currentLimitFilter > 0) toastMsg = `แสดง ${currentLimitFilter} รายการล่าสุด`;
            
            Swal.fire({
                toast: true, position: 'bottom-start', icon: 'success',
                title: toastMsg,
                showConfirmButton: false, timer: 2500
            });
        }
    });
}