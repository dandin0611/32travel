import { handle, send, fail, db, wajibLogin, saldoPoin } from "../lib/server.js";

export default handle(async (req, res) => {
  if (req.method !== "GET") fail(405, "Metode tidak didukung.");
  const u = await wajibLogin(req);
  const sql = db();
  const riwayat = await sql`
    select id, layanan, paket, hari, to_char(tanggal, 'YYYY-MM-DD') as tanggal, jam, jemput, tujuan,
           status, total_bayar, poin_dipakai, poin_didapat, created_at
    from orders where user_id = ${u.id}
    order by tanggal desc, id desc limit 100`;
  const hariIni = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); // WIB
  const berikutnya = riwayat
    .filter((o) => (o.status === "baru" || o.status === "dikonfirmasi") && o.tanggal >= hariIni)
    .sort((x, y) => (x.tanggal + x.jam).localeCompare(y.tanggal + y.jam))[0] || null;
  const poin = await sql`
    select delta, ket, created_at from poin where user_id = ${u.id}
    order by id desc limit 50`;
  send(res, 200, { user: u, saldo: await saldoPoin(u.id), berikutnya, riwayat, poin });
});
