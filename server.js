import { Database } from "bun:sqlite";
import path from "node:path";
import { mkdirSync } from "node:fs";
import crypto from "node:crypto";
import "./public/jalali.js";

const J = globalThis.Jalali;
const DEFAULT_QUOTA_DAYS = 26;
const LABOR_DAY_MONTH = 2;
const LABOR_DAY_DAY = 11;

const PORT = Number(process.env.VACATION_PORT || 3000);
const HOST = process.env.VACATION_HOST || "127.0.0.1";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";
const DATA_DIR = process.env.DATA_DIR || path.join(import.meta.dir, "data");
const PUBLIC_DIR = path.join(import.meta.dir, "public");
const SESSION_DAYS = 7;

mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, "vacation.db"), { create: true });
db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
db.exec(`
  CREATE TABLE IF NOT EXISTS employees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    pin_hash TEXT NOT NULL,
    quota_days INTEGER NOT NULL DEFAULT 26,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    reason TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    decided_at TEXT
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    employee_id INTEGER,
    role TEXT NOT NULL,
    name TEXT NOT NULL,
    expires INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_requests_dates ON requests(status, start_date, end_date);
  CREATE TABLE IF NOT EXISTS holiday_overrides (
    day TEXT PRIMARY KEY,
    is_holiday INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS employee_quotas (
    employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    year INTEGER NOT NULL,
    quota_days INTEGER NOT NULL,
    used_base_days INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (employee_id, year)
  );
`);

/* Migration for sessions created before admin quota year selector existed. */
const sessionColumns = db.query("PRAGMA table_info(sessions)").all().map((c) => c.name);
if (!sessionColumns.includes("quota_year")) {
  db.exec("ALTER TABLE sessions ADD COLUMN quota_year INTEGER");
}

/* Official Iranian public holidays for 1405 and 1406 (besides Thursdays and Fridays).
   Source: official calendar of the Institute of Geophysics, University of Tehran.
   Lunar holidays may move by one day if the moon is sighted differently. */
const OFFICIAL_HOLIDAY_LIST = [
  [1405, 1, 1, "آغاز نوروز؛ عید سعید فطر"],
  [1405, 1, 2, "عید نوروز؛ تعطیل به مناسبت عید سعید فطر"],
  [1405, 1, 3, "عید نوروز"],
  [1405, 1, 4, "عید نوروز"],
  [1405, 1, 12, "روز جمهوری اسلامی ایران"],
  [1405, 1, 13, "روز طبیعت"],
  [1405, 1, 25, "شهادت حضرت امام جعفر صادق (ع)"],
  [1405, 3, 6, "عید سعید قربان"],
  [1405, 3, 14, "عید سعید غدیر خم؛ رحلت حضرت امام خمینی (ره)"],
  [1405, 3, 15, "قیام ۱۵ خرداد"],
  [1405, 4, 3, "تاسوعای حسینی"],
  [1405, 4, 4, "عاشورای حسینی"],
  [1405, 5, 13, "اربعین حسینی"],
  [1405, 5, 21, "رحلت حضرت رسول اکرم (ص)؛ شهادت حضرت امام حسن مجتبی (ع)"],
  [1405, 5, 22, "شهادت حضرت امام رضا (ع)"],
  [1405, 5, 30, "شهادت حضرت امام حسن عسکری (ع)"],
  [1405, 6, 8, "ولادت حضرت رسول اکرم (ص)؛ ولادت حضرت امام جعفر صادق (ع)"],
  [1405, 8, 22, "شهادت حضرت فاطمه زهرا (س)"],
  [1405, 10, 2, "ولادت حضرت امام علی (ع)؛ روز پدر"],
  [1405, 10, 16, "مبعث حضرت رسول اکرم (ص)"],
  [1405, 11, 4, "ولادت حضرت قائم (عج)؛ جشن نیمه شعبان"],
  [1405, 11, 22, "پیروزی انقلاب اسلامی ایران"],
  [1405, 12, 9, "شهادت حضرت امام علی (ع)"],
  [1405, 12, 19, "عید سعید فطر"],
  [1405, 12, 20, "تعطیل به مناسبت عید سعید فطر"],
  [1405, 12, 29, "روز ملی شدن صنعت نفت ایران"],
  [1406, 1, 1, "آغاز نوروز"],
  [1406, 1, 2, "عید نوروز"],
  [1406, 1, 3, "عید نوروز"],
  [1406, 1, 4, "عید نوروز"],
  [1406, 1, 12, "روز جمهوری اسلامی ایران"],
  [1406, 1, 13, "روز طبیعت"],
  [1406, 1, 14, "شهادت حضرت امام جعفر صادق (ع)"],
  [1406, 2, 27, "عید سعید قربان"],
  [1406, 3, 4, "عید سعید غدیر خم"],
  [1406, 3, 14, "رحلت حضرت امام خمینی (ره)"],
  [1406, 3, 15, "قیام ۱۵ خرداد"],
  [1406, 3, 24, "تاسوعای حسینی"],
  [1406, 3, 25, "عاشورای حسینی"],
  [1406, 5, 3, "اربعین حسینی"],
  [1406, 5, 11, "رحلت حضرت رسول اکرم (ص)؛ شهادت حضرت امام حسن مجتبی (ع)"],
  [1406, 5, 12, "شهادت حضرت امام رضا (ع)"],
  [1406, 5, 20, "شهادت حضرت امام حسن عسکری (ع)"],
  [1406, 5, 29, "ولادت حضرت رسول اکرم (ص)؛ ولادت حضرت امام جعفر صادق (ع)"],
  [1406, 8, 12, "شهادت حضرت فاطمه زهرا (س)"],
  [1406, 9, 21, "ولادت حضرت امام علی (ع)؛ روز پدر"],
  [1406, 10, 5, "مبعث حضرت رسول اکرم (ص)"],
  [1406, 10, 23, "ولادت حضرت قائم (عج)؛ جشن نیمه شعبان"],
  [1406, 11, 22, "پیروزی انقلاب اسلامی ایران"],
  [1406, 11, 28, "شهادت حضرت امام علی (ع)"],
  [1406, 12, 8, "عید سعید فطر"],
  [1406, 12, 9, "تعطیل به مناسبت عید سعید فطر"],
  [1406, 12, 29, "روز ملی شدن صنعت نفت ایران"],
];
const OFFICIAL_HOLIDAYS = {};
for (const [jy, jm, jd, title] of OFFICIAL_HOLIDAY_LIST) OFFICIAL_HOLIDAYS[J.toISO(jy, jm, jd)] = title;

