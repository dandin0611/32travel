// Pembantu bersama untuk fungsi /api (Vercel). Rahasia hanya dari env, tidak pernah di repo.
import { neon } from "@neondatabase/serverless";
import crypto from "node:crypto";

const DATABASE_URL = process.env.DATABASE_URL;
const SESSION_SECRET = process.env.SESSION_SECRET;
const COOKIE = "tt_sesi";
const SESI_HARI = 180; // tetap masuk lama, supaya pelanggan tidak perlu login ulang

export const POIN_PERSEN = 10; // 10% dari pembayaran

let _sql;
export function db() {
  if (!DATABASE_URL || !SESSION_SECRET) {
    const e = new Error("Sistem akun belum aktif. Coba lagi nanti.");
    e.status = 503;
    throw e;
  }
  _sql ||= neon(DATABASE_URL);
  return _sql;
}

let _schemaOk = false;
export async function ensureSchema() {
  if (_schemaOk) return;
  const sql = db();
  await sql`create table if not exists users (
    id serial primary key,
    nama text not null,
    wa text not null unique,
    pass_hash text not null,
    is_admin boolean not null default false,
    gagal_login int not null default 0,
    kunci_sampai timestamptz,
    created_at timestamptz not null default now()
  )`;
  await sql`alter table users add column if not exists email text unique`;
  await sql`create table if not exists orders (
    id serial primary key,
    user_id int references users(id),
    nama text not null,
    wa text not null,
    layanan text not null,
    paket text not null,
    hari int not null default 1,
    tanggal date not null,
    jam text not null,
    jemput text not null,
    tujuan text not null,
    catatan text,
    pakai_poin boolean not null default false,
    status text not null default 'baru',
    total_bayar int,
    poin_dipakai int not null default 0,
    poin_didapat int not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`;
  await sql`create index if not exists orders_user_idx on orders(user_id, tanggal)`;
  await sql`create table if not exists poin (
    id serial primary key,
    user_id int not null references users(id),
    order_id int references orders(id),
    delta int not null,
    ket text not null,
    created_at timestamptz not null default now()
  )`;
  await sql`create index if not exists poin_user_idx on poin(user_id)`;
  _schemaOk = true;
}

// ---------- HTTP ----------
export function send(res, status, data, headers = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(data));
}

export async function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body || "{}");
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

export function query(req) {
  return Object.fromEntries(new URL(req.url, "http://x").searchParams);
}

export function handle(fn) {
  return async (req, res) => {
    try {
      await fn(req, res);
    } catch (e) {
      const status = e.status || 500;
      if (status >= 500) console.error(e);
      send(res, status, { error: status >= 500 && !e.status ? "Terjadi kesalahan. Coba lagi." : e.message });
    }
  };
}

export function fail(status, message) {
  const e = new Error(message);
  e.status = status;
  throw e;
}

// ---------- Data ----------
export function normWa(input) {
  let d = String(input || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  if (!/^628\d{7,12}$/.test(d)) return null;
  return d;
}

export function teks(v, max = 300) {
  return String(v ?? "").trim().slice(0, max);
}

// ---------- Password ----------
export function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pw, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function cekPassword(pw, stored) {
  const [, saltHex, hashHex] = String(stored).split("$");
  if (!saltHex || !hashHex) return false;
  const hash = crypto.scryptSync(pw, Buffer.from(saltHex, "hex"), 64);
  return crypto.timingSafeEqual(hash, Buffer.from(hashHex, "hex"));
}

// ---------- Sesi (cookie bertanda tangan) ----------
function sign(v) {
  return crypto.createHmac("sha256", SESSION_SECRET).update(v).digest("base64url");
}

export function sesiCookie(userId) {
  const exp = Date.now() + SESI_HARI * 864e5;
  const v = `${userId}.${exp}`;
  return `${COOKIE}=${v}.${sign(v)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESI_HARI * 86400}`;
}

export function hapusCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

function bacaSesi(req) {
  const m = String(req.headers.cookie || "").match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`));
  if (!m) return null;
  const [id, exp, sig] = m[1].split(".");
  if (!id || !exp || !sig) return null;
  const v = `${id}.${exp}`;
  const expected = sign(v);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  if (Number(exp) < Date.now()) return null;
  return Number(id);
}

export async function userDariSesi(req) {
  db();
  const id = bacaSesi(req);
  if (!id) return null;
  await ensureSchema();
  const [u] = await db()`select id, nama, wa, is_admin from users where id = ${id}`;
  return u || null;
}

export async function wajibLogin(req) {
  const u = await userDariSesi(req);
  if (!u) fail(401, "Silakan masuk dulu.");
  return u;
}

export async function saldoPoin(userId) {
  const [r] = await db()`select coalesce(sum(delta), 0)::int as saldo from poin where user_id = ${userId}`;
  return r.saldo;
}
