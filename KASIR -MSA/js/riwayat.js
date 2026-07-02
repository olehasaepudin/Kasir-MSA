let allTransactions = [];
let deleteTargetId = null;

// Auth check
if (!sessionStorage.getItem('msa_logged_in')) {
  window.location.href = 'login.html';
}

function formatRupiah(num) {
  return 'Rp' + new Intl.NumberFormat('id-ID').format(num);
}

function showToast(message, type) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = 'toast ' + (type || '') + ' show';
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => toast.classList.remove('show'), 2500);
}

function resetFilter() {
  document.getElementById('dateFrom').value = '';
  document.getElementById('dateTo').value = '';
  loadRiwayat();
}

function closeDialog() {
  document.getElementById('deleteDialog').classList.remove('active');
  deleteTargetId = null;
}

function logout() {
  sessionStorage.removeItem('msa_logged_in');
  window.location.href = 'login.html';
}

// Load all riwayat
async function loadRiwayat() {
  const container = document.getElementById('trxContainer');
  container.innerHTML = '<div class="loading"><div class="spinner"></div>Memuat riwayat...</div>';

  try {
    let query = db.collection('transaksi').orderBy('waktu', 'desc');

    const dateFrom = document.getElementById('dateFrom').value;
    const dateTo = document.getElementById('dateTo').value;

    if (dateFrom) {
      const from = new Date(dateFrom + 'T00:00:00');
      query = query.where('waktu', '>=', from);
    }
    if (dateTo) {
      const to = new Date(dateTo + 'T23:59:59');
      query = query.where('waktu', '<=', to);
    }

    const snapshot = await query.get();

    allTransactions = [];
    snapshot.forEach(doc => {
      allTransactions.push({ id: doc.id, ...doc.data() });
    });

    updateStats();
    renderTable();
  } catch (e) {
    container.innerHTML = '<div class="empty-state">Gagal memuat data. Pastikan Firebase sudah dikonfigurasi.</div>';
    console.error(e);
  }
}

// Update statistics
function updateStats() {
  let totalCash = 0;
  let totalQris = 0;

  allTransactions.forEach(t => {
    if (t.pembayaran === 'cash') totalCash += t.total || 0;
    else totalQris += t.total || 0;
  });

  const totalAll = totalCash + totalQris;

  document.getElementById('statCash').textContent = formatRupiah(totalCash);
  document.getElementById('statQris').textContent = formatRupiah(totalQris);
  document.getElementById('statTotal').textContent = formatRupiah(totalAll);
  document.getElementById('statCount').textContent = allTransactions.length + ' Transaksi';
}

// Render table (like PDF)
function renderTable() {
  const container = document.getElementById('trxContainer');

  if (!allTransactions.length) {
    container.innerHTML = '<div class="empty-state">Belum ada transaksi</div>';
    return;
  }

  const table = document.createElement('table');
  table.className = 'history-table';

  // Header
  const thead = document.createElement('thead');
  thead.innerHTML = `
    <tr>
      <th style="width:50px">No</th>
      <th style="width:80px">Antrian</th>
      <th style="width:80px">Tanggal</th>
      <th style="width:60px">Jam</th>
      <th style="width:90px">Pembayaran</th>
      <th style="width:90px">Jumlah Orang</th>
      <th style="width:90px">Dibulatkan</th>
      <th style="width:80px">Cetak</th>
      <th style="width:100px">Event</th>
      <th style="width:100px">Total</th>
      <th style="width:60px">Aksi</th>
    </tr>
  `;
  table.appendChild(thead);

  // Body
  const tbody = document.createElement('tbody');
  allTransactions.forEach((t, i) => {
    const waktu = t.waktu ? t.waktu.toDate() : new Date();
    const jamStr = t.jam || waktu.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false });
    const tglStr = t.tanggal || waktu.toLocaleDateString('id-ID', { year: 'numeric', month: 'short', day: 'numeric' });

    const isCash = t.pembayaran === 'cash';
    const methodLabel = isCash ? 'Cash' : 'QRIS';

    const orangText = t.jumlahAsli !== t.jumlahBulat && t.jumlahBulat
      ? t.jumlahAsli + ' → ' + t.jumlahBulat
      : (t.jumlahAsli || 0);

    const antrian = t.antrian ? '#' + String(t.antrian).padStart(3, '0') : '-';
    const row = document.createElement('tr');
    row.innerHTML = `
      <td style="text-align:center">${i + 1}</td>
      <td style="text-align:center;font-weight:600;color:var(--primary)">${antrian}</td>
      <td>${tglStr}</td>
      <td>${jamStr}</td>
      <td><span class="badge ${isCash ? 'badge-cash' : 'badge-qris'}">${methodLabel}</span></td>
      <td>${t.jumlahAsli || 0} Orang</td>
      <td>${t.jumlahBulat || t.jumlahAsli || 0} Orang</td>
      <td>${t.cetak || '-'}</td>
      <td>${t.event || '-'}</td>
      <td style="text-align:right;font-weight:700;color:var(--accent)">${formatRupiah(t.total)}</td>
      <td style="text-align:center">
        <button class="btn-icon danger" onclick="hapusTransaksi('${t.id}')" title="Hapus">🗑️</button>
      </td>
    `;
    tbody.appendChild(row);
  });
  table.appendChild(tbody);

  container.innerHTML = '';
  container.appendChild(table);
}

