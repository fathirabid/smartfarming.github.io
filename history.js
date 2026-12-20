// ==========================================================
// AGROSKOR: Modul Riwayat Sensor (Tabel Log, Filter Tren, & Ekspor CSV)
// Fungsi jam, autentikasi, modal, toast, & Firebase diinisialisasi di common.js
// ==========================================================

let historyDataArray = [];
const historyQueryRef = database ? database.ref('AgroskorPro/History').limitToLast(200) : null;

// Sinkronisasi UI Riwayat saat status Admin berubah (dipanggil otomatis oleh common.js)
window.onAdminStateChange = function(loginStatus) {
    const histBox = document.getElementById('history-content-box');
    const chartBox = document.getElementById('history-chart-box');
    const btnExport = document.getElementById('btn-export');
    const btnClear = document.getElementById('btn-clear');

    if (loginStatus) {
        if (histBox) histBox.style.display = 'block';
        if (chartBox) chartBox.style.display = 'block';
        if (btnExport) btnExport.style.display = 'flex';
        if (btnClear) btnClear.style.display = 'flex';

        loadHistoryData();
    } else {
        if (historyQueryRef) historyQueryRef.off('value');
        historyDataArray = [];

        if (histBox) histBox.style.display = 'none';
        if (chartBox) chartBox.style.display = 'none';
        if (btnExport) btnExport.style.display = 'none';
        if (btnClear) btnClear.style.display = 'none';

        const tbody = document.getElementById('history-body');
        if (tbody) tbody.innerHTML = '';

        if (typeof historyTrendChart !== 'undefined' && historyTrendChart) {
            historyTrendChart.destroy();
            historyTrendChart = null;
        }
    }
};

// ==========================================================
// FUNGSI KHUSUS HALAMAN HISTORY
// ==========================================================

function loadHistoryData() {
    const tbody = document.getElementById('history-body');
    if (!tbody || !historyQueryRef) return;
    tbody.innerHTML = '<tr><td colspan="11" style="text-align: center;">Mengambil data dari server awan...</td></tr>';

    historyQueryRef.off('value');
    historyQueryRef.on('value', (snapshot) => {
        if (!isLoggedIn) return; 
        
        tbody.innerHTML = ''; 
        historyDataArray = [];

        if (snapshot.exists()) {
            const dataList = [];
            snapshot.forEach((childSnapshot) => { 
                let item = childSnapshot.val();
                item.firebaseKey = childSnapshot.key; 
                dataList.push(item); 
            });
            
            dataList.reverse(); 
            historyDataArray = dataList;

            dataList.forEach((data) => {
                // Batas kategori sama dengan alat: 80 ke atas optimal, 50 sampai 79 belum optimal
                let badgeClass = "badge-crit";
                if (data.score >= 80) badgeClass = "badge-good";
                else if (data.score >= 50) badgeClass = "badge-warn";

                const tr = document.createElement('tr');
                let timestamp = parseInt(data.lastUpdate);
                if (timestamp > 1000000000) timestamp = timestamp * 1000; 
                
                const dateObj = new Date(timestamp);
                const timeString = dateObj.toLocaleDateString('id-ID') + " - " + dateObj.toLocaleTimeString('id-ID');

                const esc = (v) => String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
                // Field baru dari firmware v3 (data lama tidak punya, jadi ditampilkan "—")
                const kosong = '\u2014';
                const titik = data.id_titik !== undefined ? `#${esc(data.id_titik)}${data.kurang_stabil ? ' <small class="rule-why">kurang stabil</small>' : ''}` : kosong;
                const labelPh = data.label_ph ? `<small class="rule-why">${esc(data.label_ph)}</small>` : '';
                const ec = data.ec !== undefined ? esc(data.ec) : kosong;
                const tindakan = data.tindakan ? `${esc(data.tindakan)}${data.alasan ? `<small class="rule-why">${esc(data.alasan)}</small>` : ''}` : kosong;

                tr.innerHTML = `
                    <td>${timeString}</td>
                    <td>${titik}</td>
                    <td><strong>${data.score} / 100</strong></td>
                    <td>${parseFloat(data.ph).toFixed(2).replace('.', ',')}${labelPh}</td>
                    <td>${ec}</td>
                    <td>${data.nitrogen}</td>
                    <td>${data.fosfor}</td>
                    <td>${data.kalium}</td>
                    <td>${parseFloat(data.hum).toFixed(2).replace('.', ',')}%</td>
                    <td><span class="badge-status ${badgeClass}">${esc(data.status)}</span></td>
                    <td class="cell-tindakan">${tindakan}</td>
                `;
                tbody.appendChild(tr);
            });
            updateChartFilter(currentFilterRange);

        } else {
            tbody.innerHTML = '<tr><td colspan="11" style="text-align: center;">Belum ada riwayat. Biarkan alat menyala beberapa menit untuk menyimpan log pertama.</td></tr>';
            renderHistoryChart([]);
        }
    });
}