/* Migration for databases created before the quota column existed. */
const employeeColumns = db.query("PRAGMA table_info(employees)").all().map((c) => c.name);
if (!employeeColumns.includes("quota_days")) {
  db.exec(`ALTER TABLE employees ADD COLUMN quota_days INTEGER NOT NULL DEFAULT ${DEFAULT_QUOTA_DAYS}`);
}
if (!employeeColumns.includes("used_days")) {
  db.exec("ALTER TABLE employees ADD COLUMN used_days INTEGER NOT NULL DEFAULT 0");
}
if (!employeeColumns.includes("photo")) {
  db.exec("ALTER TABLE employees ADD COLUMN photo TEXT NOT NULL DEFAULT ''");
}
/* Migrate old per-employee quota fields into per-Jalali-year rows (current year). */
const migratedQuota = db.query("SELECT COUNT(*) AS n FROM employee_quotas").get().n;
if (migratedQuota === 0) {
  const jyNow = J.today().jy;
  const rows = db.query("SELECT id, quota_days, used_days FROM employees").all();
  const ins = db.query("INSERT OR IGNORE INTO employee_quotas (employee_id, year, quota_days, used_base_days) VALUES (?, ?, ?, ?)");
  for (const row of rows) ins.run(row.id, jyNow, Number(row.quota_days ?? DEFAULT_QUOTA_DAYS), Number(row.used_days ?? 0));
}

