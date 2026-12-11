const WHATSAPP_NUMBER = "6282170276076";

const navToggle = document.getElementById("navToggle");
const mainNav = document.getElementById("mainNav");
const siteHeader = document.getElementById("siteHeader");

navToggle?.addEventListener("click", () => {
  const isOpen = mainNav.classList.toggle("is-open");
  navToggle.setAttribute("aria-expanded", String(isOpen));
});

mainNav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    mainNav.classList.remove("is-open");
    navToggle?.setAttribute("aria-expanded", "false");
  });
});

if (siteHeader && !siteHeader.classList.contains("is-solid")) {
  const onScroll = () => siteHeader.classList.toggle("is-solid", window.scrollY > 80);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
}

// ---------- Akun ----------
async function api(path, data) {
  let res;
  try {
    res = await fetch(path, {
    method: data ? "POST" : "GET",
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    credentials: "same-origin",
    });
  } catch {
    throw Object.assign(new Error("Koneksi internet bermasalah. Coba lagi."), { status: 0 });
  }
  let json = {};
  try {
    json = await res.json();
  } catch {}
  if (!res.ok) throw Object.assign(new Error(json.error || "Terjadi kesalahan. Coba lagi."), { status: res.status });
  return json;
}
window.api = api;

window.sesiSiap = api("/api/auth?a=me")
  .then((r) => r)
  .catch(() => ({ user: null }));

window.sesiSiap.then(({ user }) => {
  const link = document.getElementById("authLink");
  if (link && user) {
    link.textContent = "Akun Saya";
    link.href = user.is_admin ? "admin.html" : "akun.html";
  }
});

// ---------- Booking ----------
const bookingForm = document.querySelector("#bookingForm");

if (bookingForm) {
  let user = null;
  window.sesiSiap.then((r) => {
    user = r.user;
    if (!user) return;
    document.getElementById("loginNote")?.setAttribute("hidden", "");
    const nama = bookingForm.querySelector('[name="nama"]');
    if (nama && !nama.value) nama.value = user.nama;
    if (r.saldo > 0) {
      document.getElementById("poinRow")?.removeAttribute("hidden");
      document.getElementById("poinSaldo").textContent = r.saldo.toLocaleString("id-ID");
    }
  });

  const tglInput = bookingForm.querySelector('[name="tanggal"]');
  if (tglInput) tglInput.min = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

  bookingForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(bookingForm);
    const msg = document.getElementById("bookMsg");
    const button = bookingForm.querySelector('button[type="submit"]');
    const pakaiPoin = data.get("pakai_poin") === "on";

    const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
    const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    const tanggalRapi = (iso) => {
      const [y, m, d] = String(iso).split("-").map(Number);
      if (!y || !m || !d) return iso;
      return `${HARI[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${d} ${BULAN[m - 1]} ${y}`;
    };
    const hari = Number(data.get("hari")) || 1;

    // Pesan WhatsApp (tanpa emoji: emoji bisa rusak lewat link wa.me): dikelompokkan, judul tebal (*teks* di WhatsApp), satu info per baris.
    const susunPesan = (noPesanan) =>
      [
        "Halo Tri Two Rental, saya mau pesan mobil dengan sopir.",
        "",
        noPesanan ? `*PESANAN #${noPesanan}*` : "*PESANAN BARU*",
        "",
        "*Pemesan*",
        `${data.get("nama")}`,
        "",
        "*Jadwal*",
        `Tanggal: ${tanggalRapi(data.get("tanggal"))}`,
        `Jam: ${String(data.get("jam")).replace(":", ".")} WIB`,
        `Lama sewa: ${hari} hari`,
        "",
        "*Rute*",
        `Jemput: ${data.get("jemput")}`,
        `Tujuan: ${data.get("tujuan")}`,
        "",
        "*Layanan*",
        `${data.get("layanan")}`,
        `Paket: ${data.get("paket")}`,
        ...(pakaiPoin && noPesanan ? ["Mau pakai poin untuk potongan"] : []),
        ...(data.get("catatan") ? ["", "*Catatan*", `${data.get("catatan")}`] : []),
      ].join("\n");
    let noPesanan = null;

    // Buka tab lebih dulu supaya tidak diblokir browser setelah menunggu server.
    const tab = window.open("", "_blank");

    if (user) {
      button.disabled = true;
      try {
        const r = await api("/api/pesan", {
          layanan: data.get("layanan"),
          paket: data.get("paket"),
          hari: data.get("hari"),
          tanggal: data.get("tanggal"),
          jam: data.get("jam"),
          jemput: data.get("jemput"),
          tujuan: data.get("tujuan"),
          catatan: data.get("catatan"),
          pakai_poin: pakaiPoin,
        });
        noPesanan = r.id;
        msg.className = "msg wide is-ok";
        msg.innerHTML = `Pesanan #${r.id} tersimpan. Lihat di <a class="text-link" href="akun.html">Akun Saya</a>.`;
      } catch (e) {
        msg.className = "msg wide is-error";
        msg.textContent = `${e.message} Pesan tetap dikirim lewat WhatsApp.`;
      } finally {
        button.disabled = false;
      }
    }

    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(susunPesan(noPesanan))}`;
    if (tab) tab.location.href = url;
    else window.location.href = url;
  });
}