function exportHistoryCSV() {
    if(historyDataArray.length === 0) return alert("Belum ada data untuk diunduh!");
    const kutip = (v) => `"${v === undefined || v === null ? '' : String(v).replace(/"/g, '""')}"`;
    let csvContent = "data:text/csv;charset=utf-8,Waktu,Titik,Skor,pH,Label pH,EC,Nitrogen,Fosfor,Kalium,Suhu,Kelembapan,Status,Kesimpulan,Tindakan,Alasan,Kurang stabil,GPS valid,Lat,Lng\n";
    historyDataArray.forEach(data => {
        let timestamp = parseInt(data.lastUpdate);
        if (timestamp > 1000000000) timestamp = timestamp * 1000; 
        const timeStr = new Date(timestamp).toLocaleString('id-ID').replace(/,/g, '');
        csvContent += [timeStr, data.id_titik, data.score, data.ph, data.label_ph, data.ec, data.nitrogen, data.fosfor, data.kalium, data.temp, data.hum, data.status,
                       data.kesimpulan, data.tindakan, data.alasan, data.kurang_stabil, data.gps_valid, data.lat, data.lng].map(kutip).join(",") + "\n";
    });
    const link = document.createElement("a");
    link.href = encodeURI(csvContent);
    link.download = `AgroskorPro_Full_History_${new Date().toLocaleDateString().replace(/\//g, '-')}.csv`;
    document.body.appendChild(link); link.click(); document.body.removeChild(link);
}

function clearTodayLogs() { 
    if(historyDataArray.length === 0) {
        showToast('error', 'Gagal', 'Tidak ada data untuk dihapus.');
        return;
    }
    const deleteModal = document.getElementById('deleteModal');
    if (deleteModal) deleteModal.style.display = 'flex';
}

function closeDeleteModal() {
    const deleteModal = document.getElementById('deleteModal');
    if (deleteModal) deleteModal.style.display = 'none';
}

function executeClearLogs(mode) {
    const deleteModal = document.getElementById('deleteModal');
    if (deleteModal) deleteModal.style.display = 'none'; 
    
    if (mode === 'all') {
        let totalLogs = historyDataArray.length;
        if(confirm(`PERINGATAN: Anda akan menghancurkan SELURUH database riwayat (${totalLogs}+ baris). Anda tidak dapat membatalkan ini.\n\nYakin untuk me-reset total?`)) {
            database.ref('AgroskorPro/History').remove()
                .then(() => { showToast('success', 'Reset Total Berhasil', 'Seluruh data riwayat telah dihapus dari server awan.'); })
                .catch((error) => { showToast('error', 'Gagal', 'Terjadi kesalahan sistem.'); });
        }
    } else if (mode === 'today') {
        const todayStr = new Date().toLocaleDateString('id-ID');
        let keysToDelete = [];

        historyDataArray.forEach(data => {
            let timestamp = parseInt(data.lastUpdate);
            if (timestamp > 1000000000) timestamp = timestamp * 1000;
            const dateObj = new Date(timestamp);
            
            if(dateObj.toLocaleDateString('id-ID') === todayStr) {
                keysToDelete.push(data.firebaseKey);
            }
        });

        if(keysToDelete.length === 0) {
            showToast('error', 'Info', 'Tidak ada rekaman log baru pada hari ini.');
            return;
        }

        keysToDelete.forEach(key => { database.ref('AgroskorPro/History/' + key).remove(); });
        showToast('success', 'Pembersihan Harian', `${keysToDelete.length} data log hari ini telah dihapus permanen.`);
    }
}

// ==========================================
// FITUR EXPORT / UNDUH LAPORAN CSV
// ==========================================

// --- BUKA/TUTUP MODAL CSV ---
function showCsvModal() { 
    // Cek langsung ke array data aslinya, bukan ke tampilan tabel HTML-nya
    if (historyDataArray.length === 0) {
        showToast('error', 'Data Kosong', 'Tidak ada data riwayat yang bisa diunduh saat ini.');
        return; // Hentikan fungsi jika datanya 0
    }

    // Jika datanya ada, baru izinkan modal terbuka
    document.getElementById('csvModal').style.display = 'flex'; 
}

function closeCsvModal() { 
    document.getElementById('csvModal').style.display = 'none'; 
}

