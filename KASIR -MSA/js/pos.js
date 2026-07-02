let pembayaran = 'cash';
let cetak = 'strip';
let jumlahOrang = 0;
let eventName = '';

// Auth check
if (!sessionStorage.getItem('msa_logged_in')) {
  window.location.href = 'login.html';
}

function getHargaPerOrang() {
  return cetak === '4r' ? 10000 : 5000;
}

function getJumlahBayar() {
  if (cetak === '4r') return jumlahOrang;
  if (jumlahOrang === 0) return 0;
  return jumlahOrang % 2 === 0 ? jumlahOrang : jumlahOrang + 1;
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

function selectPayment(jenis) {
  pembayaran = jenis;
  document.getElementById('cashLabel').classList.toggle('selected', jenis === 'cash');
  document.getElementById('qrisLabel').classList.toggle('selected', jenis === 'qris');
  document.querySelector('input[name="pembayaran"][value="' + jenis + '"]').checked = true;
}

function selectCetak(jenis) {
  cetak = jenis;
  document.getElementById('stripLabel').classList.toggle('selected', jenis === 'strip');
  document.getElementById('frLabel').classList.toggle('selected', jenis === '4r');
  document.querySelector('input[name="cetak"][value="' + jenis + '"]').checked = true;
  updateDisplay();
}

function increment() {
  setJumlahOrang(jumlahOrang + 1);
}

function decrement() {
  if (jumlahOrang > 0) setJumlahOrang(jumlahOrang - 1);
}

function setJumlahOrang(n) {
  jumlahOrang = Math.max(0, n);
  updateDisplay();
}

function updateDisplay() {
  const harga = getHargaPerOrang();
  const bayar = getJumlahBayar();
  const total = bayar * harga;

  document.getElementById('jumlahOrang').textContent = jumlahOrang;
  document.getElementById('displayJumlahAsli').textContent = jumlahOrang + ' Orang';
  document.getElementById('displayHarga').textContent = formatRupiah(harga);

  if (cetak === '4r') {
    document.getElementById('pembulatanRow').style.display = 'none';
    document.getElementById('displayTotal').textContent = formatRupiah(total);

    const note = document.getElementById('counterNote');
    if (jumlahOrang > 0) {
      note.textContent = jumlahOrang + ' orang x ' + formatRupiah(harga) + ' = ' + formatRupiah(total);
      note.style.color = 'var(--text-light)';
    } else {
      note.textContent = 'Masukkan jumlah orang yang berfoto';
      note.style.color = 'var(--text-light)';
    }
  } else {
    document.getElementById('pembulatanRow').style.display = '';
    const bulat = getJumlahBayar();
    document.getElementById('displayJumlahBulat').textContent = bulat + ' Orang';
    document.getElementById('displayTotal').textContent = formatRupiah(total);

    const note = document.getElementById('counterNote');
    if (jumlahOrang > 0 && jumlahOrang % 2 !== 0) {
      note.textContent = 'Jumlah ganjil akan otomatis dibulatkan ke atas menjadi ' + bulat + ' orang';
      note.style.color = 'var(--accent)';
    } else if (jumlahOrang > 0) {
      note.textContent = jumlahOrang + ' orang (genap)';
      note.style.color = 'var(--text-light)';
    } else {
      note.textContent = 'Masukkan jumlah orang yang berfoto';
      note.style.color = 'var(--text-light)';
    }
  }
}

function resetForm() {
  jumlahOrang = 0;
  pembayaran = 'cash';
  cetak = 'strip';
  document.getElementById('cashLabel').classList.add('selected');
  document.getElementById('qrisLabel').classList.remove('selected');
  document.getElementById('stripLabel').classList.add('selected');
  document.getElementById('frLabel').classList.remove('selected');
  document.querySelector('input[name="pembayaran"][value="cash"]').checked = true;
  document.querySelector('input[name="cetak"][value="strip"]').checked = true;
  updateDisplay();
}

async function simpanTransaksi() {
  const btn = document.getElementById('btnSimpan');
  if (jumlahOrang === 0) {
    showToast('Masukkan jumlah orang terlebih dahulu!', 'error');
    return;
  }

  const harga = getHargaPerOrang();
  const bayar = getJumlahBayar();
  const total = bayar * harga;
  const now = new Date();

  btn.disabled = true;
  btn.textContent = '⏳ Menyimpan...';

  try {
    const counterRef = db.collection('settings').doc('counter');
    let nomorAntrian;
    await db.runTransaction(async (transaction) => {
      const counterDoc = await transaction.get(counterRef);
      const lastNumber = counterDoc.exists ? (counterDoc.data().lastNumber || 0) : 0;
      nomorAntrian = lastNumber + 1;
      transaction.set(counterRef, { lastNumber: nomorAntrian }, { merge: true });
    });

    await db.collection('transaksi').add({
      tanggal: now.toISOString().split('T')[0],
      jam: now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }),
      waktu: firebase.firestore.Timestamp.fromDate(now),
      pembayaran: pembayaran,
      jumlahAsli: jumlahOrang,
      jumlahBulat: bayar,
      cetak: cetak === 'strip' ? 'Strip (2R)' : '4R',
      total: total,
      hargaPerOrang: harga,
      event: eventName || '',
      antrian: nomorAntrian
    });

    // Show receipt
    const antrianStr = '#' + String(nomorAntrian).padStart(3, '0');
    const tglStr = now.toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' });
    const jamStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false });
    const cetakLabel = cetak === 'strip' ? 'Strip (2R)' : '4R';
    const bayarLabel = pembayaran === 'cash' ? 'Cash' : 'QRIS';
    const orangText = jumlahOrang + ' Orang' + (bayar !== jumlahOrang ? ' (dibulatkan)' : '');

    document.getElementById('receiptAntrian').textContent = antrianStr;
    document.getElementById('rEvent').textContent = eventName || '-';
    document.getElementById('rTanggal').textContent = tglStr;
    document.getElementById('rJam').textContent = jamStr;
    document.getElementById('rPembayaran').textContent = bayarLabel;
    document.getElementById('rOrang').textContent = orangText;
    document.getElementById('rCetak').textContent = cetakLabel;
    document.getElementById('rTotal').textContent = formatRupiah(total);
    document.getElementById('receiptModal').classList.add('active');

    resetForm();
  } catch (e) {
    showToast('Gagal menyimpan: ' + e.message, 'error');
    console.error(e);
  }

  btn.disabled = false;
  btn.textContent = '💾 SIMPAN TRANSAKSI';
}

