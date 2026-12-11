import { handle, send, body, fail, db, wajibLogin, teks } from "../lib/server.js";

export default handle(async (req, res) => {
  if (req.method !== "POST") fail(405, "Metode tidak didukung.");
  const u = await wajibLogin(req);
  const b = await body(req);

  const o = {
    layanan: teks(b.layanan, 80),
    paket: teks(b.paket, 80),
    hari: Math.max(1, Math.min(30, parseInt(b.hari, 10) || 1)),
    tanggal: teks(b.tanggal, 10),
    jam: teks(b.jam, 5),
    jemput: teks(b.jemput, 200),
    tujuan: teks(b.tujuan, 200),
    catatan: teks(b.catatan, 1000),
    pakai_poin: Boolean(b.pakai_poin),
  };
  if (!o.layanan || !o.paket || !o.jemput || !o.tujuan) fail(400, "Lengkapi data perjalanan.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(o.tanggal)) fail(400, "Pilih tanggal berangkat.");
  if (!/^\d{2}:\d{2}$/.test(o.jam)) fail(400, "Pilih jam berangkat.");

  const [r] = await db()`
    insert into orders (user_id, nama, wa, layanan, paket, hari, tanggal, jam, jemput, tujuan, catatan, pakai_poin)
    values (${u.id}, ${u.nama}, ${u.wa}, ${o.layanan}, ${o.paket}, ${o.hari}, ${o.tanggal}, ${o.jam},
            ${o.jemput}, ${o.tujuan}, ${o.catatan || null}, ${o.pakai_poin})
    returning id`;
  // Catatan: notifikasi otomatis ke WhatsApp admin belum ada (lihat README).
  send(res, 200, { id: r.id });
});