function confirmDownloadCSV() {
    // 1. Tutup modal terlebih dahulu
    closeCsvModal();

    // 2. Munculkan notifikasi Toast
    showToast('success', 'Mengunduh...', 'Laporan CSV sedang disiapkan dan akan segera diunduh.');

    // 3. Proses membaca tabel dan membuat file CSV
    let csv = [];
    // Mengambil tabel berdasarkan class "history-table"
    let rows = document.querySelectorAll("table.history-table tr");
    
    for (let i = 0; i < rows.length; i++) {
        let row = [], cols = rows[i].querySelectorAll("td, th");
        
        for (let j = 0; j < cols.length; j++) {
            let cellText = cols[j].innerText;
            
            // Trik khusus Excel Indonesia: Ubah titik desimal jadi koma khusus untuk angka
            // (Kita kecualikan kolom tanggal/waktu yang memiliki tanda garis miring '/')
            if (cellText.includes('.') && !cellText.includes('/')) {
                cellText = cellText.replace('.', ',');
            }

            // Tambahkan tanda kutip untuk mencegah error format
            row.push('"' + cellText + '"'); 
        }
        // KUNCI PERBAIKAN: Gunakan TITIK KOMA (;) sebagai pemisah kolom
        csv.push(row.join(";")); 
    }

    // 4. Eksekusi Download File ke Browser Pengguna
    downloadCSVFile(csv.join("\n"), 'Laporan_Sensor_Agroskor.csv');
}

// --- FUNGSI PEMBANTU DOWNLOAD BROWSER ---
function downloadCSVFile(csv, filename) {
    let csvFile;
    let downloadLink;

    // Buat file CSV dalam bentuk Blob
    csvFile = new Blob([csv], {type: "text/csv"});

    // Buat link tersembunyi
    downloadLink = document.createElement("a");
    downloadLink.download = filename;
    downloadLink.href = window.URL.createObjectURL(csvFile);
    downloadLink.style.display = "none";
    document.body.appendChild(downloadLink);
    
    // Klik otomatis secara rahasia
    downloadLink.click(); 
    
    // Hapus link setelah selesai
    document.body.removeChild(downloadLink); 
}

// ==========================================================
// MESIN GRAFIK TREN HISTORY (SMART FILTERING)
// ==========================================================
let historyTrendChart = null;
let currentFilterRange = 'today';

function updateChartFilter(range) {
    currentFilterRange = range;
    
    // Update warna tombol aktif
    const btns = document.querySelectorAll('#history-range-tabs .filter-btn');
    if (btns.length > 0) {
        btns.forEach(btn => btn.classList.remove('active'));
        if(range === 'today') btns[0].classList.add('active');
        if(range === 'week') btns[1].classList.add('active');
        if(range === 'month') btns[2].classList.add('active');
    }

    if(!historyDataArray || historyDataArray.length === 0) return;

    const now = Date.now();
    let timeLimit = 0;
    
    if (range === 'today') timeLimit = now - (24 * 60 * 60 * 1000);
    else if (range === 'week') timeLimit = now - (7 * 24 * 60 * 60 * 1000);
    else if (range === 'month') timeLimit = now - (30 * 24 * 60 * 60 * 1000);

    // Filter dan urutkan data dari yang Terlama -> Terbaru untuk grafik (Kiri ke Kanan)
    let filteredData = historyDataArray.filter(d => {
        let ts = parseInt(d.lastUpdate);
        if(ts < 2000000000) ts *= 1000;
        return ts >= timeLimit;
    }).reverse(); 

    // DOWNSAMPLING: Agar grafik tidak error karena ribuan titik data
    let sampledData = [];
    if (filteredData.length > 60) {
        let step = Math.ceil(filteredData.length / 60);
        for(let i=0; i<filteredData.length; i+=step) sampledData.push(filteredData[i]);
        // Pastikan data paling akhir ikut masuk
        if(sampledData[sampledData.length-1] !== filteredData[filteredData.length-1]) {
            sampledData.push(filteredData[filteredData.length-1]);
        }
    } else {
        sampledData = filteredData;
    }

    renderHistoryChart(sampledData);
}

