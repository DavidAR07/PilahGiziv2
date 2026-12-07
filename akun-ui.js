(() => {
  'use strict';
  window.PGAkunUI = function ({ go, refresh, esc, demo, kodeAkun }) {
    const A = window.PGAkun, cfg = window.PGSupabaseConfig;
    let layanan = null;
    if (!demo && cfg?.publishableKey && window.supabase) {
      try { layanan = A.buatLayanan(window.supabase.createClient(cfg.url, cfg.publishableKey, { auth: { flowType: 'pkce', detectSessionInUrl: false } })); }
      catch { /* Katalog dan demo tetap tersedia. */ }
    }
    let id = null, email = '', profil = null, loginMode = 'umum', sibuk = !!layanan, gagalProfil = false;
    let pesan = '', pesanError = false, pemulihan = false, nomor = 0, aktif = false, tundaProfil = null, autentikasi = false;
    const KUNCI_PEMULIHAN = 'pilahgizi_pemulihan_akun';
    const pemilikPemulihan = () => {
      try { return sessionStorage.getItem(KUNCI_PEMULIHAN); } catch { return null; }
    };
    function setPemulihan(pemilik) {
      pemulihan = !!pemilik;
      try {
        if (pemilik) sessionStorage.setItem(KUNCI_PEMULIHAN, pemilik);
        else sessionStorage.removeItem(KUNCI_PEMULIHAN);
      } catch { /* Tetap tersedia hingga laman dimuat ulang. */ }
    }
    const dialog = document.getElementById('profil-dialog'), urlKembali = () => location.origin + location.pathname;
    const aksesPeneliti = () => !pemulihan && A.peneliti(profil, id);
    const kontrol = (id, label, type = 'text', attrs = '', prefix = '') =>
      `<label for="${prefix + id}">${label}<input class="input" id="${prefix + id}" name="${id}" type="${type}" ${attrs}></label>`;
    const pesanMarkup = () => `<p class="akun-pesan" data-akun-pesan role="status"${pesan ? '' : ' hidden'}${pesanError ? ' data-error' : ''}>${esc(pesan)}</p>`;
    const link = (tujuan, teks) => `<a class="akun-link" href="#${tujuan}" data-go="${tujuan}">${teks}</a>`;
    const tombol = teks => `<button class="btn primary" type="submit">${teks}</button>`;
    const header = (judul, isi) => `<header class="akun-intro"><h1>${judul}</h1><p>${isi}</p></header>`;
    const layout = (judul, isi, konten) => `<div class="akun-layout">${header(judul, isi)}${konten}</div>`;
    const kosong = () => '<p class="akun-pesan" role="status">Layanan akun belum dikonfigurasi. Kamu tetap bisa memakai Scan, Katalog, dan Mode Demo.</p>';
    const panelDemo = () => `<section class="akun-demo"><h2>Mode Demo</h2><p>Coba Harian dengan catatan contoh. Data demo tidak mengubah catatanmu dan hilang saat halaman dimuat ulang.</p><button class="btn ghost" data-akun="demo">${demo ? 'Reset data contoh' : 'Coba tanpa akun'}</button></section>`;
    const isiSandi = (baru, konfirmasi = false) =>
      kontrol('password', 'Kata sandi', 'password', `required autocomplete="${baru ? 'new-password' : 'current-password'}"${baru ? ' minlength="8"' : ''}`) +
      (konfirmasi ? kontrol('confirm', 'Ulangi kata sandi', 'password', 'required minlength="8" autocomplete="new-password"') : '');
    const isiEmail = () => kontrol('email', 'Email', 'email', 'required autocomplete="email" autocapitalize="none"');

    function login() {
      const opsi = [
        ['umum', 'Umum', 'Masuk ke profil pribadi.'],
        ['peneliti', 'Peneliti', 'Kelola foto referensi setelah akses diberikan.']
      ];
      const peran = `<div class="akun-pilihan" role="group" aria-label="Jenis akses">${opsi.map(([key, label, sub]) =>
        `<button type="button" data-akun="mode" data-mode="${key}" aria-pressed="${loginMode === key}"><strong>${label}</strong><small>${sub}</small></button>`).join('')}</div>`;
      const form = `<form class="akun-form" data-akun-form="masuk">${isiEmail()}${isiSandi(false)}${tombol('Masuk')}</form>
        <div class="akun-links">${link('lupa-sandi', 'Lupa kata sandi?')}${link('daftar', 'Buat akun')}</div>`;
      const akun = id && !pemulihan ? `<p>Masuk sebagai <strong>${esc(email)}</strong>.</p><div class="akun-links">${link('profil', 'Buka Profil')}${aksesPeneliti() ? link('research', 'Buka Mode Peneliti') : ''}</div>` : peran + (layanan ? form : kosong());
      return layout('Masuk ke PilahGizi', 'Buat profil jika kamu ingin menyimpan informasi pribadi. Scan dan Katalog tetap bisa dipakai tanpa akun.',
        `<div class="akun-panel">${demo ? '<p class="akun-pesan">Kamu sedang memakai data contoh.</p>' : akun}${pesanMarkup()}${panelDemo()}${demo ? '<button class="btn ghost" data-akun="selesai-demo">Keluar dari Mode Demo</button>' : link('scan', 'Lanjut sebagai tamu')}</div>`);
    }
    function daftar() {
      return layout('Buat akun', 'Mulai dengan nama panggilan dan email. Informasi profil lainnya boleh diisi nanti.',
        `<div class="akun-panel">${id && !pemulihan ? link('profil', 'Buka Profil') : layanan ? `<form class="akun-form" data-akun-form="daftar">
          ${kontrol('nickname', 'Nama panggilan', 'text', 'required maxlength="60" autocomplete="nickname"')}${isiEmail()}${isiSandi(true, true)}
          <label class="akun-consent"><input name="consent" type="checkbox" required><span>Saya setuju akun dan data profil yang saya pilih untuk isi (termasuk tinggi, berat, dan bahan alergen) disimpan di Supabase. Data profil bersifat opsional dan bisa dihapus dari Profil.</span></label>
          ${tombol('Daftar akun')}</form>` : kosong()}${pesanMarkup()}${link('masuk', 'Sudah punya akun? Masuk')}</div>`);
    }
    function lupa() {
      return layout('Atur ulang kata sandi', 'Masukkan email akunmu. Buka tautan di email untuk membuat kata sandi baru.',
        `<div class="akun-panel">${layanan ? `<form class="akun-form" data-akun-form="lupa">${isiEmail()}${tombol('Kirim tautan')}</form>` : kosong()}${pesanMarkup()}${link('masuk', 'Kembali ke Masuk')}</div>`);
    }
    function sandi() {
      return layout('Buat kata sandi baru', 'Gunakan minimal 8 karakter.',
        `<div class="akun-panel">${pemulihan ? `<form class="akun-form" data-akun-form="sandi">${isiSandi(true, true)}${tombol('Simpan kata sandi')}</form>` : link('lupa-sandi', 'Minta tautan atur ulang')}${pesanMarkup()}</div>`);
    }
    function profilForm(p, awal = false) {
      const prefix = awal ? 'dialog-' : '';
      const pilih = (key, label, opsi) => `<label for="${prefix + key}">${label}<select class="input" id="${prefix + key}" name="${key}"><option value="">Belum diisi</option>${opsi.map(([v, t]) => `<option value="${v}"${p[key] === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
      const attr = key => `value="${esc(p[key] ?? '')}"`;
      return `<form class="akun-form" data-akun-form="profil">
        ${kontrol('nickname', 'Nama panggilan', 'text', `required maxlength="60" autocomplete="nickname" ${attr('nickname')}`, prefix)}
        <div class="akun-fields">${kontrol('height_cm', 'Tinggi (cm)', 'text', `inputmode="decimal" ${attr('height_cm')}`, prefix)}${kontrol('weight_kg', 'Berat terkini (kg)', 'text', `inputmode="decimal" ${attr('weight_kg')}`, prefix)}
        ${pilih('activity', 'Aktivitas', A.AKTIVITAS)}${pilih('akg_group', 'Kelompok AKG (dewasa)', A.AKG)}</div>
        <label for="${prefix}avoided_ingredients">Alergen atau bahan yang dihindari<textarea class="input" id="${prefix}avoided_ingredients" name="avoided_ingredients" maxlength="500" rows="2" placeholder="Contoh: susu, kacang tanah">${esc(p.avoided_ingredients?.join(', '))}</textarea></label>
        <p class="hint">Pisahkan bahan dengan koma. Ini catatan pribadi, bukan pemeriksaan alergi. Data opsional disimpan di Supabase; kosongkan kolom lalu simpan untuk menghapusnya.</p>
        <p class="akun-pesan" data-akun-pesan role="status" hidden></p>
        <div class="akun-form-actions">${tombol('Simpan profil')}${awal ? '<button class="btn ghost" type="button" data-akun="nanti">Isi nanti</button>' : ''}</div>
      </form>`;
    }
    function profilView() {
      if (!id || pemulihan) return layout('Profil', 'Masuk untuk mengelola data akunmu.', `<div class="akun-panel">${link('masuk', 'Masuk atau buat akun')}</div>`);
      const isi = profil ? profilForm(profil) : sibuk ? '<p role="status">Memuat profil…</p>' : '<p>Profil belum bisa dimuat.</p><button class="btn ghost" data-akun="muat-profil">Coba lagi</button>';
      return layout('Profil', 'Tinggi, berat, aktivitas, dan bahan yang dihindari boleh diisi kapan saja.',
        `<div class="akun-panel"><div class="akun-profil-meta"><b>${esc(email)}</b><span>${aksesPeneliti() ? 'Peneliti' : 'Umum'}</span></div>${isi}
        <div class="akun-links">${profil ? '<button class="btn ghost" data-akun="buka-profil">Buka pengisian profil</button>' : ''}${aksesPeneliti() ? link('research', 'Buka Mode Peneliti') : ''}<button class="btn ghost" data-akun="keluar">Keluar dari akun</button></div>${!profil ? pesanMarkup() : ''}</div>`);
    }
    function batasPeneliti() {
      return layout('Mode Peneliti', 'Pendaftaran foto referensi tersedia untuk akun dengan akses Peneliti.',
        `<div class="akun-panel">${sibuk ? '<p role="status">Memeriksa akses…</p>' : id ? `<p>${gagalProfil ? 'Profil belum dapat diperiksa.' : 'Akun ini tidak memiliki akses Peneliti.'} Hubungi pengelola bila akses dibutuhkan.</p>${link('profil', 'Buka Profil')}` : `<button class="btn primary" data-akun="login-peneliti">Masuk sebagai Peneliti</button>`}${link('scan', 'Kembali ke Scan')}</div>`);
    }
    function aturPesan(teks, galat = false, akar = document.getElementById('page')) {
      pesan = teks; pesanError = galat;
      const el = akar?.querySelector('[data-akun-pesan]');
      if (el) { el.textContent = teks; el.hidden = !teks; el.toggleAttribute('data-error', galat); }
    }
    function bukaDialog(manual = false) {
      if (pemulihan || !profil || (!manual && (tundaProfil === id || !A.perluProfil(profil, id))) || !dialog?.showModal || dialog.open) return;
      dialog.innerHTML = `<div class="akun-dialog-head"><h2 id="profil-dialog-title">Siapkan profilmu</h2><p>Semua data di bawah nama panggilan opsional. Kamu dapat melewati langkah ini atau mengubah data kapan saja di Profil.</p></div>${profilForm(profil, true)}`;
      dialog.showModal();
    }
    async function pakaiSesi(session, paksa = false, tampilkanDialog = true) {
      const baru = session?.user?.id || null;
      if (!paksa && baru === id && (profil || !baru || sibuk)) { if (!baru && sibuk) { sibuk = false; refresh(); } return; }
      const giliran = ++nomor;
      if (baru !== id) tundaProfil = null;
      dialog?.open && dialog.close();
      id = baru; email = session?.user?.email || ''; profil = null; sibuk = !!baru; gagalProfil = false;
      refresh();
      if (!baru || pemulihan) { sibuk = false; refresh(); return; }
      try {
        const r = await layanan.profil(baru);
        if (giliran !== nomor) return;
        profil = !r.error && r.data?.id === baru ? r.data : null;
      } catch { if (giliran !== nomor) return; }
      gagalProfil = !profil; sibuk = false; refresh();
      if (tampilkanDialog) bukaDialog();
    }
    async function masukSelesai(session) {
      if (session?.user?.id) setPemulihan(null);
      await pakaiSesi(session, true, false);
      if (!id) return;
      if (loginMode === 'peneliti') go('research');
      else go('profil');
      bukaDialog();
    }
    async function kirim(e) {
      const form = e.target.closest('[data-akun-form]');
      if (!form) return;
      e.preventDefault();
      if (!layanan || form.dataset.sibuk) return;
      const kind = form.dataset.akunForm, data = Object.fromEntries(new FormData(form));
      const akar = form.closest('dialog') || (kind === 'profil' ? form : document.getElementById('page'));
      const validasi = kind === 'daftar' ? A.validasiDaftar(data) : kind === 'sandi' ? A.validasiSandi(data) :
        (kind === 'masuk' || kind === 'lupa') && !A.validasiEmail(data.email) ? 'Masukkan alamat email yang valid.' : '';
      if (validasi) return aturPesan(validasi, true, akar);
      const tombolForm = form.querySelector('button[type="submit"]');
      if (autentikasi && ['masuk', 'daftar'].includes(kind)) return;
      if (['masuk', 'daftar'].includes(kind)) autentikasi = true;
      form.dataset.sibuk = '1'; tombolForm.disabled = true;
      aturPesan('Sedang diproses…', false, akar);
      try {
        if (kind === 'profil') {
          const v = A.validasiProfil(data);
          if (v.error) return aturPesan(v.error, true, akar);
          return await simpanProfil(v.data, akar);
        }
        const r = kind === 'masuk' ? await layanan.masuk(data.email, data.password) : kind === 'daftar' ? await layanan.daftar(data, urlKembali()) :
          kind === 'lupa' ? await layanan.reset(data.email, urlKembali()) : pemulihan ? await layanan.sandiBaru(data.password) : { error: {} };
        if (r.error) return aturPesan(A.pesanGalat(r.error), true, akar);
        if (kind === 'masuk' || (kind === 'daftar' && r.data?.session)) {
          aturPesan('');
          if (kind === 'daftar') loginMode = 'umum';
          return await masukSelesai(r.data?.session);
        }
        if (kind === 'daftar') { form.reset(); return aturPesan('Periksa email untuk tautan konfirmasi. Jika sudah punya akun, coba masuk.', false, akar); }
        if (kind === 'lupa') { form.reset(); return aturPesan('Jika email itu terdaftar, tautan akan dikirim. Periksa juga folder spam.', false, akar); }
        const keluar = await layanan.keluar();
        if (keluar.error) return aturPesan('Kata sandi diperbarui, tetapi sesi belum bisa ditutup. Coba lagi.', true, akar);
        setPemulihan(null); await pakaiSesi(null);
        go('masuk'); aturPesan('Kata sandi diperbarui. Masuk dengan kata sandi baru.');
      } catch { aturPesan(A.pesanGalat(), true, akar); }
      finally {
        if (['masuk', 'daftar'].includes(kind)) autentikasi = false;
        delete form.dataset.sibuk; tombolForm.disabled = false;
      }
    }
    async function simpanProfil(data, akar) {
      const pemilik = id;
      if (!pemilik || !profil || pemulihan) return;
      const r = await layanan.simpan(pemilik, data);
      if (pemilik !== id) return;
      if (r.error || r.data?.id !== pemilik) return aturPesan('Profil belum tersimpan. Coba lagi.', true, akar);
      profil = r.data;
      dialog?.open && dialog.close();
      refresh();
      if (Object.hasOwn(data, 'nickname')) aturPesan('Profil tersimpan.', false);
    }
    let melewati = false;
    async function isiNanti() {
      if (melewati) return;
      melewati = true; tundaProfil = id;
      dialog.close();
      try { await simpanProfil({ onboarding_done: true }, document.getElementById('page')); }
      catch { /* Tetap boleh melanjutkan; profil dapat diisi dari Profil. */ }
      finally { melewati = false; }
    }
    function klik(e) {
      const el = e.target.closest('[data-akun]');
      if (!el) return;
      const act = el.dataset.akun;
      if (act === 'mode') {
        loginMode = el.dataset.mode;
        for (const opsi of el.parentElement.querySelectorAll('[data-mode]')) opsi.setAttribute('aria-pressed', String(opsi === el));
      } else if (act === 'login-peneliti') { loginMode = 'peneliti'; go('masuk'); }
      else if (act === 'demo') {
        if (demo) { go('daily', { replace: true }); location.reload(); }
        else location.assign(`${location.pathname}?demo=1#daily`);
      }
      else if (act === 'selesai-demo') location.replace(`${location.pathname}#masuk`);
      else if (act === 'nanti') isiNanti();
      else if (act === 'buka-profil') bukaDialog(true);
      else if (act === 'muat-profil') pakaiSesi({ user: { id, email } }, true);
      else if (act === 'keluar' && !el.disabled) {
        el.disabled = true;
        Promise.resolve().then(() => layanan.keluar()).then(async r => {
          if (r.error) return aturPesan(A.pesanGalat(r.error), true);
          await pakaiSesi(null); go('masuk'); aturPesan('Kamu sudah keluar dari akun.');
        }).catch(() => aturPesan(A.pesanGalat(), true)).finally(() => { el.disabled = false; });
      }
    }
    if (dialog && A) {
      dialog.addEventListener('submit', kirim);
      dialog.addEventListener('cancel', e => { e.preventDefault(); isiNanti(); });
    }
    document.addEventListener('click', klik);
    document.getElementById('page').addEventListener('submit', kirim);
    layanan?.pantau((event, session) => {
      if (event === 'SIGNED_OUT') setPemulihan(null);
      setTimeout(() => {
        if (!aktif || event === 'INITIAL_SESSION') return;
        if (event === 'SIGNED_OUT') pakaiSesi(null);
        else if (event === 'SIGNED_IN' && !autentikasi && session?.user?.id !== id) pakaiSesi(session);
      }, 0);
    });
    const siap = async () => {
      if (!layanan) return false;
      try {
        const r = kodeAkun ? await layanan.tukarKode(kodeAkun) : await layanan.sesi();
        if (r.error) throw r.error;
        const session = r.data?.session;
        const pemilik = session?.user?.id;
        if (pemilik && (r.data?.redirectType === 'PASSWORD_RECOVERY' || (!kodeAkun && pemilikPemulihan() === pemilik))) {
          id = pemilik; setPemulihan(pemilik); email = session.user.email || ''; sibuk = false; refresh();
        } else {
          setPemulihan(null);
          await pakaiSesi(session);
        }
        return !!session;
      } catch { pemulihan = false; sibuk = false; refresh(); return false; }
      finally { kodeAkun = null; aktif = true; }
    };
    return { login, daftar, lupa, sandi, profilView, batasPeneliti, aksesPeneliti, siap,
      masuk: () => !!id && !pemulihan, pemulihan: () => pemulihan, hapusPesan: () => { pesan = ''; pesanError = false; },
      tautanGagal: () => aturPesan('Tautan tidak dapat digunakan. Buka di browser yang sama dengan tempat kamu meminta tautan, atau minta tautan baru.', true) };
  };
})();