function tutupStruk() {
  document.getElementById('receiptModal').classList.remove('active');
}

function cetakStruk() {
  const antrian = document.getElementById('receiptAntrian').textContent;
  const event = document.getElementById('rEvent').textContent;
  const tgl = document.getElementById('rTanggal').textContent;
  const jam = document.getElementById('rJam').textContent;
  const bayar = document.getElementById('rPembayaran').textContent;
  const orang = document.getElementById('rOrang').textContent;
  const cetak = document.getElementById('rCetak').textContent;
  const total = document.getElementById('rTotal').textContent;

  const win = window.open('', '', 'width=320,height=500');
  win.document.write(`
    <html><head><title>Struk - ${antrian}</title>
    <style>
      @page { margin: 0; size: 80mm auto; }
      body { font-family: 'Courier New', monospace; font-size: 12px; width: 72mm; margin: 0 auto; padding: 8mm 4mm; text-align: center; }
      h1 { font-size: 16px; margin: 0 0 2px; }
      .antrian { font-size: 36px; font-weight: bold; margin: 6px 0; letter-spacing: 3px; }
      .line { border-top: 1px dashed #000; margin: 8px 0; }
      .row { display: flex; justify-content: space-between; padding: 3px 0; font-size: 11px; }
      .total { font-size: 14px; font-weight: bold; border-top: 2px solid #000; padding-top: 6px; margin-top: 4px; }
      .footer { margin-top: 12px; font-size: 10px; }
      @media print { body { margin: 0; padding: 6mm 3mm; } }
    </style></head><body>
      <h1>MSA PHOTOBOOTH</h1>
      <div style="font-size:10px;margin-bottom:4px">${event}</div>
      <div class="antrian">${antrian}</div>
      <div style="font-size:10px;margin-bottom:6px">Simpan struk ini sebagai bukti</div>
      <div class="line"></div>
      <div class="row"><span>Tanggal</span><span>${tgl}</span></div>
      <div class="row"><span>Jam</span><span>${jam}</span></div>
      <div class="row"><span>Pembayaran</span><span>${bayar}</span></div>
      <div class="row"><span>Jumlah Orang</span><span>${orang}</span></div>
      <div class="row"><span>Ukuran Cetak</span><span>${cetak}</span></div>
      <div class="line"></div>
      <div class="row total"><span>TOTAL</span><span>${total}</span></div>
      <div class="footer">Terima kasih telah berfoto!</div>
    </body></html>
  `);
  win.document.close();
  setTimeout(() => { win.print(); }, 300);
}

// Settings
async function bukaPengaturan() {
  document.getElementById('inputEventName').value = eventName;
  document.getElementById('inputPassword').value = '';
  document.getElementById('settingsModal').classList.add('active');
}

function tutupPengaturan() {
  document.getElementById('settingsModal').classList.remove('active');
}

async function simpanPengaturan() {
  const nama = document.getElementById('inputEventName').value.trim();
  const pw = document.getElementById('inputPassword').value.trim();

  const updateData = {};
  if (nama) updateData.nama = nama;
  if (pw) updateData.password = pw;

  if (!Object.keys(updateData).length) {
    tutupPengaturan();
    return;
  }

  try {
    await db.collection('settings').doc('event').set({ nama: nama || eventName }, { merge: true });
    if (pw) await db.collection('settings').doc('admin').set({ password: pw }, { merge: true });

    if (nama) {
      eventName = nama;
      document.getElementById('sidebarEvent').textContent = eventName;
      document.getElementById('pageSubtitle').textContent = eventName || 'Masukkan data transaksi photobooth';
    }

    showToast('Pengaturan disimpan!', 'success');
    tutupPengaturan();
  } catch (e) {
    showToast('Gagal menyimpan: ' + e.message, 'error');
  }
}

// Load event name
async function loadEventName() {
  try {
    const doc = await db.collection('settings').doc('event').get();
    if (doc.exists && doc.data().nama) {
      eventName = doc.data().nama;
      document.getElementById('sidebarEvent').textContent = eventName;
      document.getElementById('pageSubtitle').textContent = eventName;
      document.getElementById('pageTitle').textContent = 'Transaksi Baru - ' + eventName;
    }
  } catch (e) {
    console.error(e);
  }
}

function logout() {
  sessionStorage.removeItem('msa_logged_in');
  window.location.href = 'login.html';
}

// Init
document.addEventListener('DOMContentLoaded', () => {
  loadEventName();
  updateDisplay();
});