/* ---------- helpers ---------- */

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}
function fail(status, message, extra = {}) {
  return json({ error: message, ...extra }, status);
}

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
function isValidISODate(s) {
  if (typeof s !== "string" || !ISO_RE.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function normalizeDigits(s) {
  return String(s)
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

function safeEqual(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function createSession(fields) {
  const token = crypto.randomBytes(24).toString("hex");
  db.query("INSERT INTO sessions (token, employee_id, role, name, expires) VALUES (?, ?, ?, ?, ?)").run(
    token,
    fields.employee_id ?? null,
    fields.role,
    fields.name,
    Date.now() + SESSION_DAYS * 864e5
  );
  return `sid=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`;
}

function getSession(req) {
  const h = req.headers.get("cookie") || "";
  const m = h.match(/(?:^|;\s*)sid=([a-f0-9]{48})/);
  if (!m) return null;
  const s = db.query("SELECT * FROM sessions WHERE token = ?").get(m[1]);
  if (!s) return null;
  if (s.expires < Date.now()) {
    db.query("DELETE FROM sessions WHERE token = ?").run(m[1]);
    return null;
  }
  return s;
}

const REQUEST_COLS = `r.id, r.employee_id, e.name, r.start_date AS start, r.end_date AS "end",
  r.note, r.status, r.reason, r.created_at, r.decided_at`;

const pad2 = (n) => String(n).padStart(2, "0");

function jyOfISO(iso) {
  return J.fromISO(iso).jy;
}

function jalaliYearRange(jy) {
  return { start: J.toISO(jy, 1, 1), end: J.toISO(jy, 12, J.monthLength(jy, 12)) };
}

/* Admin changes: day -> true (holiday) / false (working day). Days without a row follow the default:
   Thursdays, Fridays and official holidays are holidays. */
function loadHolidayOverrides() {
  return new Map(db.query("SELECT day, is_holiday FROM holiday_overrides").all().map((r) => [r.day, r.is_holiday === 1]));
}

function isHolidayDay(iso, overrides) {
  if (overrides.has(iso)) return overrides.get(iso);
  if (OFFICIAL_HOLIDAYS[iso]) return true;
  return J.isHoliday(iso);
}

function countWorkdays(start, end, overrides) {
  let n = 0;
  for (let d = J.dayNumber(start); d <= J.dayNumber(end); d++) {
    if (!isHolidayDay(J.fromDayNumber(d), overrides)) n++;
  }
  return n;
}

/* Number of working days of [start, end] that fall inside Jalali year jy. */
function daysInJalaliYear(start, end, jy, overrides) {
  const yr = jalaliYearRange(jy);
  const a = start > yr.start ? start : yr.start;
  const b = end < yr.end ? end : yr.end;
  if (a > b) return 0;
  return countWorkdays(a, b, overrides);
}

/* System-recorded working days for an employee inside Jalali year jy. */
function requestDaysInYear(employeeId, jy, statuses, overrides) {
  const marks = statuses.map(() => "?").join(",");
  const rows = db
    .query(`SELECT start_date AS start, end_date AS "end" FROM requests WHERE employee_id = ? AND status IN (${marks})`)
    .all(employeeId, ...statuses);
  let n = 0;
  for (const r of rows) n += daysInJalaliYear(r.start, r.end, jy, overrides);
  return n;
}

function isLaborDayWorking(jy, overrides) {
  return !isHolidayDay(J.toISO(jy, LABOR_DAY_MONTH, LABOR_DAY_DAY), overrides);
}

function defaultQuotaForYear(jy, overrides) {
  return DEFAULT_QUOTA_DAYS + (isLaborDayWorking(jy, overrides) ? 1 : 0);
}

function quotaRow(employeeId, jy, overrides) {
  const row = db.query("SELECT quota_days, used_base_days FROM employee_quotas WHERE employee_id = ? AND year = ?").get(employeeId, jy);
  if (row) return { quota_days: Number(row.quota_days), used_base_days: Number(row.used_base_days) };
  return { quota_days: defaultQuotaForYear(jy, overrides), used_base_days: 0 };
}

function quotaInfo(employeeId, jy, overrides) {
  const base = quotaRow(employeeId, jy, overrides);
  const accepted = requestDaysInYear(employeeId, jy, ["accepted"], overrides);
  const pending = requestDaysInYear(employeeId, jy, ["pending"], overrides);
  const used = base.used_base_days + accepted; // approved system leaves subtract from remaining
  const reserved = used + pending; // block overbooking by pending too
  const total = base.quota_days;
  return {
    year: jy,
    total,
    quota_days: total,
    used_base: base.used_base_days,
    accepted_days: accepted,
    pending_days: pending,
    used,
    reserved,
    remaining: Math.max(0, total - used),
    remaining_after_pending: Math.max(0, total - reserved),
    default_quota: defaultQuotaForYear(jy, overrides),
    labor_day_working: isLaborDayWorking(jy, overrides),
  };
}

function jalaliDate(iso) {
  const j = J.fromISO(iso);
  return `${j.jy}/${pad2(j.jm)}/${pad2(j.jd)}`;
}

function jalaliDateTime(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  const j = J.toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  return `${j.jy}/${pad2(j.jm)}/${pad2(j.jd)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/* State per role. Everyone sees accepted requests. */
function parseYear(raw, fallback) {
  if (raw === undefined || raw === null || String(raw).trim() === "") return fallback;
  const y = Number(normalizeDigits(String(raw).trim()));
  if (!Number.isInteger(y) || y < 1300 || y > 1500) return null;
  return y;
}

function buildState(s, requestedYear) {
  const overrides = loadHolidayOverrides();
  const holidays = { official: OFFICIAL_HOLIDAYS, overrides: Object.fromEntries(overrides) };
  const jyNow = J.today().jy;
  if (s.role === "admin") {
    const selectedYear = requestedYear == null ? (s.quota_year || jyNow) : requestedYear;
    const rows = db
      .query(`SELECT ${REQUEST_COLS} FROM requests r JOIN employees e ON e.id = r.employee_id ORDER BY r.id`)
      .all();
    const pending = [];
    const accepted = [];
    const declined = [];
    const canceled = [];
    for (const r of rows) {
      if (r.status === "pending") {
        pending.push(r);
      } else if (r.status === "accepted") {
        accepted.push(r);
      } else if (r.status === "canceled") {
        canceled.push(r);
      } else {
        declined.push(r);
      }
    }
    accepted.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.id - b.id));
    const photos = {};
    const employees = db
      .query("SELECT id, name, photo, created_at FROM employees")
      .all()
      .map(({ photo, ...e }) => {
        if (photo) photos[e.id] = photo;
        const q = quotaInfo(e.id, selectedYear, overrides);
        return { ...e, ...q };
      })
      .sort((a, b) => a.name.localeCompare(b.name, "fa"));
    const quotaYear = {
      year: selectedYear,
      default_quota: defaultQuotaForYear(selectedYear, overrides),
      labor_day_working: isLaborDayWorking(selectedYear, overrides),
    };
    return { role: "admin", name: s.name, year: selectedYear, quotaYear, pending, accepted, declined, canceled, employees, photos, holidays };
  }
  const accepted = db
    .query(
      `SELECT r.id, e.id AS employee_id, e.name, r.start_date AS start, r.end_date AS "end", r.decided_at
       FROM requests r JOIN employees e ON e.id = r.employee_id
       WHERE r.status = 'accepted' ORDER BY r.start_date, r.id`
    )
    .all();
  const mine = db
    .query(
      `SELECT id, start_date AS start, end_date AS "end", note, status, reason, created_at, decided_at
       FROM requests WHERE employee_id = ? ORDER BY id DESC`
    )
    .all(s.employee_id);
  const quota = quotaInfo(s.employee_id, jyNow, overrides);
  const photos = {};
  for (const row of db.query("SELECT id, photo FROM employees WHERE photo <> ''").all()) photos[row.id] = row.photo;
  return { role: "employee", name: s.name, employee_id: s.employee_id, accepted, mine, quota, photos, holidays };
}

/* ---------- API ---------- */

async function handleApi(req, url) {
  const p = url.pathname;
  const method = req.method;
  const s = getSession(req);

  let body = {};
  if (method === "POST" || method === "PUT" || method === "PATCH") {
    const text = await req.text();
    if (text.trim()) {
      try {
        body = JSON.parse(text);
      } catch {
        return fail(400, "درخواست نامعتبر است.");
      }
      if (!body || typeof body !== "object") return fail(400, "درخواست نامعتبر است.");
    }
  }

  /* ----- public ----- */
  if (p === "/api/login/employees" && method === "GET") {
    const names = db
      .query("SELECT name FROM employees")
      .all()
      .map((r) => r.name)
      .sort((a, b) => a.localeCompare(b, "fa"));
    return json({ names });
  }

  if (p === "/api/login" && method === "POST") {
    const name = String(body.name || "").trim();
    const pin = normalizeDigits(String(body.pin || "").trim());
    if (!name || !pin) return fail(400, "نام و رمز را وارد کنید.");
    const emp = db.query("SELECT * FROM employees WHERE name = ?").get(name);
    let ok = false;
    if (emp) {
      try {
        ok = await Bun.password.verify(pin, emp.pin_hash);
      } catch {
        ok = false;
      }
    }
    if (!ok) return fail(401, "نام یا رمز اشتباه است.");
    db.query("DELETE FROM sessions WHERE expires < ?").run(Date.now());
    const session = { employee_id: emp.id, role: "employee", name: emp.name };
    return json(buildState(session), 200, { "set-cookie": createSession(session) });
  }

  if (p === "/api/admin/login" && method === "POST") {
    const pw = String(body.password || "");
    if (!pw || !safeEqual(pw, ADMIN_PASSWORD)) return fail(401, "رمز مدیر اشتباه است.");
    const session = { employee_id: null, role: "admin", name: "مدیر" };
    return json(buildState(session), 200, { "set-cookie": createSession(session) });
  }

  if (p === "/api/logout" && method === "POST") {
    if (s) db.query("DELETE FROM sessions WHERE token = ?").run(s.token);
    return json({ ok: true }, 200, { "set-cookie": "sid=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0" });
  }

  /* ----- auth required ----- */
  if (!s) return fail(401, "ابتدا وارد شوید.");

  if (p === "/api/state" && method === "GET") {
    let y = null;
    if (s.role === "admin" && url.searchParams.get("year")) {
      y = parseYear(url.searchParams.get("year"), J.today().jy);
      if (y === null) return fail(400, "سال نامعتبر است.");
    }
    return json(buildState(s, y));
  }

  if (p === "/api/admin-year" && method === "POST") {
    if (s.role !== "admin") return fail(403, "دسترسی ندارید.");
    const y = parseYear(body.year, null);
    if (y === null) return fail(400, "سال نامعتبر است.");
    db.query("UPDATE sessions SET quota_year = ? WHERE token = ?").run(y, s.token);
    return json(buildState(s, y));
  }

  /* employee: submit a new request */
  if (p === "/api/requests" && method === "POST") {
    if (s.role !== "employee") return fail(403, "فقط کارمندان می‌توانند درخواست ثبت کنند.");
    const start = body.start;
    const end = body.end || body.start;
    const note = String(body.note || "").trim().slice(0, 500);
    if (!isValidISODate(start) || !isValidISODate(end)) return fail(400, "تاریخ نامعتبر است.");
    if (start > end) return fail(400, "تاریخ پایان باید بعد از تاریخ شروع باشد.");
    const overrides = loadHolidayOverrides();
    if (isHolidayDay(start, overrides) || isHolidayDay(end, overrides)) {
      return fail(400, "این روز تعطیل است و مرخصی برای آن ثبت نمی‌شود.");
    }

    /* Earlier requests (accepted or pending) that overlap. Submission is not blocked;
       the employee only gets a warning that the vacation may not be approved. */
    const overlap = db
      .query(
        `SELECT id FROM requests
         WHERE status IN ('accepted', 'pending') AND start_date <= ? AND end_date >= ?
         LIMIT 1`
      )
      .get(end, start);

    /* Quota: per Jalali year. Remaining = quota - (manual used_base + accepted system days).
       New request is also checked against pending to avoid overbooking. */
    const y1 = jyOfISO(start);
    const y2 = jyOfISO(end);
    for (let y = y1; y <= y2; y++) {
      const qi = quotaInfo(s.employee_id, y, overrides);
      const extra = daysInJalaliYear(start, end, y, overrides);
      if (qi.reserved + extra > qi.total) {
        const left = Math.max(0, qi.total - qi.reserved);
        return fail(
          409,
          `سهمیه مرخصی سال ${J.toFa(y)} کافی نیست. سهمیه شما ${J.toFa(qi.total)} روز است و ${J.toFa(left)} روز باقی مانده است.`,
          { quota: { ...qi, remaining: left } }
        );
      }
    }

    db.query("INSERT INTO requests (employee_id, start_date, end_date, note, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)").run(
      s.employee_id,
      start,
      end,
      note,
      new Date().toISOString()
    );
    return json({ ...buildState(s), overlap: !!overlap }, 201);
  }

  /* employee: cancel own pending request */
  const reqM = p.match(/^\/api\/requests\/(\d+)$/);
  if (reqM && method === "DELETE") {
    if (s.role !== "employee") return fail(403, "دسترسی ندارید.");
    const r = db.query("SELECT * FROM requests WHERE id = ?").get(Number(reqM[1]));
    if (!r || r.employee_id !== s.employee_id) return fail(404, "درخواست پیدا نشد.");
    if (r.status !== "pending") return fail(409, "فقط درخواست‌های در انتظار را می‌توانید لغو کنید.");
    db.query("DELETE FROM requests WHERE id = ?").run(r.id);
    return json(buildState(s));
  }

  /* employee: change own PIN */
  if (p === "/api/me/pin" && method === "POST") {
    if (s.role !== "employee") return fail(403, "دسترسی ندارید.");
    const currentPin = normalizeDigits(String(body.current_pin || "").trim());
    const newPin = normalizeDigits(String(body.new_pin || "").trim());
    if (!/^\d{4,10}$/.test(newPin)) return fail(400, "رمز جدید باید ۴ تا ۱۰ رقم باشد.");
    if (currentPin === newPin) return fail(400, "رمز جدید باید با رمز فعلی فرق داشته باشد.");
    const emp = db.query("SELECT pin_hash FROM employees WHERE id = ?").get(s.employee_id);
    let ok = false;
    try {
      ok = emp ? await Bun.password.verify(currentPin, emp.pin_hash) : false;
    } catch {
      ok = false;
    }
    if (!ok) return fail(400, "رمز فعلی اشتباه است.");
    const hash = await Bun.password.hash(newPin);
    db.query("UPDATE employees SET pin_hash = ? WHERE id = ?").run(hash, s.employee_id);
    db.query("DELETE FROM sessions WHERE employee_id = ? AND token <> ?").run(s.employee_id, s.token);
    return json(buildState(s));
  }

  /* admin: CSV export of all requests, with optional filters: year (Jalali), employee_id, status */
  if (p === "/api/export.csv" && method === "GET") {
    if (s.role !== "admin") return fail(403, "دسترسی ندارید.");
    const overrides = loadHolidayOverrides();
    const statusList = ["pending", "accepted", "declined", "canceled"];
    const where = [];
    const params = [];
    const yearRaw = url.searchParams.get("year");
    let year = null;
    if (yearRaw !== null && yearRaw !== "") {
      const y = normalizeDigits(yearRaw.trim());
      if (!/^\d{4}$/.test(y) || Number(y) < 1300 || Number(y) > 1500) return fail(400, "پارامتر سال نامعتبر است.");
      year = Number(y);
      const yr = jalaliYearRange(year);
      where.push("r.start_date <= ? AND r.end_date >= ?");
      params.push(yr.end, yr.start);
    }
    const empRaw = url.searchParams.get("employee_id");
    if (empRaw !== null && empRaw !== "") {
      const idRaw = normalizeDigits(empRaw.trim());
      if (!/^\d+$/.test(idRaw)) return fail(400, "پارامتر کارمند نامعتبر است.");
      where.push("r.employee_id = ?");
      params.push(Number(idRaw));
    }
    const statusRaw = url.searchParams.get("status");
    if (statusRaw !== null && statusRaw !== "") {
      if (!statusList.includes(statusRaw)) return fail(400, "پارامتر وضعیت نامعتبر است.");
      where.push("r.status = ?");
      params.push(statusRaw);
    }
    const sql = `SELECT ${REQUEST_COLS} FROM requests r JOIN employees e ON e.id = r.employee_id${where.length ? " WHERE " + where.join(" AND ") : ""} ORDER BY r.start_date, r.id`;
    const rows = params.length ? db.query(sql).all(...params) : db.query(sql).all();
    const statusFa = { pending: "در انتظار", accepted: "تأیید شده", declined: "رد شده", canceled: "لغو شده" };
    const cell = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
    const lines = [
      ["ردیف", "نام کارمند", "از تاریخ (شمسی)", "تا تاریخ (شمسی)", "از تاریخ (میلادی)", "تا تاریخ (میلادی)", "تعداد روز", "وضعیت", "توضیح کارمند", "دلیل یا توضیح مدیر", "زمان ثبت", "زمان بررسی"],
    ];
    for (const r of rows) {
      lines.push([
        r.id,
        r.name,
        jalaliDate(r.start),
        jalaliDate(r.end),
        r.start,
        r.end,
        year ? daysInJalaliYear(r.start, r.end, year, overrides) : countWorkdays(r.start, r.end, overrides),
        statusFa[r.status] || r.status,
        r.note,
        r.reason,
        jalaliDateTime(r.created_at),
        jalaliDateTime(r.decided_at),
      ]);
    }
    const csv = "\uFEFF" + lines.map((cols) => cols.map(cell).join(",")).join("\r\n") + "\r\n";
    const t = J.today();
    const parts = ["vacations"];
    if (year) parts.push(String(year));
    if (empRaw !== null && empRaw !== "") parts.push(`emp${Number(normalizeDigits(empRaw.trim()))}`);
    if (statusRaw) parts.push(statusRaw);
    parts.push(`${t.jy}-${pad2(t.jm)}-${pad2(t.jd)}`);
    const filename = `${parts.join("-")}.csv`;
    return new Response(csv, {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${filename}"`,
        "cache-control": "no-store",
      },
    });
  }

  /* admin: accept or decline */
  const decideM = p.match(/^\/api\/requests\/(\d+)\/decide$/);
  if (decideM && method === "POST") {
    if (s.role !== "admin") return fail(403, "فقط مدیر می‌تواند درخواست‌ها را بررسی کند.");
    const id = Number(decideM[1]);
    const r = db
      .query(`SELECT r.*, e.name FROM requests r JOIN employees e ON e.id = r.employee_id WHERE r.id = ?`)
      .get(id);
    if (!r) return fail(404, "درخواست پیدا نشد.");
    const now = new Date().toISOString();

    /* admin: cancel an accepted vacation */
    if (body.action === "cancel") {
      if (r.status !== "accepted") return fail(409, "فقط مرخصی تأییدشده را می‌توان لغو کرد.");
      const reason = String(body.reason || "").trim().slice(0, 300) || "این مرخصی توسط مدیر لغو شد.";
      db.query("UPDATE requests SET status = 'canceled', reason = ?, decided_at = ? WHERE id = ?").run(reason, now, r.id);
      return json(buildState(s));
    }

    if (r.status !== "pending") return fail(409, "این درخواست قبلاً بررسی شده است.");

    if (body.action === "accept") {
      db.query("UPDATE requests SET status = 'accepted', reason = '', decided_at = ? WHERE id = ?").run(now, r.id);
      return json(buildState(s));
    }

    if (body.action === "decline") {
      const reason = String(body.reason || "").trim().slice(0, 300);
      db.query("UPDATE requests SET status = 'declined', reason = ?, decided_at = ? WHERE id = ?").run(reason, now, r.id);
      return json(buildState(s));
    }

    return fail(400, "عملیات نامعتبر است.");
  }

  /* admin: add employee */
  if (p === "/api/employees" && method === "POST") {
    if (s.role !== "admin") return fail(403, "دسترسی ندارید.");
    const name = String(body.name || "").trim().replace(/\s+/g, " ");
    const pin = normalizeDigits(String(body.pin || "").trim());
    if (name.length < 2 || name.length > 60) return fail(400, "نام باید بین ۲ تا ۶۰ نویسه باشد.");
    if (!/^\d{4,10}$/.test(pin)) return fail(400, "رمز باید ۴ تا ۱۰ رقم باشد.");
    if (db.query("SELECT id FROM employees WHERE name = ?").get(name)) return fail(409, "کارمندی با این نام وجود دارد.");
    const jyNow = J.today().jy;
    const defaultQuota = defaultQuotaForYear(jyNow, loadHolidayOverrides());
    let quotaDays = defaultQuota;
    if (body.quota !== undefined && body.quota !== null && String(body.quota).trim() !== "") {
      const qRaw = normalizeDigits(String(body.quota).trim());
      if (!/^\d{1,3}$/.test(qRaw) || Number(qRaw) > 366) return fail(400, "سهمیه باید عددی بین ۰ تا ۳۶۶ روز باشد.");
      quotaDays = Number(qRaw);
    }
    let usedBaseDays = 0;
    if (body.used_base !== undefined && body.used_base !== null && String(body.used_base).trim() !== "") {
      const uRaw = normalizeDigits(String(body.used_base).trim());
      if (!/^\d{1,3}$/.test(uRaw) || Number(uRaw) > 366) return fail(400, "روزهای مصرف‌شده باید عددی بین ۰ تا ۳۶۶ باشد.");
      usedBaseDays = Number(uRaw);
    }
    if (usedBaseDays > quotaDays) return fail(400, "روزهای مصرف‌شده نمی‌تواند بیشتر از سهمیه سال باشد.");
    const hash = await Bun.password.hash(pin);
    db.transaction(() => {
      const info = db.query("INSERT INTO employees (name, pin_hash, quota_days, used_days, created_at) VALUES (?, ?, ?, ?, ?)").run(
        name,
        hash,
        quotaDays,
        usedBaseDays,
        new Date().toISOString()
      );
      db.query("INSERT INTO employee_quotas (employee_id, year, quota_days, used_base_days) VALUES (?, ?, ?, ?)").run(
        info.lastInsertRowid,
        jyNow,
        quotaDays,
        usedBaseDays
      );
    })();
    return json(buildState(s), 201);
  }

  /* admin: set employee yearly quota and manual used-base days (per Jalali year) */
  const quotaM = p.match(/^\/api\/employees\/(\d+)\/quota$/);
  if (quotaM && method === "POST") {
    if (s.role !== "admin") return fail(403, "دسترسی ندارید.");
    const id = Number(quotaM[1]);
    const emp = db.query("SELECT id FROM employees WHERE id = ?").get(id);
    if (!emp) return fail(404, "کارمند پیدا نشد.");
    const jy = parseYear(body.year, J.today().jy);
    if (jy === null) return fail(400, "سال نامعتبر است.");
    const qRaw = normalizeDigits(String(body.quota ?? "").trim());
    const uRaw = normalizeDigits(String(body.used_base ?? body.used ?? "").trim());
    if (!/^\d{1,3}$/.test(qRaw) || Number(qRaw) > 366) return fail(400, "سهمیه باید عددی بین ۰ تا ۳۶۶ روز باشد.");
    if (!/^\d{1,3}$/.test(uRaw) || Number(uRaw) > 366) return fail(400, "روزهای مصرف‌شده باید عددی بین ۰ تا ۳۶۶ باشد.");
    db.query(
      "INSERT INTO employee_quotas (employee_id, year, quota_days, used_base_days) VALUES (?, ?, ?, ?) " +
        "ON CONFLICT(employee_id, year) DO UPDATE SET quota_days = excluded.quota_days, used_base_days = excluded.used_base_days"
    ).run(id, jy, Number(qRaw), Number(uRaw));
    db.query("UPDATE sessions SET quota_year = ? WHERE token = ?").run(jy, s.token);
    return json(buildState(s, jy));
  }

  /* admin: set or remove an employee photo (small data URL, e.g. image/jpeg) */
  const photoM = p.match(/^\/api\/employees\/(\d+)\/photo$/);
  if (photoM && method === "POST") {
    if (s.role !== "admin") return fail(403, "دسترسی ندارید.");
    const id = Number(photoM[1]);
    const emp = db.query("SELECT id FROM employees WHERE id = ?").get(id);
    if (!emp) return fail(404, "کارمند پیدا نشد.");
    const photo = String(body.photo || "");
    if (photo === "") {
      db.query("UPDATE employees SET photo = '' WHERE id = ?").run(id);
      return json(buildState(s));
    }
    const m = photo.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return fail(400, "فقط عکس PNG، JPG یا WebP مجاز است.");
    const size = Buffer.from(m[2], "base64").length;
    if (size > 400 * 1024) return fail(400, "حجم عکس باید کمتر از ۴۰۰ کیلوبایت باشد.");
    db.query("UPDATE employees SET photo = ? WHERE id = ?").run(photo, id);
    return json(buildState(s));
  }

  /* admin: mark a day as holiday or as a working day */
  if (p === "/api/holidays/toggle" && method === "POST") {
    if (s.role !== "admin") return fail(403, "دسترسی ندارید.");
    const day = String(body.day || "");
    if (!isValidISODate(day)) return fail(400, "تاریخ نامعتبر است.");
    const overrides = loadHolidayOverrides();
    const fallback = !!OFFICIAL_HOLIDAYS[day] || J.isHoliday(day);
    const current = overrides.has(day) ? overrides.get(day) : fallback;
    const next = !current;
    if (next === fallback) db.query("DELETE FROM holiday_overrides WHERE day = ?").run(day);
    else
      db.query("INSERT INTO holiday_overrides (day, is_holiday) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET is_holiday = excluded.is_holiday").run(
        day,
        next ? 1 : 0
      );
    return json(buildState(s));
  }

  /* admin: reset employee PIN */
  const pinM = p.match(/^\/api\/employees\/(\d+)\/pin$/);
  if (pinM && method === "POST") {
    if (s.role !== "admin") return fail(403, "دسترسی ندارید.");
    const id = Number(pinM[1]);
    const pin = normalizeDigits(String(body.pin || "").trim());
    if (!/^\d{4,10}$/.test(pin)) return fail(400, "رمز باید ۴ تا ۱۰ رقم باشد.");
    const emp = db.query("SELECT id FROM employees WHERE id = ?").get(id);
    if (!emp) return fail(404, "کارمند پیدا نشد.");
    const hash = await Bun.password.hash(pin);
    db.query("UPDATE employees SET pin_hash = ? WHERE id = ?").run(hash, id);
    db.query("DELETE FROM sessions WHERE employee_id = ? AND token <> ?").run(id, s.token);
    return json(buildState(s));
  }

  /* admin: delete employee (and their requests) */
  const empM = p.match(/^\/api\/employees\/(\d+)$/);
  if (empM && method === "DELETE") {
    if (s.role !== "admin") return fail(403, "دسترسی ندارید.");
    const id = Number(empM[1]);
    const emp = db.query("SELECT id FROM employees WHERE id = ?").get(id);
    if (!emp) return fail(404, "کارمند پیدا نشد.");
    db.transaction(() => {
      db.query("DELETE FROM sessions WHERE employee_id = ?").run(id);
      db.query("DELETE FROM employees WHERE id = ?").run(id);
    })();
    return json(buildState(s));
  }

  return fail(404, "مسیر پیدا نشد.");
}

/* ---------- server ---------- */

const server = Bun.serve({
  port: PORT,
  hostname: HOST,
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        return await handleApi(req, url);
      } catch (e) {
        console.error(e);
        return fail(500, "خطای داخلی سرور.");
      }
    }
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
    const rel = url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname).replace(/^\/+/, "");
    const filePath = path.resolve(PUBLIC_DIR, rel);
    if (!filePath.startsWith(PUBLIC_DIR + path.sep)) return new Response("Not found", { status: 404 });
    const f = Bun.file(filePath);
    if (!(await f.exists())) return new Response("Not found", { status: 404 });
    const res = new Response(f);
    res.headers.set("cache-control", "no-cache");
    return res;
  },
});

console.log(`Vacation app is running at http://${HOST}:${server.port}`);
console.log(`  Admin panel: open the site and choose the "مدیر" tab. Password: ${ADMIN_PASSWORD}${process.env.ADMIN_PASSWORD ? "" : " (default — set ADMIN_PASSWORD to change)"}`);
