const DEFAULT_PASSWORD = 'admin123';

function showToast(message, type) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = 'toast ' + (type || '') + ' show';
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => toast.classList.remove('show'), 2500);
}

async function login() {
  const input = document.getElementById('passwordInput');
  const error = document.getElementById('loginError');
  const btn = document.querySelector('.btn-primary');
  const pw = input.value.trim();

  if (!pw) {
    error.textContent = 'Masukkan password!';
    error.style.display = 'block';
    return;
  }

  btn.disabled = true;
  btn.textContent = '⏳ Memeriksa...';
  error.style.display = 'none';

  try {
    let valid = false;
    const doc = await db.collection('settings').doc('admin').get();
    if (doc.exists) {
      valid = doc.data().password === pw;
    } else {
      valid = pw === DEFAULT_PASSWORD;
    }

    if (valid) {
      sessionStorage.setItem('msa_logged_in', 'true');
      window.location.href = 'pos.html';
    } else {
      error.textContent = 'Password salah!';
      error.style.display = 'block';
      input.value = '';
      input.focus();
    }
  } catch (e) {
    console.error(e);
    if (pw === DEFAULT_PASSWORD) {
      sessionStorage.setItem('msa_logged_in', 'true');
      window.location.href = 'pos.html';
    } else {
      error.textContent = 'Gagal terhubung ke database. Coba nanti.';
      error.style.display = 'block';
    }
  }

  btn.disabled = false;
  btn.textContent = '🔑 Masuk';
}
