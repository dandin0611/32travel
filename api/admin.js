import { handle, send, body, query, fail, db, wajibLogin, saldoPoin, POIN_PERSEN } from "../lib/server.js";

const STATUS = ["baru", "dikonfirmasi", "selesai", "batal"];

export default handle(async (req, res) => {
  const u = await wajibLogin(req);
  if (!u.is_admin) fail(403, "Halaman ini khusus admin.");
  const sql = db();
  const { a, status } = query(req);

  if (req.method === "GET" && a === "pesanan") {
    const s = STATUS.includes(status) ? status : "baru";
    const rows = await sql`
      select o.id, o.user_id, o.nama, o.wa, o.layanan, o.paket, o.hari, to_char(o.tanggal, 'YYYY-MM-DD') as tanggal,
             o.jam, o.jemput, o.tujuan, o.catatan, o.pakai_poin, o.status, o.total_bayar, o.poin_dipakai,
             o.poin_didapat, o.created_at,
             coalesce((select sum(delta) from poin p where p.user_id = o.user_id), 0)::int as saldo
      from orders o where o.status = ${s}
      order by case when ${s} in ('baru', 'dikonfirmasi') then o.tanggal end asc,
               case when ${s} in ('selesai', 'batal') then o.updated_at end desc
      limit 200`;
    const jumlah = await sql`select status, count(*)::int as n from orders group by status`;
    return send(res, 200, { pesanan: rows, jumlah: Object.fromEntries(jumlah.map((r) => [r.status, r.n])) });
  }

  if (req.method === "GET" && a === "pelanggan") {
    const rows = await sql`
      select u.id, u.nama, u.wa, u.created_at,
             coalesce((select sum(delta) from poin p where p.user_id = u.id), 0)::int as saldo,
             (select count(*) from orders o where o.user_id = u.id and o.status = 'selesai')::int as selesai
      from users u where not u.is_admin order by u.id desc limit 500`;
    return send(res, 200, { pelanggan: rows });
  }

  if (req.method === "POST" && a === "status") {
    const b = await body(req);
    const id = parseInt(b.id, 10);
    const ke = String(b.status || "");
    if (!id || !["dikonfirmasi", "selesai", "batal"].includes(ke)) fail(400, "Data tidak valid.");
    const [o] = await sql`select id, user_id, status from orders where id = ${id}`;
    if (!o) fail(404, "Pesanan tidak ditemukan.");
    if (o.status === "selesai" || o.status === "batal") fail(409, "Pesanan ini sudah ditutup.");

    if (ke !== "selesai") {
      await sql`update orders set status = ${ke}, updated_at = now() where id = ${id}`;
      return send(res, 200, { ok: true });
    }

    const total = parseInt(b.total_bayar, 10);
    const dipakai = Math.max(0, parseInt(b.poin_dipakai, 10) || 0);
    if (!Number.isFinite(total) || total < 0) fail(400, "Isi total yang dibayar pelanggan (rupiah).");
    if (dipakai > 0 && dipakai > (await saldoPoin(o.user_id))) fail(400, "Poin pelanggan tidak cukup.");
    const didapat = Math.floor((total * POIN_PERSEN) / 100);

    const q = [
      sql`update orders set status = 'selesai', total_bayar = ${total}, poin_dipakai = ${dipakai},
          poin_didapat = ${didapat}, updated_at = now() where id = ${id} and status not in ('selesai', 'batal')`,
    ];
    if (dipakai > 0) q.push(sql`insert into poin (user_id, order_id, delta, ket) values (${o.user_id}, ${id}, ${-dipakai}, ${`Dipakai untuk pesanan #${id}`})`);
    if (didapat > 0) q.push(sql`insert into poin (user_id, order_id, delta, ket) values (${o.user_id}, ${id}, ${didapat}, ${`${POIN_PERSEN}% dari pembayaran pesanan #${id}`})`);
    await sql.transaction(q);
    return send(res, 200, { ok: true, poin_didapat: didapat });
  }

  fail(404, "Tidak ditemukan.");
});
