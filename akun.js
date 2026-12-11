// Login, daftar, dan halaman Akun Saya.
const $ = (id) => document.getElementById(id);
const rupiah = (n) => Number(n || 0).toLocaleString("id-ID");
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
function tgl(iso, panjang) {
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${panjang ? HARI[dt.getUTCDay()] + ", " : ""}${d} ${BULAN[m - 1]} ${y}`;
}
const STATUS = { baru: "Menunggu konfirmasi", dikonfirmasi: "Terkonfirmasi", selesai: "Selesai", batal: "Batal" };

function tujuanSetelahLogin(user) {
  const next = new URLSearchParams(location.search).get("next");
  if (next && /^[a-z-]+\.html$/.test(next)) return next;
  return user.is_admin ? "admin.html" : "akun.html";
}

// Minta browser (Chrome, Safari, dll.) menyimpan nomor/email + password agar terisi otomatis lain kali.
async function simpanKeBrowser(id, password) {
  try {
    if (window.PasswordCredential && navigator.credentials?.store) {
      await navigator.credentials.store(new PasswordCredential({ id, password }));
    }
  } catch {}
}

function showMsg(text, ok) {
  const m = $("msg");
  if (!m) return;
  m.className = `msg ${ok ? "is-ok" : "is-error"}`;
  m.textContent = text;
}

document.querySelectorAll(".pw-toggle").forEach((b) => {
  b.addEventListener("click", () => {
    const input = b.parentElement.querySelector("input");
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    b.textContent = show ? "Tutup" : "Lihat";
  });
});

// ---------- Login ----------
const loginForm = $("loginForm");
if (loginForm) {
  window.sesiSiap.then(({ user }) => user && location.replace(tujuanSetelahLogin(user)));
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(loginForm);
    const btn = loginForm.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const r = await api("/api/auth?a=login", { wa: f.get("wa"), password: f.get("password") });
      await simpanKeBrowser(String(f.get("wa")).trim(), f.get("password"));
      location.href = tujuanSetelahLogin(r.user);
    } catch (err) {
      showMsg(err.message);
      btn.disabled = false;
    }
  });
}

// ---------- Daftar ----------
const daftarForm = $("daftarForm");
if (daftarForm) {
  window.sesiSiap.then(({ user }) => user && location.replace(tujuanSetelahLogin(user)));
  daftarForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(daftarForm);
    if (f.get("password") !== f.get("password2")) return showMsg("Password dan ulangi password belum sama.");
    const btn = daftarForm.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const r = await api("/api/auth?a=daftar", { nama: f.get("nama"), wa: f.get("wa"), password: f.get("password") });
      await simpanKeBrowser(String(f.get("wa")).trim(), f.get("password"));
      location.href = tujuanSetelahLogin(r.user);
    } catch (err) {
      showMsg(err.message);
      btn.disabled = false;
    }
  });
}

// ---------- Akun Saya ----------
function tripHtml(o, next) {
  return `<div class="trip${next ? " trip-next" : ""}">
    <div class="trip-top">
      <strong>${esc(tgl(o.tanggal, next))}, ${esc(o.jam)}</strong>
      <span class="badge ${esc(o.status)}">${esc(STATUS[o.status] || o.status)}</span>
    </div>
    <p>${esc(o.jemput)} ke ${esc(o.tujuan)}</p>
    <p>${esc(o.layanan)}, ${esc(o.paket)}, ${o.hari} hari. Pesanan #${o.id}</p>
    ${o.status === "selesai" && o.poin_didapat ? `<p class="plus">+${rupiah(o.poin_didapat)} poin</p>` : ""}
  </div>`;
}

if ($("akunApp")) {
  (async () => {
    try {
      const d = await api("/api/akun");
      $("halo").textContent = `Halo, ${d.user.nama.split(" ")[0]}`;
      $("saldo").textContent = rupiah(d.saldo);
      if (d.user.is_admin) $("adminLink").hidden = false;
      $("berikutnya").innerHTML = d.berikutnya
        ? tripHtml(d.berikutnya, true)
        : `<p class="empty">Belum ada perjalanan terjadwal. <a class="text-link" href="booking.html">Pesan sekarang</a></p>`;
      $("riwayat").innerHTML = d.riwayat.length
        ? d.riwayat.map((o) => tripHtml(o)).join("")
        : `<p class="empty">Belum ada riwayat perjalanan.</p>`;
      $("poin").innerHTML = d.poin.length
        ? d.poin
            .map(
              (p) => `<div class="trip"><div class="trip-top">
                <span>${esc(p.ket)}</span>
                <span class="${p.delta > 0 ? "plus" : "minus"}">${p.delta > 0 ? "+" : ""}${rupiah(p.delta)}</span>
              </div><p>${esc(tgl(p.created_at))}</p></div>`
            )
            .join("")
        : `<p class="empty">Poin masuk setelah perjalanan selesai dan dibayar.</p>`;
    } catch (err) {
      if (err.status === 401) location.replace("login.html");
      else $("berikutnya").innerHTML = `<p class="msg is-error">${esc(err.message)}</p>`;
    }
  })();

  $("logoutBtn").addEventListener("click", async () => {
    await api("/api/auth?a=logout", {}).catch(() => {});
    location.href = "index.html";
  });
}