// Delete transaction
function hapusTransaksi(id) {
  deleteTargetId = id;
  document.getElementById('deleteDialog').classList.add('active');
}

async function confirmDelete() {
  if (!deleteTargetId) return;

  const btn = document.getElementById('confirmDeleteBtn');
  btn.disabled = true;
  btn.textContent = '⏳...';

  try {
    await db.collection('transaksi').doc(deleteTargetId).delete();
    showToast('Transaksi berhasil dihapus', 'success');
    closeDialog();
    loadRiwayat();
  } catch (e) {
    showToast('Gagal menghapus: ' + e.message, 'error');
    console.error(e);
  }

  btn.disabled = false;
  btn.textContent = 'Hapus';
}

// Delete all transactions
function bukaHapusSemua() {
  if (!allTransactions.length) {
    showToast('Tidak ada transaksi untuk dihapus', 'error');
    return;
  }
  document.getElementById('deleteAllDialog').classList.add('active');
}

function tutupHapusSemua() {
  document.getElementById('deleteAllDialog').classList.remove('active');
}

async function confirmDeleteAll() {
  const btn = document.getElementById('confirmDeleteAllBtn');
  btn.disabled = true;
  btn.textContent = '⏳ Menghapus...';

  try {
    const snapshot = await db.collection('transaksi').get();
    const batch = db.batch();
    let count = 0;
    snapshot.forEach(doc => {
      batch.delete(doc.ref);
      count++;
    });
    await batch.commit();
    showToast(count + ' transaksi berhasil dihapus', 'success');
    tutupHapusSemua();
    loadRiwayat();
  } catch (e) {
    showToast('Gagal menghapus: ' + e.message, 'error');
    console.error(e);
  }

  btn.disabled = false;
  btn.textContent = 'Hapus Semua';
}

// Export Excel
function exportExcel() {
  if (!allTransactions.length) {
    showToast('Tidak ada data untuk diexport', 'error');
    return;
  }

  const rows = [
    ['No', 'No. Antrian', 'Tanggal', 'Jam', 'Pembayaran', 'Jumlah Orang Asli', 'Jumlah Orang Dibulatkan', 'Ukuran Cetak', 'Event', 'Total']
  ];

  allTransactions.forEach((t, i) => {
    const waktu = t.waktu ? t.waktu.toDate() : new Date();
    const tgl = t.tanggal || waktu.toLocaleDateString('id-ID');
    const jam = t.jam || waktu.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false });
    rows.push([
      i + 1, t.antrian || '', tgl, jam,
      t.pembayaran === 'cash' ? 'Cash' : 'QRIS',
      t.jumlahAsli || 0, t.jumlahBulat || 0,
      t.cetak || '', t.event || '', t.total || 0
    ]);
  });

  let csv = rows.map(r => r.join(',')).join('\n');
  const BOM = '\uFEFF';
  csv = BOM + csv;

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  const now = new Date();
  link.download = 'MSA_PHOTOBOOTH_Export_' + now.toISOString().split('T')[0] + '.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);

  showToast('Export berhasil!', 'success');
}

