// Halaman admin sederhana: konfirmasi, selesai (poin otomatis), batal, daftar pelanggan.
const $ = (id) => document.getElementById(id);
const rupiah = (n) => Number(n || 0).toLocaleString("id-ID");
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const tgl = (iso) => {
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return `${d} ${BULAN[m - 1]} ${y}`;
};
const waTampil = (wa) => "0" + String(wa).slice(2);

let aktif = "baru";

function msg(text, ok) {
  const m = $("msg");
  m.className = text ? `msg ${ok ? "is-ok" : "is-error"}` : "msg";
  m.textContent = text || "";
}

function orderHtml(o) {
  const tutup = o.status === "selesai" || o.status === "batal";
  return `<div class="admin-order" data-id="${o.id}">
    <div class="trip-top">
      <strong>#${o.id} ${esc(o.nama)}, ${esc(tgl(o.tanggal))} ${esc(o.jam)}</strong>
      <a class="text-link" href="https://wa.me/${esc(o.wa)}" target="_blank" rel="noopener">${esc(waTampil(o.wa))}</a>
    </div>
    <p>${esc(o.jemput)} ke ${esc(o.tujuan)}</p>
    <p>${esc(o.layanan)}, ${esc(o.paket)}, ${o.hari} hari</p>
    ${o.catatan ? `<p>Catatan: ${esc(o.catatan)}</p>` : ""}
    <p>Poin pelanggan: <strong>${rupiah(o.saldo)}</strong>${o.pakai_poin ? " (ingin memakai poin)" : ""}</p>
    ${o.status === "selesai" ? `<p class="plus">Dibayar Rp${rupiah(o.total_bayar)}, poin dipakai ${rupiah(o.poin_dipakai)}, poin didapat +${rupiah(o.poin_didapat)}</p>` : ""}
    ${
      tutup
        ? ""
        : `<div class="row">
      ${o.status === "baru" ? `<button class="button dark" data-aksi="dikonfirmasi">Konfirmasi</button>` : ""}
      <input type="number" min="0" step="1000" placeholder="Total bayar (Rp)" data-f="total" />
      <input type="number" min="0" step="1" max="${o.saldo}" placeholder="Poin dipakai" data-f="poin" />
      <button class="button primary" data-aksi="selesai">Selesai</button>
      <button class="button danger" data-aksi="batal">Batalkan</button>
    </div>`
    }
  </div>`;
}

async function muat() {
  msg("");
  $("list").innerHTML = `<p class="empty">Memuat...</p>`;
  try {
    if (aktif === "pelanggan") {
      const d = await api("/api/admin?a=pelanggan");
      $("list").innerHTML = d.pelanggan.length
        ? `<table class="table-plain"><thead><tr><th>Nama</th><th>WhatsApp</th><th>Poin</th><th>Perjalanan selesai</th></tr></thead><tbody>
          ${d.pelanggan
            .map(
              (u) => `<tr><td>${esc(u.nama)}</td><td><a class="text-link" href="https://wa.me/${esc(u.wa)}" target="_blank" rel="noopener">${esc(waTampil(u.wa))}</a></td><td>${rupiah(u.saldo)}</td><td>${u.selesai}</td></tr>`
            )
            .join("")}</tbody></table>`
        : `<p class="empty">Belum ada pelanggan terdaftar.</p>`;
      return;
    }
    const d = await api(`/api/admin?a=pesanan&status=${aktif}`);
    document.querySelectorAll(".tab").forEach((t) => {
      const n = d.jumlah[t.dataset.status];
      const label = t.textContent.replace(/ \(\d+\)$/, "");
      t.textContent = n ? `${label} (${n})` : label;
    });
    $("list").innerHTML = d.pesanan.length
      ? d.pesanan.map(orderHtml).join("")
      : `<p class="empty">Tidak ada pesanan di sini.</p>`;
  } catch (err) {
    if (err.status === 401) return location.replace("login.html?next=admin.html");
    if (err.status === 403) return location.replace("akun.html");
    msg(err.message);
    $("list").innerHTML = "";
  }
}

$("tabs").addEventListener("click", (e) => {
  const t = e.target.closest(".tab");
  if (!t) return;
  aktif = t.dataset.status;
  document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("is-active", x === t));
  $("logoutBtn").addEventListener("click", async () => {
  await api("/api/auth?a=logout", {}).catch(() => {});
  location.href = "login.html";
});

muat();
});

$("list").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-aksi]");
  if (!b) return;
  const box = b.closest(".admin-order");
  const id = box.dataset.id;
  const aksi = b.dataset.aksi;
  const data = { id, status: aksi };
  if (aksi === "selesai") {
    data.total_bayar = box.querySelector('[data-f="total"]').value;
    data.poin_dipakai = box.querySelector('[data-f="poin"]').value || 0;
    if (data.total_bayar === "") return msg(`Isi total bayar pesanan #${id} dulu.`);
    if (!confirm(`Tandai pesanan #${id} selesai? Total bayar Rp${rupiah(data.total_bayar)}, poin dipakai ${rupiah(data.poin_dipakai)}.`)) return;
  }
  if (aksi === "batal" && !confirm(`Batalkan pesanan #${id}?`)) return;
  b.disabled = true;
  try {
    const r = await api("/api/admin?a=status", data);
    await $("logoutBtn").addEventListener("click", async () => {
  await api("/api/auth?a=logout", {}).catch(() => {});
  location.href = "login.html";
});

muat();
    msg(
      aksi === "selesai"
        ? `Pesanan #${id} selesai. Pelanggan dapat +${rupiah(r.poin_didapat)} poin.`
        : `Pesanan #${id} ${aksi === "batal" ? "dibatalkan" : "dikonfirmasi"}.`,
      true
    );
  } catch (err) {
    msg(err.message);
    b.disabled = false;
  }
});

$("logoutBtn").addEventListener("click", async () => {
  await api("/api/auth?a=logout", {}).catch(() => {});
  location.href = "login.html";
});

muat();
