import {
  handle, send, body, query, fail, db, ensureSchema, normWa, teks,
  hashPassword, cekPassword, sesiCookie, hapusCookie, userDariSesi, saldoPoin,
} from "../lib/server.js";

export default handle(async (req, res) => {
  const { a } = query(req);

  if (req.method === "GET" && a === "me") {
    const u = await userDariSesi(req).catch(() => null);
    if (!u) return send(res, 200, { user: null });
    return send(res, 200, { user: u, saldo: await saldoPoin(u.id) });
  }

  if (req.method !== "POST") fail(405, "Metode tidak didukung.");
  db();
  await ensureSchema();
  const sql = db();
  const b = await body(req);

  if (a === "daftar") {
    const nama = teks(b.nama, 80);
    const wa = normWa(b.wa);
    const pw = String(b.password || "");
    if (nama.length < 2) fail(400, "Isi nama kamu.");
    if (!wa) fail(400, "Nomor WhatsApp belum benar. Contoh: 0812 3456 7890");
    if (pw.length < 6) fail(400, "Password minimal 6 huruf atau angka.");
    const [ada] = await sql`select id from users where wa = ${wa}`;
    if (ada) fail(409, "Nomor ini sudah terdaftar. Silakan masuk.");
    const [u] = await sql`insert into users (nama, wa, pass_hash) values (${nama}, ${wa}, ${hashPassword(pw)}) returning id, nama, wa, is_admin`;
    return send(res, 200, { user: u, saldo: 0 }, { "Set-Cookie": sesiCookie(u.id) });
  }

  if (a === "login") {
    const masuk = String(b.wa || "").trim();
    const pw = String(b.password || "");
    const email = masuk.includes("@") ? masuk.toLowerCase() : null;
    const wa = email ? null : normWa(masuk);
    if ((!wa && !email) || !pw) fail(400, "Isi nomor WhatsApp dan password.");
    const [u] = email
      ? await sql`select id, nama, wa, is_admin, pass_hash, gagal_login, kunci_sampai from users where lower(email) = ${email}`
      : await sql`select id, nama, wa, is_admin, pass_hash, gagal_login, kunci_sampai from users where wa = ${wa}`;
    if (u?.kunci_sampai && new Date(u.kunci_sampai) > new Date()) {
      fail(429, "Terlalu banyak percobaan. Coba lagi 15 menit lagi.");
    }
    if (!u || !cekPassword(pw, u.pass_hash)) {
      if (u) {
        await sql`update users set gagal_login = gagal_login + 1,
          kunci_sampai = case when gagal_login + 1 >= 5 then now() + interval '15 minutes' else null end
          where id = ${u.id}`;
      }
      fail(401, "Nomor WhatsApp atau password salah.");
    }
    await sql`update users set gagal_login = 0, kunci_sampai = null where id = ${u.id}`;
    const user = { id: u.id, nama: u.nama, wa: u.wa, is_admin: u.is_admin };
    return send(res, 200, { user, saldo: await saldoPoin(u.id) }, { "Set-Cookie": sesiCookie(u.id) });
  }

  if (a === "logout") {
    return send(res, 200, { ok: true }, { "Set-Cookie": hapusCookie() });
  }

  fail(404, "Tidak ditemukan.");
});