// Export PDF
function exportPDF() {
  if (!allTransactions.length) {
    showToast('Tidak ada data untuk diexport', 'error');
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  doc.setFillColor(22, 58, 107);
  doc.rect(0, 0, 297, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont(undefined, 'bold');
  doc.text('MSA PHOTOBOOTH - Laporan Transaksi', 14, 18);
  doc.setFontSize(9);
  doc.setFont(undefined, 'normal');
  const dateStr = new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  doc.text('Dicetak: ' + dateStr, 283, 18, { align: 'right' });

  let totalCash = 0, totalQris = 0;
  allTransactions.forEach(t => {
    if (t.pembayaran === 'cash') totalCash += t.total || 0;
    else totalQris += t.total || 0;
  });
  const totalAll = totalCash + totalQris;

  doc.setDrawColor(22, 58, 107);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 34, 269, 22, 2, 2, 'FD');
  doc.setTextColor(22, 58, 107);
  doc.setFontSize(9);
  doc.setFont(undefined, 'bold');
  doc.text('Total Cash', 40, 44, { align: 'center' });
  doc.text('Total QRIS', 108, 44, { align: 'center' });
  doc.text('Total Keseluruhan', 176, 44, { align: 'center' });
  doc.text('Transaksi', 244, 44, { align: 'center' });

  doc.setFontSize(11);
  doc.setTextColor(21, 128, 61);
  doc.text(formatRupiah(totalCash), 40, 53, { align: 'center' });
  doc.setTextColor(29, 78, 216);
  doc.text(formatRupiah(totalQris), 108, 53, { align: 'center' });
  doc.setTextColor(245, 158, 11);
  doc.text(formatRupiah(totalAll), 176, 53, { align: 'center' });
  doc.setTextColor(22, 58, 107);
  doc.text(allTransactions.length + ' Transaksi', 244, 53, { align: 'center' });

  const headers = [['No', 'Antrian', 'Tanggal', 'Jam', 'Pembayaran', 'Jumlah Orang', 'Dibulatkan', 'Cetak', 'Event', 'Total']];
  const data = allTransactions.map((t, i) => {
    const waktu = t.waktu ? t.waktu.toDate() : new Date();
    const tgl = t.tanggal || waktu.toLocaleDateString('id-ID');
    const jam = t.jam || waktu.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false });
    return [
      i + 1, t.antrian ? '#' + String(t.antrian).padStart(3, '0') : '-', tgl, jam,
      t.pembayaran === 'cash' ? 'Cash' : 'QRIS',
      t.jumlahAsli || 0, t.jumlahBulat || 0,
      t.cetak || '-', t.event || '-',
      'Rp ' + new Intl.NumberFormat('id-ID').format(t.total || 0)
    ];
  });

  doc.autoTable({
    head: headers, body: data, startY: 62,
    margin: { left: 14, right: 14 },
    headStyles: { fillColor: [22, 58, 107], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8, halign: 'center', cellPadding: 3 },
    bodyStyles: { fontSize: 7.5, cellPadding: 2.5 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: { 0: { cellWidth: 10, halign: 'center' }, 8: { halign: 'right', fontStyle: 'bold' } },
    styles: { lineColor: [226, 232, 240], lineWidth: 0.5 }
  });

  const pageCount = doc.internal.getNumberOfPages();
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.text('MSA PHOTOBOOTH | Halaman ' + i + ' dari ' + pageCount, 14, 205, { align: 'left' });
  }

  doc.save('MSA_PHOTOBOOTH_Laporan_' + new Date().toISOString().split('T')[0] + '.pdf');
  showToast('PDF berhasil diexport!', 'success');
}

// Settings
function bukaPengaturan() {
  document.getElementById('inputEventName').value = '';
  document.getElementById('inputPassword').value = '';
  document.getElementById('settingsModal').classList.add('active');
}

function tutupPengaturan() {
  document.getElementById('settingsModal').classList.remove('active');
}

async function simpanPengaturan() {
  const nama = document.getElementById('inputEventName').value.trim();
  const pw = document.getElementById('inputPassword').value.trim();

  if (!nama && !pw) {
    tutupPengaturan();
    return;
  }

  try {
    if (nama) await db.collection('settings').doc('event').set({ nama }, { merge: true });
    if (pw) await db.collection('settings').doc('admin').set({ password: pw }, { merge: true });
    showToast('Pengaturan disimpan!', 'success');
    tutupPengaturan();
  } catch (e) {
    showToast('Gagal menyimpan: ' + e.message, 'error');
  }
}

// Init
document.addEventListener('DOMContentLoaded', loadRiwayat);
