// ==========================================================
// AGROSKOR: Modul Universal (Jam, Firebase, Autentikasi, Modal, Toast, & Responsif)
// Dipakai bersama oleh: index.html, history.html, mapping.html, setting.html, about.html
// ==========================================================

// 1. Inisialisasi Ikon & Jam Real-Time Sidebar
if (typeof feather !== 'undefined') feather.replace();

function updateTime() {
    const now = new Date();
    const clockEl = document.getElementById('clock');
    const dateEl = document.getElementById('date');
    if (clockEl) clockEl.innerText = now.toLocaleTimeString('id-ID', { hour12: false });
    if (dateEl) {
        dateEl.innerText = now.toLocaleDateString('id-ID', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });
    }
}
setInterval(updateTime, 1000);
updateTime();

// 2. Konfigurasi & Inisialisasi Firebase Terpusat (aman dilewati jika halaman tidak memuat SDK Firebase)
const firebaseConfig = {
    apiKey: "AIzaSyA7jwKuPkjPtjcrv0wtXq13EP8uQfKrMX0",
    authDomain: "radlab-iot.firebaseapp.com",
    databaseURL: "https://radlab-iot-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "radlab-iot",
    storageBucket: "radlab-iot.firebasestorage.app",
    messagingSenderId: "82363834416",
    appId: "1:82363834416:web:f9cbc4bacfb3fbdcd8cdf5",
    measurementId: "G-7V4PYQB2QR"
};

let database = null;
if (typeof firebase !== 'undefined') {
    if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
    }
    database = firebase.database();
}

// 3. Status Sesi Admin
let isLoggedIn = localStorage.getItem("adminLoggedIn") === "true";
if (!isLoggedIn) {
    sessionStorage.removeItem("liveCsvBackup");
}

// 4. Kontrol Modal Login & Logout
function showLogin() {
    const modal = document.getElementById('loginModal');
    if (modal) modal.style.display = 'flex';
}

function closeLogin() {
    const modal = document.getElementById('loginModal');
    if (modal) modal.style.display = 'none';
}

function handleLogout() {
    const modal = document.getElementById('logoutModal');
    if (modal) modal.style.display = 'flex';
}

function closeLogoutModal() {
    const modal = document.getElementById('logoutModal');
    if (modal) modal.style.display = 'none';
}

// 5. Notifikasi Toast & Modal Status (dengan pembersih timer anti-tumpang-tindih)
let toastTimer = null;
let statusModalTimer = null;

function showToast(status, title, msg) {
    const toast = document.getElementById('toast');
    if (!toast) return;

    clearTimeout(toastTimer);

    const titleEl = document.getElementById('toast-title');
    const msgEl = document.getElementById('toast-msg');
    if (titleEl) titleEl.innerText = title;
    if (msgEl) msgEl.innerText = msg;

    toast.className = "toast-container";
    toast.classList.add(status === 'success' ? 'toast-success' : 'toast-error');
    toast.classList.add('show');

    toastTimer = setTimeout(() => {
        toast.classList.remove('show');
    }, 3200);
}

function showStatusModal(type, title, message) {
    const modal = document.getElementById('statusModal');
    if (!modal) return;

    clearTimeout(statusModalTimer);

    const icon = document.getElementById('statusIcon');
    const titleEl = document.getElementById('statusTitle');
    const msgEl = document.getElementById('statusMessage');
    const box = modal.querySelector('.status-box');

    if (box) {
        if (type === 'success') {
            if (icon) icon.innerText = "✅";
            box.className = "modal-content status-box success";
        } else if (type === 'error') {
            if (icon) icon.innerText = "❌";
            box.className = "modal-content status-box error";
        } else {
            if (icon) icon.innerText = "⚠️";
            box.className = "modal-content status-box warning";
        }
    }

    if (titleEl) titleEl.innerText = title;
    if (msgEl) msgEl.innerText = message;

    modal.classList.remove('show-loader');
    modal.style.display = 'flex';
    void modal.offsetWidth; // Restart animasi loader-line
    modal.classList.add('show-loader');

    statusModalTimer = setTimeout(() => {
        modal.style.display = 'none';
        modal.classList.remove('show-loader');
    }, 2000);
}

