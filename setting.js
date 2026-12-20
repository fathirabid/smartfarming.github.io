// ==========================================================
// AGROSKOR: Modul Pengaturan Sistem (Ambang Batas, Reboot ESP32, & Notifikasi)
// Fungsi jam, autentikasi, modal, toast, & Firebase diinisialisasi di common.js
// ==========================================================

// Sinkronisasi Panel Pengaturan saat status Admin berubah (dipanggil otomatis oleh common.js)
window.onAdminStateChange = function(loginStatus) {
    const setBox = document.getElementById('admin-settings-panel');
    if (setBox) setBox.style.display = loginStatus ? 'block' : 'none';
};

// ==========================================================
// FUNGSI KHUSUS HALAMAN SETTINGS
// ==========================================================

// --- FUNGSI BERSIHKAN CACHE / FORMAT SD CARD JARAK JAUH ---
function clearCache() {
    if(confirm("PERINGATAN: Seluruh data log sejarah yang tersimpan di memori SD Card alat akan dihapus permanen. Lanjutkan?")) {
        database.ref('AgroskorPro/Command/clearLog').set(true)
        .then(() => {
            showToast('success', 'Memori Dibersihkan', 'Perintah format memori telah dikirim ke ESP32.');
        })
        .catch((error) => {
            showToast('error', 'Gagal', 'Sinyal gagal dikirim: ' + error.message);
        });
    }
}

// --- TAMPILKAN AMBANG BATAS SISTEM PAKAR (hanya baca) ---
// Alat tidak lagi membaca AgroskorPro/Settings/Thresholds. Batas diatur di firmware
// (agroskor_ai.h) dan dicerminkan di agroskor-rules.js.
function tampilkanBatas() {
    const body = document.getElementById('batas-body');
    if (!body || typeof AGROSKOR_RULES === 'undefined') return;
    const B = AGROSKOR_RULES.BATAS, D = AGROSKOR_RULES.DOSIS;
    const f = (x) => String(x).replace('.', ',');
    const baris = [
        ["pH ideal bawang merah", `${f(B.PH_MIN)} sampai ${f(B.PH_MAX)}`, "Juknis BPTP Jakarta (2018)"],
        ["Dolomit jika pH di bawah batas", `${D.DOLOMIT} g per pot`, "Juknis BPTP Jakarta (2018)"],
        ["Pupuk", `SP-36 ${D.SP36} g saat tanam, NPK ${D.NPK} g umur 14 hari dan 1 bulan`, "Juknis BPTP Jakarta (2018)"],
        ["EC maksimum", `${B.EC_MAKS} \u00b5S/cm`, "Asumsi tim, mengacu ambang FAO 1,2 dS/m"],
        ["Kelembapan", `${B.KEL_MIN} sampai ${B.KEL_MAX}%`, "Asumsi tim"],
        ["Nitrogen, fosfor, kalium (untuk skor)", `${B.N}, ${B.P}, ${B.K} mg/kg`, "Asumsi tim"]
    ];
    body.innerHTML = baris.map(r => `<tr><td>${r[0]}</td><td><strong>${r[1]}</strong></td><td>${r[2]}</td></tr>`).join("");
}
document.addEventListener("DOMContentLoaded", tampilkanBatas);

// --- FUNGSI REBOOT JARAK JAUH ---
function showRebootModal() { document.getElementById('rebootModal').style.display = 'flex'; }
function closeRebootModal() { document.getElementById('rebootModal').style.display = 'none'; }

// --- FUNGSI EKSEKUSI REBOOT FIREBASE ---
function confirmReboot() {
    // 1. Tutup modal terlebih dahulu
    closeRebootModal();

    // 2. Kirim perintah ke Firebase
    database.ref('AgroskorPro/Command/reboot').set(true)
    .then(() => {
        showToast('success', 'Sinyal Dikirim', 'Mengeksekusi Reboot pada ESP32...');
        
        // Memunculkan efek terputus secara visual setelah 2 detik
        setTimeout(() => {
            showToast('error', 'Koneksi Terputus', 'Alat sedang restart. Menunggu koneksi ulang...');
        }, 2000);
    })
    .catch((error) => {
        showToast('error', 'Gagal', 'Sinyal gagal dikirim: ' + error.message);
    });
}

// ==========================================
// PENGATURAN PREFERENSI NOTIFIKASI
// ==========================================

// 1. Fungsi untuk membaca status dari Firebase secara realtime
function initNotifSync() {
    // Kita buat path baru di Firebase: AgroskorPro/Settings/Notifications
    database.ref('AgroskorPro/Settings/Notifications').on('value', (snapshot) => {
        const data = snapshot.val();
        if (data) {
            // Update posisi toggle sesuai data di database
            if(document.getElementById('notif-kritis')) document.getElementById('notif-kritis').checked = data.kritis || false;
            if(document.getElementById('notif-wa')) document.getElementById('notif-wa').checked = data.wa || false;
            if(document.getElementById('notif-email')) document.getElementById('notif-email').checked = data.email || false;
        }
    });
}

// 2. Fungsi untuk menyimpan perubahan ke Firebase saat toggle digeser
function updateNotifSetting(key, isChecked) {
    database.ref('AgroskorPro/Settings/Notifications/' + key).set(isChecked)
    .then(() => {
        
        // 1. Tentukan nama fitur berdasarkan tombol (key) yang diklik
        let namaFitur = "";
        if (key === 'kritis') {
            namaFitur = "Peringatan Lahan Kritis";
        } else if (key === 'wa') {
            namaFitur = "Integrasi Bot WhatsApp";
        } else if (key === 'email') {
            namaFitur = "Notifikasi Email Darurat";
        }

        // 2. Munculkan Toast dengan nama fitur yang spesifik
        if (isChecked === true) {
            showToast('success', 'Diaktifkan', namaFitur + ' telah dihidupkan.');
        } else {
            showToast('error', 'Dinonaktifkan', namaFitur + ' berhasil dimatikan.'); 
        }
        
    })
    .catch((error) => {
        showToast('error', 'Gagal', 'Terjadi kesalahan: ' + error.message);
        
        // Kembalikan posisi toggle jika gagal
        setTimeout(() => { document.getElementById('notif-' + key).checked = !isChecked; }, 500);
    });
}

// Panggil fungsi sinkronisasi agar saat halaman dimuat, toggle langsung menyesuaikan
if (database) {
    initNotifSync();
}