function renderHistoryChart(dataArr) {
    const ctx = document.getElementById('historyTrendChart').getContext('2d');
    
    // 1. Tambahkan penampung array untuk dpH dan dHum
    const lbls = [], dScore = [], dN = [], dP = [], dK = [], dpH = [], dHum = [];

    dataArr.forEach(d => {
        let ts = parseInt(d.lastUpdate);
        if(ts < 2000000000) ts *= 1000;
        const dt = new Date(ts);
        
        // Format Label: Jam untuk "Hari Ini", Tanggal untuk "Minggu/Bulan"
        let timeLbl = currentFilterRange === 'today' ? 
            dt.toLocaleTimeString('id-ID', {hour: '2-digit', minute:'2-digit'}) : 
            dt.toLocaleDateString('id-ID', {day: 'numeric', month: 'short'});
        
        lbls.push(timeLbl);
        dScore.push(d.score);
        dN.push(d.nitrogen);
        dP.push(d.fosfor);
        dK.push(d.kalium);
        
        // 2. Masukkan angka dari Firebase ke dalam penampung
        // Harus angka (bukan string "6,50") agar Chart.js bisa menggambar garisnya
        dpH.push(Number(parseFloat(d.ph).toFixed(2)));
        dHum.push(Number(parseFloat(d.hum).toFixed(2)));
    });

    if (historyTrendChart) historyTrendChart.destroy(); // Bersihkan kanvas lama

    // Atur warna bawaan Chart.js untuk mode gelap
    // Tema grafik: tinta di atas kertas (selaras style.css)
    Chart.defaults.color = '#6f695c';
    Chart.defaults.borderColor = '#e0d8c8';
    Chart.defaults.font.family = "'IBM Plex Mono', ui-monospace, monospace";
    Chart.defaults.font.size = 11;

    const cfg = HISTORY_METRICS[currentHistoryMetric] || HISTORY_METRICS.score;
    const line = (color, extra) => Object.assign({
        borderColor: color, backgroundColor: color, borderWidth: 2, tension: 0.35,
        pointRadius: 0, pointHoverRadius: 4, pointHoverBorderWidth: 2, pointHoverBorderColor: '#fbf9f4'
    }, extra || {});
    const all = [
        Object.assign({ label: 'Skor kesuburan', data: dScore }, line('#2f5d28', { fill: true, backgroundColor: 'rgba(47, 93, 40, 0.08)' })),
        Object.assign({ label: 'Nitrogen (N)', data: dN }, line('#2a78d6')),
        Object.assign({ label: 'Fosfor (P)', data: dP }, line('#eb6834')),
        Object.assign({ label: 'Kalium (K)', data: dK }, line('#1baf7a')),
        Object.assign({ label: 'pH tanah', data: dpH }, line('#2f5d28')),
        Object.assign({ label: 'Kelembapan (%)', data: dHum }, line('#2f5d28'))
    ];
    all.forEach((ds, i) => { ds.hidden = !cfg.idx.includes(i); });

    historyTrendChart = new Chart(ctx, {
        type: 'line',
        data: { labels: lbls, datasets: all },
        options: {
            responsive: true, maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: {
                    display: cfg.idx.length > 1, position: 'top', align: 'start',
                    labels: { usePointStyle: true, pointStyle: 'rectRounded', boxWidth: 10, boxHeight: 10, padding: 16,
                              filter: (item, chartData) => !chartData.datasets[item.datasetIndex].hidden },
                    onClick: () => {}
                },
                tooltip: { backgroundColor: '#1d1c18', titleColor: '#f2eee4', bodyColor: '#f2eee4', padding: 10, cornerRadius: 8, boxPadding: 4, usePointStyle: true }
            },
            scales: {
                x: { grid: { display: false }, ticks: { maxTicksLimit: 8, maxRotation: 0 } },
                y: Object.assign({ border: { display: false }, grid: { color: '#ebe5d8' }, ticks: { padding: 8 } }, cfg.y)
            }
        }
    });
}

// Satu grafik = satu satuan: pilih besaran yang ditampilkan
const HISTORY_METRICS = {
    score: { idx: [0], title: 'Tren skor kesuburan', y: { min: 0, max: 100 } },
    npk:   { idx: [1, 2, 3], title: 'Tren Nitrogen, Fosfor, Kalium (mg/kg)', y: { beginAtZero: true } },
    ph:    { idx: [4], title: 'Tren pH tanah', y: { grace: '10%' } },
    hum:   { idx: [5], title: 'Tren kelembapan tanah (%)', y: { grace: '10%' } }
};
let currentHistoryMetric = 'score';

function setHistoryMetric(metric) {
    if (!HISTORY_METRICS[metric]) return;
    currentHistoryMetric = metric;
    document.querySelectorAll('#history-metric-tabs .filter-btn').forEach(btn => {
        const on = btn.dataset.metric === metric;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    const titleEl = document.getElementById('history-chart-title');
    if (titleEl) titleEl.textContent = HISTORY_METRICS[metric].title;
    updateChartFilter(currentFilterRange);
}