// 6. Sinkronisasi UI Berdasarkan Status Login Admin
function applyAdminState(loginStatus, meta) {
    isLoggedIn = Boolean(loginStatus);
    const info = meta || { reason: 'init' };

    const guestView = document.getElementById('guest-view');
    const adminView = document.getElementById('admin-view');
    const guestWarning = document.getElementById('guest-warning');

    if (isLoggedIn) {
        if (guestView) guestView.style.display = 'none';
        if (adminView) adminView.style.display = 'block';
        if (guestWarning) guestWarning.style.display = 'none';
    } else {
        if (guestView) guestView.style.display = 'block';
        if (adminView) adminView.style.display = 'none';
        if (guestWarning) guestWarning.style.display = 'block';
    }

    if (typeof window.onAdminStateChange === 'function') {
        window.onAdminStateChange(isLoggedIn, info);
    }
}

// 7. Eksekusi Logout Terpusat (membersihkan sesi di semua halaman)
function confirmLogout() {
    localStorage.removeItem("adminLoggedIn");
    sessionStorage.removeItem("liveCsvBackup");

    closeLogoutModal();
    applyAdminState(false, { reason: 'logout' });

    showStatusModal('success', 'Sesi Berakhir', 'Anda telah keluar dari sesi admin.');
    showToast('success', 'Logout Berhasil', 'Sesi admin telah diakhiri.');
}

// 8. Teleportasi Profil Pintar untuk Layar Mobile (<= 768px)
function handleProfilePosition() {
    const profile = document.querySelector('.sidebar-footer');
    const sidebar = document.querySelector('.sidebar');
    const mainContent = document.querySelector('.main-content');

    if (!profile || !sidebar || !mainContent) return;

    if (window.innerWidth <= 768) {
        if (profile.parentElement !== mainContent) {
            mainContent.insertBefore(profile, mainContent.firstChild);
        }
    } else {
        if (profile.parentElement !== sidebar) {
            sidebar.appendChild(profile);
        }
    }
}

// 9. Event Listener Universal (Form Login, Toggle Password, Auto-Login, & Responsif)
document.addEventListener("DOMContentLoaded", () => {
    handleProfilePosition();

    const toggleBtn = document.getElementById('togglePassword');
    if (toggleBtn) {
        toggleBtn.addEventListener('click', function () {
            const passInput = document.getElementById('loginPass');
            if (!passInput) return;
            if (passInput.type === 'password') {
                passInput.type = 'text';
                this.innerHTML = '<i data-feather="eye-off"></i>';
            } else {
                passInput.type = 'password';
                this.innerHTML = '<i data-feather="eye"></i>';
            }
            if (typeof feather !== 'undefined') feather.replace();
        });
    }

    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', function (e) {
            e.preventDefault();
            const userEl = document.getElementById('loginUser');
            const passEl = document.getElementById('loginPass');
            const user = userEl ? userEl.value : '';
            const pass = passEl ? passEl.value : '';

            if (user === "admin" && pass === "pkm2026") {
                localStorage.setItem("adminLoggedIn", "true");

                showStatusModal('success', 'Akses Diterima', 'Menghubungkan ke sistem AGROSKOR...');
                showToast('success', 'Berhasil Masuk!', 'Selamat datang, data lahan siap dikelola.');

                setTimeout(() => {
                    closeLogin();
                    loginForm.reset();
                    applyAdminState(true, { reason: 'login' });
                }, 1000);
            } else {
                showStatusModal('error', 'Akses Ditolak', 'Username atau password yang Anda masukkan salah.');
                showToast('error', 'Gagal Masuk!', 'Username atau password salah.');
            }
        });
    }

    const savedLogin = localStorage.getItem("adminLoggedIn") === "true";
    applyAdminState(savedLogin, { reason: 'init' });
});

window.addEventListener('load', handleProfilePosition);
window.addEventListener('resize', handleProfilePosition);
