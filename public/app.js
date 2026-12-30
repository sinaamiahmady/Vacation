(function () {
  "use strict";

  const J = window.Jalali;
  const app = document.getElementById("app");
  const WD_SHORT = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

  const state = {
    data: null,
    view: null, // { jy, jm }
    sel: { start: null, end: null }, // ISO strings; end === null means "picking end"
    note: "",
    loginTab: "employee",
    loginNames: [],
    loginName: "",
    loginError: "",
    flash: null,
    declineId: null,
    pinEditId: null,
    quotaEditId: null,
    pinSelfOpen: false,
    busy: false,
    addEmpOpen: false,
    addEmpError: "",
    report: { year: "", employee_id: "", status: "" },
    adminYear: "",
    empSel: null, // { id, name } — employee whose vacations are marked blue in the calendar
  };

  /* ---------- helpers ---------- */

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function longDate(iso) {
    const j = J.fromISO(iso);
    return `${J.toFa(j.jd)} ${J.MONTHS[j.jm - 1]} ${J.toFa(j.jy)}`;
  }
  /* Holiday info for a day. Default: Thursdays, Fridays and official holidays are holidays.
     The admin can change any day; changed days are stored in d.holidays.overrides. */
  function holidayOf(d, iso) {
    const h = (d && d.holidays) || { official: {}, overrides: {} };
    const j = J.fromISO(iso);
    const wd = J.weekdayIndex(j.jy, j.jm, j.jd);
    const weekend = wd === 5 || wd === 6;
    const official = !!h.official[iso];
    const fallback = weekend || official;
    const manual = Object.prototype.hasOwnProperty.call(h.overrides, iso);
    const holiday = manual ? !!h.overrides[iso] : fallback;
    return { holiday, manual, title: official ? h.official[iso] : "" };
  }
  function dayCount(d, a, b) {
    let n = 0;
    const last = J.dayNumber(b);
    for (let i = J.dayNumber(a); i <= last; i++) {
      if (!holidayOf(d, J.fromDayNumber(i)).holiday) n++;
    }
    return n;
  }
  function rangeText(r) {
    return r.start === r.end ? longDate(r.start) : `${longDate(r.start)} تا ${longDate(r.end)}`;
  }
  function fmtDateTime(ts) {
    if (!ts) return "";
    const d = new Date(ts);
    const j = J.toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    return `${J.toFa(j.jy)}/${J.toFa(pad(j.jm))}/${J.toFa(pad(j.jd))} ${J.toFa(pad(d.getHours()))}:${J.toFa(pad(d.getMinutes()))}`;
  }
  function flash(type, text) { state.flash = { type, text: esc(text) }; }

  function celebrate() {
    const root = document.createElement("div");
    root.className = "confetti";
    const colors = ["#14b8b5", "#f59e0b", "#34d399", "#60a5fa", "#fb7185", "#fcd34d"];
    for (let i = 0; i < 28; i++) {
      const p = document.createElement("i");
      const size = 6 + Math.random() * 8;
      p.style.left = (20 + Math.random() * 60) + "%";
      p.style.background = colors[i % colors.length];
      p.style.width = size + "px";
      p.style.height = (size * (0.6 + Math.random())) + "px";
      p.style.animationDelay = (Math.random() * 0.2) + "s";
      p.style.animationDuration = (0.9 + Math.random() * 0.7) + "s";
      p.style.transform = `rotate(${Math.random() * 360}deg)`;
      root.appendChild(p);
    }
    document.body.appendChild(root);
    setTimeout(() => root.remove(), 1600);
  }
  function funnyStamp() {
    const el = document.createElement("div");
    el.className = "fun-stamp";
    el.innerHTML = `<div class="fun-stamp-inner">✅ تأیید شد!<small>برو حال کن 😎</small></div>`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1700);
  }
  function popBeachUmbrella(dayIso) {
    if (!dayIso) return;
    // show on the selected day (or first visible day of that range if month changed)
    let cell = document.querySelector(`.day[data-day="${dayIso}"]`);
    if (!cell) {
      const cells = [...document.querySelectorAll(".day[data-day]")];
      cell = cells.find((c) => c.dataset.day >= dayIso) || null;
    }
    if (!cell) return;
    const umbrella = document.createElement("span");
    umbrella.className = "beach-umbrella";
    umbrella.textContent = "🏖️";
    cell.appendChild(umbrella);
    setTimeout(() => umbrella.remove(), 1800);
  }

  function walkingMonkey() {
    const wrap = document.createElement("div");
    wrap.className = "walk-monkey";
    wrap.innerHTML = `
      <div class="walk-monkey-bob">
        <div class="walk-shadow"></div>
        <div class="walk-monkey-figure">
          <div class="walk-tail"></div>
          <div class="walk-leg l1"><span class="walk-foot"></span></div>
          <div class="walk-leg l2"><span class="walk-foot"></span></div>
          <div class="walk-body"><div class="walk-belly"></div></div>
          <div class="walk-arm a1"><span class="walk-hand"></span></div>
          <div class="walk-arm a2"><span class="walk-hand"></span></div>
          <div class="walk-head">
            <span class="walk-ear left"><span></span></span>
            <span class="walk-ear right"><span></span></span>
            <span class="walk-face">
              <span class="walk-eye left"></span>
              <span class="walk-eye right"></span>
              <span class="walk-blush left"></span>
              <span class="walk-blush right"></span>
              <span class="walk-nose"></span>
              <span class="walk-mouth"></span>
            </span>
          </div>
        </div>
        <div class="walk-suitcase-wrap">
          <span class="walk-strap"></span>
          <span class="walk-suitcase">🧳</span>
        </div>
        <div class="walk-dust"><span></span><span></span><span></span></div>
      </div>`;
    document.body.appendChild(wrap);
    const logo = document.querySelector(".logo-btn");
    if (logo) { logo.classList.remove("logo-party"); void logo.offsetWidth; logo.classList.add("logo-party"); }
    return new Promise((resolve) => {
      let done = false;
      const finish = () => { if (done) return; done = true; wrap.remove(); resolve(); };
      wrap.addEventListener("animationend", finish, { once: true });
      setTimeout(finish, 2800);
    });
  }
  function errText(res) { return (res && res.data && res.data.error) || "خطای غیرمنتظره رخ داد."; }
  function badge(status) {
    const map = { pending: ["در انتظار", "amber"], accepted: ["تأیید شده", "green"], declined: ["رد شده", "red"], canceled: ["لغو شده", "gray"] };
    const [t, c] = map[status] || [status, "gray"];
    return `<span class="badge ${c}">${t}</span>`;
  }
  function todayISO() { const t = J.today(); return J.toISO(t.jy, t.jm, t.jd); }
  function seasonMeta(jm) {
    if (jm <= 3) return { key: "spring", icon: ["🌸","🌼","🌿"][jm-1], side: ["🌱","🌷","🌸"][jm-1], label: "بهار" };
    if (jm <= 6) return { key: "summer", icon: ["☀️","🏖️","🌾"][jm-4], side: ["🌴","🍉","🌻"][jm-4], label: "تابستان" };
    if (jm <= 9) return { key: "autumn", icon: ["🍂","🍁","🌧️"][jm-7], side: ["🍃","🎈","☔"][jm-7], label: "پاییز" };
    return { key: "winter", icon: ["❄️","⛄","🌱"][jm-10], side: ["☕","🧣","🌤️"][jm-10], label: "زمستان" };
  }
  function overlapsAccepted(d, start, end) {
    return d.accepted.some((r) => r.start <= end && r.end >= start);
  }
  /* Accepted vacations that are not over yet (end day is today or later). */
  function currentAccepted(d) {
    const today = todayISO();
    return d.accepted.filter((r) => r.end >= today);
  }
  function allRequests(d) {
    return [...d.pending, ...d.accepted, ...d.declined, ...d.canceled];
  }
  const STATUS_FA = { pending: "در انتظار", accepted: "تأیید شده", declined: "رد شده", canceled: "لغو شده" };
  function reportFiltered(d) {
    const f = state.report;
    const rows = allRequests(d);
    const years = new Set();
    for (const r of rows) {
      const y1 = J.fromISO(r.start).jy;
      const y2 = J.fromISO(r.end).jy;
      for (let y = y1; y <= y2; y++) years.add(y);
    }
    years.add(J.today().jy);
    const yearList = [...years].sort((a, b) => b - a);
    const list = rows.filter((r) => {
      if (f.employee_id && String(r.employee_id) !== String(f.employee_id)) return false;
      if (f.status && r.status !== f.status) return false;
      if (f.year) {
        const jy = Number(f.year);
        const a = J.toISO(jy, 1, 1);
        const b = J.toISO(jy, 12, J.monthLength(jy, 12));
        if (r.start > b || r.end < a) return false;
      }
      return true;
    }).sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.id - b.id));
    return { rows: list, years: yearList };
  }
  /* Days of request r. When a year filter is active, only days inside that Jalali year count. */
  function reportDays(d, r) {
    let a = r.start, b = r.end;
    if (state.report.year) {
      const jy = Number(state.report.year);
      const ys = J.toISO(jy, 1, 1);
      const ye = J.toISO(jy, 12, J.monthLength(jy, 12));
      if (a < ys) a = ys;
      if (b > ye) b = ye;
    }
    return a > b ? 0 : dayCount(d, a, b);
  }
  /* Day of request r that fall inside Jalali year jy. */
  function daysInYear(d, r, jy) {
    const ys = J.toISO(jy, 1, 1);
    const ye = J.toISO(jy, 12, J.monthLength(jy, 12));
    const a = r.start > ys ? r.start : ys;
    const b = r.end < ye ? r.end : ye;
    return a > b ? 0 : dayCount(d, a, b);
  }
  function photoOf(d, id) {
    return (d && d.photos && d.photos[id]) || "";
  }
  function avatar(d, id, name, extra) {
    const cls = "avatar" + (extra ? " " + extra : "");
    const p = photoOf(d, id);
    if (p) return `<img class="${cls}" src="${p}" alt="">`;
    const ch = String(name || "?").trim().charAt(0) || "?";
    return `<span class="${cls} avatar-ph" aria-hidden="true">${esc(ch)}</span>`;
  }
  function empBtn(d, id, name) {
    const active = state.empSel && String(state.empSel.id) === String(id);
    return `<button class="link-btn emp-link${active ? " active" : ""}" type="button" data-action="pick-employee" data-id="${id}" data-name="${esc(name)}">${avatar(d, id, name)}<span>${esc(name)}</span></button>`;
  }
  function requestsOfEmployee(d, id) {
    return d.accepted.filter((r) => String(r.employee_id) === String(id));
  }
  function reportExportHref() {
    const f = state.report;
    const qs = new URLSearchParams();
    if (f.year) qs.set("year", f.year);
    if (f.employee_id) qs.set("employee_id", f.employee_id);
    if (f.status) qs.set("status", f.status);
    const q = qs.toString();
    return "/api/export.csv" + (q ? "?" + q : "");
  }

  async function api(method, path, body) {
    state.busy = true;
    try {
      const res = await fetch(path, {
        method,
        headers: body ? { "content-type": "application/json" } : {},
        body: body ? JSON.stringify(body) : undefined,
      });
      let data = null;
      try { data = await res.json(); } catch {}
      if (res.status === 401 && path !== "/api/login" && path !== "/api/admin/login") {
        state.data = null;
        state.flash = null;
        render();
      }
      return { ok: res.ok, status: res.status, data };
    } catch {
      return { ok: false, status: 0, data: { error: "ارتباط با سرور برقرار نشد." } };
    } finally {
      state.busy = false;
    }
  }

  /* ---------- calendar ---------- */

  function buildMarks(data) {
    const marks = new Map();
    const add = (iso, kind, label) => {
      let arr = marks.get(iso);
      if (!arr) { arr = []; marks.set(iso, arr); }
      arr.push({ kind, label });
    };
    const eachRange = (start, end, fn) => {
      const a = J.dayNumber(start), b = J.dayNumber(end);
      for (let n = a; n <= b; n++) fn(J.fromDayNumber(n));
    };
    for (const r of data.accepted) eachRange(r.start, r.end, (iso) => add(iso, "accepted", `تأییدشده: ${r.name}`));
    if (data.role === "employee") {
      for (const r of data.mine) if (r.status === "pending") eachRange(r.start, r.end, (iso) => add(iso, "pending", "در انتظار تأیید: شما"));
      for (const r of data.mine) if (r.status === "declined") eachRange(r.start, r.end, (iso) => add(iso, "declined", "رد شده: شما"));
    } else {
      for (const r of data.pending) eachRange(r.start, r.end, (iso) => add(iso, "pending", `در انتظار: ${r.name}`));
    }
    return marks;
  }

  function renderCalendar(data) {
    const { jy, jm } = state.view;
    const today = todayISO();
    const len = J.monthLength(jy, jm);
    const first = J.weekdayIndex(jy, jm, 1);
    const isAdmin = data.role !== "employee";
    const marks = buildMarks(data);
    const empSel = state.empSel && state.empSel.id != null
      ? { id: state.empSel.id, name: state.empSel.name }
      : null;
    const empDays = new Set();
    if (empSel) {
      for (const r of requestsOfEmployee(data, empSel.id)) {
        const a = J.dayNumber(r.start), b = J.dayNumber(r.end);
        for (let n = a; n <= b; n++) empDays.add(J.fromDayNumber(n));
      }
    }
    /* photos of accepted vacations per day (only the selected employee when one is picked) */
    const acceptedByDay = new Map();
    for (const r of data.accepted) {
      if (empSel && String(r.employee_id) !== String(empSel.id)) continue;
      const a = J.dayNumber(r.start), b = J.dayNumber(r.end);
      for (let n = a; n <= b; n++) {
        const iso = J.fromDayNumber(n);
        let arr = acceptedByDay.get(iso);
        if (!arr) { arr = []; acceptedByDay.set(iso, arr); }
        if (!arr.some((x) => String(x.id) === String(r.employee_id))) arr.push({ id: r.employee_id, name: r.name });
      }
    }
    const selStart = state.sel.start;
    const selEnd = state.sel.end || state.sel.start;

    const monthSeason = seasonMeta(jm);
    let html = `<div class="cal-head">
      <button class="icon-btn" type="button" data-action="nav" data-nav="prev" aria-label="ماه قبل" title="ماه قبل">→</button>
      <div class="cal-title"><span class="cal-season-icon" aria-hidden="true">${monthSeason.icon}</span><span>${J.MONTHS[jm - 1]} ${J.toFa(jy)}</span><span class="cal-season-icon palm" aria-hidden="true">${monthSeason.side}</span></div>
      <button class="icon-btn" type="button" data-action="nav" data-nav="next" aria-label="ماه بعد" title="ماه بعد">←</button>
      <button class="btn ghost small" type="button" data-action="nav" data-nav="today">امروز</button>
    </div>
    ${empSel ? `<div class="emp-banner"><span>مرخصی‌های <b>${esc(empSel.name)}</b> با رنگ آبی مشخص شده است.</span><button class="btn ghost small" type="button" data-action="clear-emp">نمایش همه</button></div>` : ""}
    <div class="cal-grid">`;
    for (let i = 0; i < 7; i++) html += `<div class="cal-wd" title="${J.WEEKDAYS[i]}">${WD_SHORT[i]}</div>`;
    for (let i = 0; i < first; i++) html += `<div class="day empty"></div>`;

    for (let day = 1; day <= len; day++) {
      const iso = J.toISO(jy, jm, day);
      const wd = J.weekdayIndex(jy, jm, day);
      const mk = marks.get(iso) || [];
      const hasAccepted = mk.some((m) => m.kind === "accepted");
      const hasPending = mk.some((m) => m.kind === "pending");
      const hasDeclined = mk.some((m) => m.kind === "declined");
      const hol = holidayOf(data, iso);
      const isPast = iso < today;
      const isHoliday = hol.holiday;
      const inSel = !!(selStart && iso >= selStart && iso <= selEnd);

      const cls = ["day"];
      if (isHoliday) cls.push("holiday");
      if (isPast) cls.push("past");
      if (hasAccepted) cls.push("accepted");
      else if (hasPending) cls.push("pending");
      else if (hasDeclined) cls.push("declined");
      if (empDays.has(iso)) cls.push("emp-mark");
      if (iso === today) cls.push("today");
      if (inSel) cls.push("in-sel");
      if (iso === state.sel.start) cls.push("sel-start");
      if (state.sel.end && iso === state.sel.end) cls.push("sel-end");

      const tip = [`${J.WEEKDAYS[wd]} ${longDate(iso)}`];
      if (isHoliday) tip.push(hol.title ? `${hol.title} — تعطیل` : "تعطیل");
      else if (hol.manual) tip.push("روز کاری (دستی)");
      for (const m of mk) tip.push(m.label);
      if (empSel && empDays.has(iso)) tip.push(`مرخصی ${empSel.name}`);

      const avs = acceptedByDay.get(iso) || [];
      const avHtml = avs.length
        ? `<span class="day-avs">${avs.slice(0, 3).map((x) => avatar(data, x.id, x.name, "day-av")).join("")}${avs.length > 3 ? `<span class="avatar day-av day-av-more">+${J.toFa(avs.length - 3)}</span>` : ""}</span>`
        : "";
      if (isAdmin) {
        tip.push("برای تعطیل یا کاری کردن کلیک کنید");
        html += `<button type="button" class="${cls.join(" ")}" data-action="toggle-holiday" data-day="${iso}" title="${esc(tip.join(" | "))}">${avHtml}${J.toFa(day)}</button>`;
      } else {
        const disabled = isPast || isHoliday;
        html += `<button type="button" class="${cls.join(" ")}" data-action="day" data-day="${iso}" title="${esc(tip.join(" | "))}" ${disabled ? "disabled" : ""}>${avHtml}${J.toFa(day)}</button>`;
      }
    }
    html += `</div>`;

    html += `<div class="legend">
      <span><i class="dot green"></i>تأییدشده</span>
      ${empSel ? `<span><i class="dot blue"></i>مرخصی ${esc(empSel.name)}</span>` : ""}
      <span><i class="dot amber"></i>${isAdmin ? "در انتظار بررسی" : "در انتظار تأیید شما"}</span>
      ${isAdmin ? "" : `<span><i class="dot red"></i>رد شده (شما)</span><span><i class="dot indigo"></i>انتخاب شما</span>`}
    </div>`;
    if (isAdmin) html += `<div class="muted small holiday-hint">برای تعطیل یا کاری کردن هر روز، روی آن در تقویم کلیک کنید.</div>`;
    return html;
  }

  function selectionInfo(d) {
    const s = state.sel.start, e = state.sel.end;
    if (!s) return `<span class="muted">روزی را از تقویم انتخاب کنید. برای چند روز، اول روز شروع و بعد روز پایان را انتخاب کنید.</span>`;
    const clear = `<button class="btn ghost small" type="button" data-action="clear-selection">پاک کردن</button>`;
    if (!e) return `<span><b>${longDate(s)}</b> <span class="muted">(یک روز) — برای چند روز، روز پایان را هم انتخاب کنید.</span>${clear}</span>`;
    return `<span>از <b>${longDate(s)}</b> تا <b>${longDate(e)}</b> <span class="muted">(${J.toFa(dayCount(d, s, e))} روز)</span>${clear}</span>`;
  }

  function pickDay(iso) {
    const d = state.data;
    if (!d) return;
    // holidays/past days are not selectable by employees
    if (iso < todayISO()) return;
    if (holidayOf(d, iso).holiday) { flash("error", "این روز تعطیل است و قابل انتخاب نیست."); render(); return; }
    const { start, end } = state.sel;
    if (!start || end !== null) {
      state.sel = { start: iso, end: null };
    } else if (iso < start) {
      state.sel = { start: iso, end: null };
    } else {
      state.sel = { start, end: iso };
    }
    state.flash = null;
    render();
  }

  /* ---------- employee view ---------- */

  function renderEmployeeSide(d) {
    const canSubmit = !!state.sel.start && !state.busy;
    const q = d.quota;
    const total = q.total || 1;
    const pct = Math.max(0, Math.min(100, Math.round((q.remaining / total) * 100)));
    const mood = q.remaining === 0 ? "سهمیه امسال تمام شده." : q.remaining <= 3 ? "کم مونده، هوشمندانه خرجش کن 😉" : "وقت یک استراحت خوبه 🌿";
    let html = "";
    if (state.pinSelfOpen) {
      html += `<section class="card">
        <h2>تغییر رمز ورود</h2>
        <form data-form="pin-self" class="login-form">
          <label class="field">رمز فعلی<input name="current_pin" type="password" inputmode="numeric" autocomplete="current-password" required></label>
          <label class="field">رمز جدید (۴ تا ۱۰ رقم)<input name="new_pin" type="password" inputmode="numeric" autocomplete="new-password" required></label>
          <label class="field">تکرار رمز جدید<input name="confirm_pin" type="password" inputmode="numeric" autocomplete="new-password" required></label>
          <div class="row">
            <button class="btn primary small" type="submit">ذخیره رمز جدید</button>
            <button class="btn ghost small" type="button" data-action="pin-self-cancel">انصراف</button>
          </div>
        </form>
      </section>`;
    }
    html += `<section class="card">
      <h2>✨ درخواست مرخصی جدید</h2>
      <div class="quota-box">
        <div class="quota-line"><b>سهمیه مرخصی سال ${J.toFa(q.year)}</b>
          <span class="badge ${q.remaining === 0 ? "red" : "green"}">باقی‌مانده: ${J.toFa(q.remaining)} روز</span>
        </div>
        <div class="quota-meter" aria-hidden="true"><div class="quota-meter-fill ${q.remaining <= 3 ? "low" : ""}" style="width:${pct}%"></div></div>
        <div class="quota-note">${mood}</div>
        <div class="muted small">سهمیه: ${J.toFa(q.total)} روز · مصرف‌شده دستی: ${J.toFa(q.used_base || 0)} روز · تأییدشده در سیستم: ${J.toFa(q.accepted_days || 0)} روز</div>
        ${q.pending_days ? `<div class="muted small">در انتظار بررسی (رزرو موقت): ${J.toFa(q.pending_days)} روز</div>` : ""}
      </div>
      <div class="range-box">${selectionInfo(d)}</div>
      ${state.sel.start && overlapsAccepted(d, state.sel.start, state.sel.end || state.sel.start)
        ? `<div class="warn">این تاریخ‌ها با مرخصی تأییدشده هم‌پوشانی دارد. ممکن است این مرخصی تأیید نشود.</div>`
        : ""}
      <label class="field">توضیح (اختیاری)
        <textarea id="note-input" rows="2" maxlength="500" placeholder="مثلاً: سفر خانوادگی">${esc(state.note)}</textarea>
      </label>
      <button class="btn primary block" type="button" data-action="submit-request" ${canSubmit ? "" : "disabled"}>ثبت درخواست</button>
    </section>`;

    html += `<section class="card"><h2>درخواست‌های من</h2>`;
    if (!d.mine.length) {
      html += `<div class="empty-state"><div class="empty-icon">🗓️</div><div>هنوز درخواستی ثبت نکرده‌اید.</div><div class="muted small">یک روز از تقویم انتخاب کن و اولین مرخصیت رو بساز.</div></div>`;
    } else {
      html += `<ul class="list">`;
      for (const r of d.mine) {
        html += `<li class="item">
          <div class="item-top"><b>${rangeText(r)}</b> ${badge(r.status)}</div>
          <div class="muted small">${J.toFa(dayCount(d, r.start, r.end))} روز · ثبت: ${fmtDateTime(r.created_at)}</div>
          ${r.note ? `<div class="note">${esc(r.note)}</div>` : ""}
          ${r.status === "pending" && overlapsAccepted(d, r.start, r.end) ? `<div class="warn">ممکن است این مرخصی تأیید نشود.</div>` : ""}
          ${(r.status === "declined" || r.status === "canceled") && r.reason ? `<div class="reason">${r.status === "declined" ? "دلیل" : "توضیح"}: ${esc(r.reason)}</div>` : ""}
          ${r.status === "pending" ? `<div class="row"><button class="btn ghost small danger" type="button" data-action="cancel-request" data-id="${r.id}">لغو درخواست</button></div>` : ""}
        </li>`;
      }
      html += `</ul>`;
    }
    html += `</section>`;

    const accList = currentAccepted(d);
    html += `<section class="card"><h2>مرخصی‌های تأییدشده</h2>`;
    if (!accList.length) {
      html += `<div class="empty-state"><div class="empty-icon">🏖️</div><div>هنوز مرخصی تأییدشده‌ای وجود ندارد.</div></div>`;
    } else {
      html += `<ul class="list">`;
      for (const r of accList) {
        html += `<li class="item accepted-item">
          <div class="item-top"><b>${rangeText(r)}</b> ${badge("accepted")}</div>
          <div class="who">${empBtn(d, r.employee_id, r.name)} <span class="muted small">· ${J.toFa(dayCount(d, r.start, r.end))} روز</span></div>
        </li>`;
      }
      html += `</ul>`;
    }
    html += `</section>`;
    return html;
  }

  /* ---------- admin report ---------- */

  function renderReport(d) {
    const f = state.report;
    const { rows, years } = reportFiltered(d);
    const totalDays = rows.reduce((sum, r) => sum + reportDays(d, r), 0);
    const yearOpts = [`<option value="">همه سال‌ها</option>`]
      .concat(years.map((y) => `<option value="${y}" ${String(y) === f.year ? "selected" : ""}>${J.toFa(y)}</option>`))
      .join("");
    const empOpts = [`<option value="">همه کارمندان</option>`]
      .concat(d.employees.map((e) => `<option value="${e.id}" ${String(e.id) === String(f.employee_id) ? "selected" : ""}>${esc(e.name)}</option>`))
      .join("");
    const statusOpts = [`<option value="">همه وضعیت‌ها</option>`]
      .concat(Object.entries(STATUS_FA).map(([k, v]) => `<option value="${k}" ${k === f.status ? "selected" : ""}>${v}</option>`))
      .join("");

    let html = `<section class="card">
      <h2>گزارش مرخصی‌ها <span class="count">${J.toFa(rows.length)} درخواست · ${J.toFa(totalDays)} روز کاری</span></h2>
      <div class="report-filters">
        <label class="field">سال<select data-report="year">${yearOpts}</select></label>
        <label class="field">کارمند<select data-report="employee_id">${empOpts}</select></label>
        <label class="field">وضعیت<select data-report="status">${statusOpts}</select></label>
        <a class="btn primary small" href="${reportExportHref()}">خروجی اکسل (CSV)</a>
      </div>`;
    if (!rows.length) {
      html += `<p class="muted">درخواستی با این فیلترها وجود ندارد.</p>`;
    } else {
      html += `<div class="report-scroll"><table class="report-table">
        <thead><tr><th>کارمند</th><th>از</th><th>تا</th><th>روز</th><th>وضعیت</th><th>توضیح</th></tr></thead><tbody>`;
      for (const r of rows) {
        const note = [r.note, r.reason ? `${r.status === "declined" ? "دلیل" : r.status === "canceled" ? "توضیح" : ""}: ${r.reason}` : ""].filter(Boolean).join(" | ");
        html += `<tr>
          <td>${empBtn(d, r.employee_id, r.name)}</td>
          <td>${longDate(r.start)}</td>
          <td>${longDate(r.end)}</td>
          <td>${J.toFa(reportDays(d, r))}</td>
          <td>${badge(r.status)}</td>
          <td class="rnote">${esc(note)}</td>
        </tr>`;
      }
      html += `</tbody></table></div>`;
    }
    html += `</section>`;
    return html;
  }

  /* ---------- employee report ---------- */

  function employeeReportYears(d) {
    const set = new Set([J.today().jy]);
    for (const r of d.mine) {
      const y1 = J.fromISO(r.start).jy;
      const y2 = J.fromISO(r.end).jy;
      for (let y = y1; y <= y2; y++) set.add(y);
    }
    return [...set].sort((a, b) => b - a);
  }

  function renderEmployeeReport(d) {
    const years = employeeReportYears(d);
    const fYear = String(state.report.year || "");
    const q = d.quota;

    const summary = years.map((jy) => {
      const ys = J.toISO(jy, 1, 1);
      const ye = J.toISO(jy, 12, J.monthLength(jy, 12));
      const list = d.mine.filter((r) => r.start <= ye && r.end >= ys);
      let acc = 0, pend = 0, other = 0;
      for (const r of list) {
        const n = daysInYear(d, r, jy);
        if (r.status === "accepted") acc += n;
        else if (r.status === "pending") pend += n;
        else other += n;
      }
      return { jy, count: list.length, acc, pend, other };
    });

    const yearOpts = [`<option value="">همه سال‌ها</option>`]
      .concat(years.map((y) => `<option value="${y}" ${String(y) === fYear ? "selected" : ""}>${J.toFa(y)}</option>`))
      .join("");

    let detail = d.mine.slice();
    if (fYear) {
      const jy = Number(fYear);
      const ys = J.toISO(jy, 1, 1);
      const ye = J.toISO(jy, 12, J.monthLength(jy, 12));
      detail = detail.filter((r) => r.start <= ye && r.end >= ys);
    }
    detail.sort((a, b) => (a.start < b.start ? 1 : a.start > b.start ? -1 : b.id - a.id));

    let html = `<section class="card">
      <h2>گزارش مرخصی من <span class="count">${J.toFa(d.mine.length)} درخواست</span></h2>
      <div class="report-filters">
        <label class="field">سال<select data-report="year">${yearOpts}</select></label>
      </div>
      <h3 class="report-sub">خلاصه سهمیه (تنظیم مدیر)</h3>
      <div class="quota-box" style="margin-bottom:10px">
        <div class="quota-line"><b>سال ${J.toFa(q.year)}</b><span class="badge ${q.remaining === 0 ? "red" : "green"}">باقی‌مانده: ${J.toFa(q.remaining)} روز</span></div>
        <div class="muted small">سهمیه سالانه: ${J.toFa(q.total)} روز · مصرف‌شده دستی: ${J.toFa(q.used_base || 0)} روز · تأییدشده در سیستم: ${J.toFa(q.accepted_days || 0)} روز · باقی‌مانده: ${J.toFa(q.remaining)} روز</div>
      </div>
      <div class="muted small" style="margin-bottom:10px">باقی‌مانده = سهمیه سال − (مصرف‌شده دستی + مرخصی‌های تأییدشده در سیستم). درخواست‌های در انتظار برای جلوگیری از رزرو بیش‌ازحد هم بررسی می‌شوند.</div>
      <h3 class="report-sub">درخواست‌های ثبت‌شده در سیستم</h3>
      <div class="report-scroll"><table class="report-table">
        <thead><tr><th>سال</th><th>تأییدشده</th><th>در انتظار</th><th>رد/لغو</th><th>تعداد درخواست</th></tr></thead><tbody>`;
    for (const sRow of summary) {
      html += `<tr>
        <td>${J.toFa(sRow.jy)}</td>
        <td>${J.toFa(sRow.acc)} روز</td>
        <td>${J.toFa(sRow.pend)} روز</td>
        <td>${J.toFa(sRow.other)} روز</td>
        <td>${J.toFa(sRow.count)}</td>
      </tr>`;
    }
    html += `</tbody></table></div>
      <div class="muted small">این جدول فقط درخواست‌هایی را نشان می‌دهد که در سیستم ثبت شده‌اند. تعطیل‌ها شمرده نمی‌شوند.</div>
      <h3 class="report-sub">جزئیات درخواست‌ها</h3>`;
    if (!detail.length) {
      html += `<p class="muted">درخواستی در این سال وجود ندارد.</p>`;
    } else {
      html += `<div class="report-scroll"><table class="report-table">
        <thead><tr><th>از</th><th>تا</th><th>روز</th><th>وضعیت</th><th>توضیح</th></tr></thead><tbody>`;
      for (const r of detail) {
        const note = [r.note, r.reason ? `${r.status === "declined" ? "دلیل" : r.status === "canceled" ? "توضیح" : ""}: ${r.reason}` : ""].filter(Boolean).join(" | ");
        const days = fYear ? daysInYear(d, r, Number(fYear)) : dayCount(d, r.start, r.end);
        html += `<tr>
          <td>${longDate(r.start)}</td>
          <td>${longDate(r.end)}</td>
          <td>${J.toFa(days)}</td>
          <td>${badge(r.status)}</td>
          <td class="rnote">${esc(note)}</td>
        </tr>`;
      }
      html += `</tbody></table></div>`;
    }
    html += `</section>`;
    return html;
  }

  /* ---------- admin view ---------- */

  function renderAdminSide(d) {
    let html = `<section class="card"><h2>درخواست‌های در انتظار <span class="count">${J.toFa(d.pending.length)}</span></h2>`;
    if (!d.pending.length) {
      html += `<div class="empty-state compact"><div class="empty-icon">✅</div><div>همه چیز رسیدگی شده. درخواست جدیدی نیست.</div></div>`;
    } else {
      html += `<ul class="list">`;
      for (const r of d.pending) {
        const eq = d.employees.find((e) => e.id === r.employee_id);
        html += `<li class="item">
          <div class="item-top"><b>${empBtn(d, r.employee_id, r.name)}</b> <span class="muted small">#${r.id}</span></div>
          <div class="range"><b>${rangeText(r)}</b> <span class="muted small">· ${J.toFa(dayCount(d, r.start, r.end))} روز</span></div>
          <div class="muted small">ثبت: ${fmtDateTime(r.created_at)}</div>
          ${eq ? `<div class="muted small">سهمیه سال ${J.toFa(eq.year)}: ${J.toFa(eq.remaining)} روز باقی‌مانده از ${J.toFa(eq.quota_days)} روز</div>` : ""}
          ${r.note ? `<div class="note">${esc(r.note)}</div>` : ""}
          ${state.declineId === r.id
            ? `<div class="decline-box">
                 <input type="text" id="decline-reason" maxlength="300" placeholder="دلیل رد (اختیاری)">
                 <div class="row">
                   <button class="btn danger small" type="button" data-action="decline-confirm" data-id="${r.id}">تأیید رد</button>
                   <button class="btn ghost small" type="button" data-action="decline-cancel">انصراف</button>
                 </div>
               </div>`
            : `<div class="row">
                 <button class="btn primary small" type="button" data-action="decide-accept" data-id="${r.id}">تأیید</button>
                 <button class="btn danger-ghost small" type="button" data-action="decide-decline" data-id="${r.id}">رد</button>
               </div>`}
        </li>`;
      }
      html += `</ul>`;
    }
    html += `</section>`;

    const accList = currentAccepted(d);
    html += `<section class="card"><h2>مرخصی‌های تأییدشده <span class="count">${J.toFa(accList.length)}</span></h2>`;
    if (!accList.length) {
      html += `<div class="empty-state compact"><div class="empty-icon">🌤️</div><div>هنوز مرخصی تأییدشده‌ای وجود ندارد.</div></div>`;
    } else {
      html += `<ul class="list">`;
      for (const r of accList) {
        html += `<li class="item accepted-item">
          <div class="item-top"><b>${empBtn(d, r.employee_id, r.name)}</b> ${badge("accepted")}</div>
          <div class="range">${rangeText(r)} <span class="muted small">· ${J.toFa(dayCount(d, r.start, r.end))} روز</span></div>
          ${r.decided_at ? `<div class="muted small">تأیید: ${fmtDateTime(r.decided_at)}</div>` : ""}
          <div class="row"><button class="btn ghost small danger" type="button" data-action="cancel-accepted" data-id="${r.id}" data-name="${esc(r.name)}">لغو مرخصی</button></div>
        </li>`;
      }
      html += `</ul>`;
    }
    html += `</section>`;

    const today = todayISO();
    const pastAcc = d.accepted.filter((r) => r.end < today).slice().reverse();
    if (pastAcc.length) {
      html += `<details class="card"><summary>مرخصی‌های تأییدشده گذشته <span class="count">${J.toFa(pastAcc.length)}</span></summary><ul class="list">`;
      for (const r of pastAcc) {
        html += `<li class="item accepted-item">
          <div class="item-top"><b>${empBtn(d, r.employee_id, r.name)}</b> ${badge("accepted")}</div>
          <div class="range">${rangeText(r)} <span class="muted small">· ${J.toFa(dayCount(d, r.start, r.end))} روز</span></div>
          <div class="row"><button class="btn ghost small danger" type="button" data-action="cancel-accepted" data-id="${r.id}" data-name="${esc(r.name)}">لغو مرخصی</button></div>
        </li>`;
      }
      html += `</ul></details>`;
    }

    if (d.canceled.length) {
      html += `<details class="card"><summary>مرخصی‌های لغو شده <span class="count">${J.toFa(d.canceled.length)}</span></summary><ul class="list">`;
      for (const r of d.canceled.slice().reverse()) {
        html += `<li class="item">
          <div class="item-top"><b>${esc(r.name)}</b> ${badge("canceled")}</div>
          <div class="range">${rangeText(r)}</div>
          ${r.reason ? `<div class="reason">${esc(r.reason)}</div>` : ""}
        </li>`;
      }
      html += `</ul></details>`;
    }

    if (d.declined.length) {
      html += `<details class="card"><summary>درخواست‌های رد شده <span class="count">${J.toFa(d.declined.length)}</span></summary><ul class="list">`;
      for (const r of d.declined.slice().reverse()) {
        html += `<li class="item">
          <div class="item-top"><b>${esc(r.name)}</b> ${badge("declined")}</div>
          <div class="range">${rangeText(r)}</div>
          ${r.reason ? `<div class="reason">${esc(r.reason)}</div>` : ""}
        </li>`;
      }
      html += `</ul></details>`;
    }

    const adminYear = String(d.year || J.today().jy);
    const qy = d.quotaYear || { year: adminYear, default_quota: 26, labor_day_working: false };
    html += `<section class="card"><h2>کارمندان <span class="count">${J.toFa(d.employees.length)}</span></h2>
      <div class="quota-year-box">
        <label class="field" style="margin:0;min-width:160px">سال شمسی سهمیه
          <input type="text" id="admin-year" inputmode="numeric" maxlength="4" value="${J.toFa(adminYear)}">
        </label>
        <button class="btn ghost small" type="button" data-action="quota-year-apply">نمایش سال</button>
        <div class="muted small">پیش‌فرض سال ${J.toFa(adminYear)}: ${J.toFa(qy.default_quota)} روز ${qy.labor_day_working ? "(روز کارگر کاری است)" : "(روز کارگر تعطیل است)"}.</div>
      </div>`;
    if (!d.employees.length) html += `<p class="muted">هنوز کارمندی اضافه نشده است.</p>`;
    else {
      html += `<ul class="list">`;
      for (const e of d.employees) {
        html += `<li class="item">
          <div class="emp-line">
            <b>${empBtn(d, e.id, e.name)}</b>
            <span class="row">
              <button class="btn ghost small" type="button" data-action="emp-photo-pick" data-id="${e.id}">${photoOf(d, e.id) ? "تغییر عکس" : "افزودن عکس"}</button>
              ${photoOf(d, e.id) ? `<button class="btn ghost small danger" type="button" data-action="emp-photo-remove" data-id="${e.id}" data-name="${esc(e.name)}">حذف عکس</button>` : ""}
              <button class="btn ghost small" type="button" data-action="emp-quota-edit" data-id="${e.id}">سهمیه: ${J.toFa(e.quota_days)} روز</button>
              <button class="btn ghost small" type="button" data-action="emp-pin-edit" data-id="${e.id}">تغییر رمز</button>
              <button class="btn ghost small danger" type="button" data-action="emp-delete" data-id="${e.id}" data-name="${esc(e.name)}">حذف</button>
            </span>
          </div>
          <input type="file" accept="image/png,image/jpeg,image/webp" class="photo-input" data-photo-id="${e.id}" hidden>
          <div class="muted small">سال ${J.toFa(e.year)}: سهمیه ${J.toFa(e.quota_days)} روز · مصرف‌شده دستی ${J.toFa(e.used_base)} روز · تأییدشده سیستم ${J.toFa(e.accepted_days)} روز · در انتظار (رزرو موقت) ${J.toFa(e.pending_days || 0)} روز · باقی‌مانده ${J.toFa(e.remaining)} روز</div>
          ${state.quotaEditId === e.id
            ? `<div class="decline-box">
                 <label class="field" style="margin:0">سال شمسی<input type="text" id="new-year" inputmode="numeric" maxlength="4" placeholder="مثلاً ۱۴۰۵" value="${J.toFa(e.year)}"></label>
                 <label class="field" style="margin:0">سهمیه سالانه (روز)<input type="text" id="new-quota" inputmode="numeric" maxlength="3" placeholder="مثلاً ${e.default_quota}" value="${e.quota_days}"></label>
                 <label class="field" style="margin:0">روزهای مصرف‌شده دستی (خارج از سیستم)<input type="text" id="new-used" inputmode="numeric" maxlength="3" placeholder="مثلاً ۰" value="${e.used_base}"></label>
                 <div class="muted small">پیش‌فرض این سال: ${J.toFa(e.default_quota)} روز ${e.labor_day_working ? "(روز کارگر کاری است، یک روز اضافه شده)" : "(روز کارگر تعطیل است)"}.</div>
                 <div class="muted small">باقی‌مانده = سهمیه − (مصرف‌شده دستی + مرخصی‌های تأییدشده در سیستم). درخواست‌های در انتظار هم رزرو موقت می‌شوند.</div>
                 <div class="row">
                   <button class="btn ghost small" type="button" data-action="emp-quota-default" data-default="${e.default_quota}">پیش‌فرض سال</button>
                   <button class="btn primary small" type="button" data-action="emp-quota-save" data-id="${e.id}">ذخیره</button>
                   <button class="btn ghost small" type="button" data-action="emp-quota-cancel">انصراف</button>
                 </div>
               </div>`
            : ""}
          ${state.pinEditId === e.id
            ? `<div class="decline-box">
                 <input type="text" id="new-pin" inputmode="numeric" maxlength="10" placeholder="رمز جدید (۴ تا ۱۰ رقم)">
                 <div class="row">
                   <button class="btn primary small" type="button" data-action="emp-pin-save" data-id="${e.id}">ذخیره</button>
                   <button class="btn ghost small" type="button" data-action="emp-pin-cancel">انصراف</button>
                 </div>
               </div>`
            : ""}
        </li>`;
      }
      html += `</ul>`;
    }
    if (state.addEmpOpen) {
      html += `<form class="add-emp" data-form="add-employee">
        <input name="name" type="text" maxlength="60" placeholder="نام و نام خانوادگی" autocomplete="off" required>
        <input name="pin" type="text" inputmode="numeric" maxlength="10" placeholder="رمز ورود (۴ تا ۱۰ رقم)" autocomplete="off" required>
        <input name="quota" type="text" inputmode="numeric" maxlength="3" placeholder="سهمیه سالانه (روز) — پیش‌فرض ۲۶ / ۲۷" autocomplete="off">
        <input name="used_base" type="text" inputmode="numeric" maxlength="3" placeholder="مصرف‌شده دستی (خارج از سیستم) — پیش‌فرض ۰" autocomplete="off">
        <div class="muted small">پیش‌فرض سهمیه: ۲۶ روز؛ اگر روز کارگر (۱۱ اردیبهشت) در تقویم کاری باشد، ۲۷ روز.</div>
        ${state.addEmpError ? `<div class="flash error">${esc(state.addEmpError)}</div>` : ""}
        <div class="row">
          <button class="btn primary small" type="submit">افزودن</button>
          <button class="btn ghost small" type="button" data-action="emp-add-cancel">انصراف</button>
        </div>
      </form>`;
    } else {
      html += `<button class="btn ghost block" type="button" data-action="emp-add-show">+ افزودن کارمند</button>`;
    }
    html += `</section>`;
    return html;
  }

  /* ---------- login ---------- */

  function renderLogin() {
    const isAdmin = state.loginTab === "admin";
    const names = state.loginNames;
    let form;
    if (isAdmin) {
      form = `<form data-form="login-admin" class="login-form">
        <label class="field">رمز مدیر<input name="password" type="password" autocomplete="current-password" required></label>
        <button class="btn primary block" type="submit">ورود مدیر</button>
      </form>`;
    } else {
      form = `<form data-form="login-employee" class="login-form">
        <label class="field">نام شما
          <select name="name" required>
            <option value="" disabled ${state.loginName ? "" : "selected"}>انتخاب کنید…</option>
            ${names.map((n) => `<option value="${esc(n)}" ${n === state.loginName ? "selected" : ""}>${esc(n)}</option>`).join("")}
          </select>
        </label>
        <label class="field">رمز ورود<input name="pin" type="password" inputmode="numeric" autocomplete="current-password" required></label>
        <button class="btn primary block" type="submit">ورود</button>
        ${names.length ? "" : `<p class="muted small">هنوز کارمندی ثبت نشده است. مدیر ابتدا باید کارمندان را اضافه کند.</p>`}
      </form>`;
    }
    return `<div class="login-wrap"><div class="card login-card">
      <div class="login-logo">🌴</div>
      <h1>مرخصی کارمندان</h1>
      <p class="muted">برنامه‌ریزی مرخصی، ساده و خوشایند ✨</p>
      <div class="fun-strip"><span>☀️ روزهای آفتابی</span><span>🌊 کمی استراحت</span><span>🧳 سفر کوتاه</span></div>
      <div class="tabs">
        <button type="button" class="tab ${!isAdmin ? "active" : ""}" data-action="login-tab" data-tab="employee">کارمند</button>
        <button type="button" class="tab ${isAdmin ? "active" : ""}" data-action="login-tab" data-tab="admin">مدیر</button>
      </div>
      ${form}
      ${state.loginError ? `<div class="flash error">${esc(state.loginError)}</div>` : ""}
    </div></div>`;
  }

  /* ---------- render ---------- */

  function render() {
    if (!state.data) {
      app.innerHTML = renderLogin();
      return;
    }
    const d = state.data;
    const t = J.today();
    const season = seasonMeta(t.jm);
    const todayLabel = `${J.toFa(t.jd)} ${J.MONTHS[t.jm - 1]} ${J.toFa(t.jy)}`;
    const centerChip = d.role === "admin"
      ? `<span class="top-pill soft">${J.toFa((d.pending || []).length)} درخواست در انتظار</span>`
      : `<span class="top-pill soft">${J.toFa(d.quota.remaining)} روز باقی‌مانده</span>`;
    app.innerHTML = `
      <header class="topbar season-${season.key}">
        <div class="brand"><button type="button" class="logo logo-btn" data-action="logo-party" title="بزن ببین چی میشه!">${season.icon}</button><div>مرخصی کارمندان<small>برنامه‌ریزی ساده برای روزهای خوب</small></div></div>
        <div class="top-center">
          <span class="top-pill">${season.icon} امروز ${todayLabel}</span>
          ${centerChip}
        </div>
        <div class="user">
          ${d.role === "admin"
            ? `<a class="btn ghost small" href="/api/export.csv">خروجی اکسل (همه)</a>`
            : `<button class="btn ghost small" type="button" data-action="pin-self-open">تغییر رمز</button>`}
          <span class="chip user-chip">${d.role === "admin" ? "مدیر" : `${avatar(d, d.employee_id, d.name, "sm")}<span>${esc(d.name)}</span>`}</span>
          <button class="btn ghost small" type="button" data-action="logout">خروج</button>
        </div>
      </header>
      <main class="layout">
        <section class="card cal-card">
          ${renderCalendar(d)}
          ${d.role === "employee" ? `<div class="sel-info">${selectionInfo(d)}</div>` : ""}
        </section>
        <aside class="side">
          ${state.flash ? `<div class="flash ${state.flash.type}">${state.flash.text}</div>` : ""}
          ${d.role === "employee" ? renderEmployeeSide(d) : renderAdminSide(d)}
        </aside>
      </main>`;
    if (d.role === "admin") {
      app.innerHTML += `<div class="report-wrap">${renderReport(d)}</div>`;
    } else {
      app.innerHTML += `<div class="report-wrap">${renderEmployeeReport(d)}</div>`;
    }
  }

  /* ---------- actions ---------- */

  async function loadLoginNames() {
    try {
      const r = await fetch("/api/login/employees");
      const j = await r.json();
      state.loginNames = j.names || [];
    } catch {
      state.loginNames = [];
    }
  }

  async function refresh(force) {
    try {
      const res = await fetch("/api/state");
      if (!res.ok) {
        if (res.status === 401 && state.data) { state.data = null; render(); }
        return;
      }
      const data = await res.json();
      if (data.role === "admin" && data.year) state.adminYear = String(data.year);
      const changed = JSON.stringify(data) !== JSON.stringify(state.data);
      state.data = data;
      if (changed || force) render();
    } catch {}
  }

  function editing() {
    const a = document.activeElement;
    const typing = a && ["INPUT", "TEXTAREA", "SELECT"].includes(a.tagName);
    return state.declineId !== null || state.pinEditId !== null || state.quotaEditId !== null || state.pinSelfOpen || state.addEmpOpen || typing;
  }

  async function afterLogin(data) {
    state.data = data;
    state.loginError = "";
    state.loginName = "";
    state.flash = null;
    state.declineId = null;
    state.pinEditId = null;
    state.quotaEditId = null;
    state.pinSelfOpen = false;
    state.addEmpOpen = false;
    state.report = { year: "", employee_id: "", status: "" };
    state.adminYear = data.role === "admin" ? String(data.year || J.today().jy) : "";
    state.empSel = null;
    state.sel = { start: null, end: null };
    state.note = "";
    const t = J.today();
    state.view = { jy: t.jy, jm: t.jm };
    render();
  }

  async function submitRequest(submitBtn) {
    const { start, end } = state.sel;
    if (!start) return;
    const res = await api("POST", "/api/requests", { start, end: end ?? start, note: state.note });
    if (res.ok) {
      const { overlap, ...data } = res.data;
      state.data = data;
      state.sel = { start: null, end: null };
      state.note = "";
      flash("ok", overlap
        ? "درخواست شما ثبت شد و در انتظار بررسی مدیر است. ممکن است این مرخصی تأیید نشود."
        : "درخواست شما ثبت شد و در انتظار بررسی مدیر است. 🌴");
      const selectedDay = start;
      render();
      celebrate();
      await walkingMonkey();
      popBeachUmbrella(selectedDay);
      return;
    } else {
      flash("error", errText(res));
    }
    render();
  }

  async function decide(id, action, reason) {
    const res = await api("POST", `/api/requests/${id}/decide`, { action, reason: reason || "" });
    if (res.ok) {
      state.data = res.data;
      if (action === "accept") {
        flash("ok", "درخواست تأیید شد و برای همه کارمندان نمایش داده می‌شود. 🎉");
        render();
        celebrate();
        funnyStamp();
        return;
      } else if (action === "decline") {
        flash("ok", "درخواست رد شد.");
      } else {
        flash("ok", "مرخصی لغو شد و تاریخ‌های آن برای درخواست‌های جدید آزاد شد.");
      }
      render();
    } else {
      flash("error", errText(res));
      if (res.status === 409) { await refresh(true); return; }
      render();
    }
  }

  app.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn || btn.disabled) return;
    const action = btn.dataset.action;

    if (action === "login-tab") {
      state.loginTab = btn.dataset.tab;
      state.loginError = "";
      render();
      return;
    }
    if (action === "logo-party") {
      btn.classList.remove("logo-party");
      void btn.offsetWidth;
      btn.classList.add("logo-party");
      const faces = ["😎", "🌴", "🤠", "🥥", "🕶️"];
      const t = J.today();
      const orig = seasonMeta(t.jm).icon;
      btn.textContent = faces[Math.floor(Math.random() * faces.length)];
      setTimeout(() => { btn.textContent = orig; }, 1000);
      return;
    }
    if (action === "logout") {
      await api("POST", "/api/logout");
      state.data = null;
      state.flash = null;
      state.sel = { start: null, end: null };
      state.note = "";
      state.declineId = null;
      state.pinEditId = null;
      state.quotaEditId = null;
      state.pinSelfOpen = false;
      state.addEmpOpen = false;
      state.report = { year: "", employee_id: "", status: "" };
      state.empSel = null;
      await loadLoginNames();
      render();
      return;
    }
    if (action === "nav") {
      const nav = btn.dataset.nav;
      if (nav === "today") {
        const t = J.today();
        state.view = { jy: t.jy, jm: t.jm };
      } else {
        let { jy, jm } = state.view;
        if (nav === "prev") { jm--; if (jm < 1) { jm = 12; jy--; } }
        else { jm++; if (jm > 12) { jm = 1; jy++; } }
        state.view = { jy, jm };
      }
      render();
      return;
    }
    if (action === "day") { pickDay(btn.dataset.day); return; }
    if (action === "pick-employee") {
      const id = btn.dataset.id, name = btn.dataset.name;
      if (state.empSel && String(state.empSel.id) === String(id)) {
        state.empSel = null;
      } else {
        state.empSel = { id, name };
        const d = state.data;
        const list = requestsOfEmployee(d, id).slice().sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.id - b.id));
        const today = todayISO();
        const pick = list.find((r) => r.end >= today) || list[0];
        if (pick) { const j = J.fromISO(pick.start); state.view = { jy: j.jy, jm: j.jm }; }
      }
      render();
      return;
    }
    if (action === "clear-emp") { state.empSel = null; render(); return; }
    if (action === "toggle-holiday") {
      const iso = btn.dataset.day;
      const before = holidayOf(state.data, iso);
      const willHoliday = !before.holiday;
      const msg = willHoliday
        ? `${longDate(iso)} تعطیل شود؟`
        : `${longDate(iso)} به روز کاری تغییر کند؟`;
      if (!confirm(msg)) return;
      const res = await api("POST", "/api/holidays/toggle", { day: iso });
      if (res.ok) {
        state.data = res.data;
        flash("ok", holidayOf(res.data, iso).holiday ? "این روز تعطیل شد." : "این روز کاری شد.");
      } else flash("error", errText(res));
      render();
      return;
    }
    if (action === "clear-selection") { state.sel = { start: null, end: null }; render(); return; }
    if (action === "submit-request") { await submitRequest(btn); return; }
    if (action === "cancel-request") {
      const res = await api("DELETE", `/api/requests/${btn.dataset.id}`);
      if (res.ok) { state.data = res.data; flash("ok", "درخواست لغو شد."); } else flash("error", errText(res));
      render();
      return;
    }
    if (action === "decide-accept") { await decide(btn.dataset.id, "accept"); return; }
    if (action === "cancel-accepted") {
      const name = btn.dataset.name;
      if (!confirm(`مرخصی «${name}» لغو شود؟ تاریخ‌ها از تقویم همه پاک می‌شود و می‌توان دوباره برای آن‌ها درخواست داد.`)) return;
      await decide(btn.dataset.id, "cancel");
      return;
    }
    if (action === "decide-decline") {
      state.declineId = Number(btn.dataset.id);
      render();
      const el = document.getElementById("decline-reason");
      if (el) el.focus();
      return;
    }
    if (action === "decline-cancel") { state.declineId = null; render(); return; }
    if (action === "decline-confirm") {
      const input = document.getElementById("decline-reason");
      const reason = input ? input.value : "";
      state.declineId = null;
      await decide(btn.dataset.id, "decline", reason);
      return;
    }
    if (action === "pin-self-open") {
      state.pinSelfOpen = true;
      state.flash = null;
      render();
      const el = app.querySelector('input[name="current_pin"]');
      if (el) el.focus();
      return;
    }
    if (action === "pin-self-cancel") { state.pinSelfOpen = false; render(); return; }
    if (action === "emp-quota-edit") {
      state.quotaEditId = Number(btn.dataset.id);
      state.pinEditId = null;
      render();
      const el = document.getElementById("new-quota");
      if (el) { el.focus(); el.select(); }
      return;
    }
    if (action === "emp-quota-cancel") { state.quotaEditId = null; render(); return; }
    if (action === "emp-quota-default") {
      const input = document.getElementById("new-quota");
      if (input) input.value = J.toFa(String(btn.dataset.default || "26"));
      return;
    }
    if (action === "quota-year-apply") {
      const input = document.getElementById("admin-year");
      const year = J.normalizeDigits(input ? input.value.trim() : "");
      if (!/^\d{4}$/.test(year)) { flash("error", "سال شمسی باید ۴ رقم باشد."); render(); return; }
      const res = await api("POST", "/api/admin-year", { year });
      if (res.ok) { state.data = res.data; state.adminYear = String(res.data.year || year); flash("ok", `سهمیه‌ها برای سال ${J.toFa(state.adminYear)} نمایش داده شد.`); }
      else { flash("error", errText(res)); }
      render();
      return;
    }
    if (action === "emp-quota-save") {
      const yearInput = document.getElementById("new-year");
      const input = document.getElementById("new-quota");
      const usedInput = document.getElementById("new-used");
      const year = J.normalizeDigits(yearInput ? yearInput.value.trim() : "");
      const quota = J.normalizeDigits(input ? input.value.trim() : "");
      const used_base = J.normalizeDigits(usedInput ? usedInput.value.trim() : "");
      if (!/^\d{4}$/.test(year)) { flash("error", "سال شمسی باید ۴ رقم باشد."); render(); return; }
      if (!/^\d{1,3}$/.test(quota) || Number(quota) > 366) { flash("error", "سهمیه باید عددی بین ۰ تا ۳۶۶ روز باشد."); render(); return; }
      if (!/^\d{1,3}$/.test(used_base) || Number(used_base) > 366) { flash("error", "روزهای مصرف‌شده باید عددی بین ۰ تا ۳۶۶ باشد."); render(); return; }
      const res = await api("POST", `/api/employees/${btn.dataset.id}/quota`, { year, quota, used_base });
      if (res.ok) { state.data = res.data; state.adminYear = String(res.data.year || year); state.quotaEditId = null; flash("ok", "سهمیه و مصرف‌شده سال ذخیره شد."); render(); }
      else { flash("error", errText(res)); render(); }
      return;
    }
    if (action === "emp-photo-pick") {
      const inp = app.querySelector(`input.photo-input[data-photo-id="${btn.dataset.id}"]`);
      if (inp) inp.click();
      return;
    }
    if (action === "emp-photo-remove") {
      const name = btn.dataset.name;
      if (!confirm(`عکس «${name}» حذف شود؟`)) return;
      const res = await api("POST", `/api/employees/${btn.dataset.id}/photo`, { photo: "" });
      if (res.ok) { state.data = res.data; flash("ok", `عکس «${name}» حذف شد.`); render(); }
      else { flash("error", errText(res)); render(); }
      return;
    }
    if (action === "emp-add-show") { state.addEmpOpen = true; state.addEmpError = ""; render(); return; }
    if (action === "emp-add-cancel") { state.addEmpOpen = false; state.addEmpError = ""; render(); return; }
    if (action === "emp-pin-edit") {
      state.pinEditId = Number(btn.dataset.id);
      state.quotaEditId = null;
      render();
      const el = document.getElementById("new-pin");
      if (el) el.focus();
      return;
    }
    if (action === "emp-pin-cancel") { state.pinEditId = null; render(); return; }
    if (action === "emp-pin-save") {
      const input = document.getElementById("new-pin");
      const pin = J.normalizeDigits(input ? input.value.trim() : "");
      if (!/^\d{4,10}$/.test(pin)) { flash("error", "رمز باید ۴ تا ۱۰ رقم باشد."); render(); return; }
      const res = await api("POST", `/api/employees/${btn.dataset.id}/pin`, { pin });
      if (res.ok) { state.data = res.data; state.pinEditId = null; flash("ok", "رمز ورود تغییر کرد."); render(); }
      else { flash("error", errText(res)); render(); }
      return;
    }
    if (action === "emp-delete") {
      const name = btn.dataset.name;
      if (!confirm(`کارمند «${name}» و همه درخواست‌های او حذف شود؟`)) return;
      const res = await api("DELETE", `/api/employees/${btn.dataset.id}`);
      if (res.ok) { state.data = res.data; flash("ok", `«${name}» حذف شد.`); render(); }
      else { flash("error", errText(res)); render(); }
      return;
    }
  });

  app.addEventListener("submit", async (e) => {
    const form = e.target;
    const kind = form.dataset.form;
    if (!kind) return;
    e.preventDefault();
    const fd = new FormData(form);

    if (kind === "login-employee") {
      const name = String(fd.get("name") || "");
      const pin = J.normalizeDigits(String(fd.get("pin") || "").trim());
      state.loginName = name;
      const res = await api("POST", "/api/login", { name, pin });
      if (res.ok) await afterLogin(res.data);
      else { state.loginError = errText(res); render(); }
      return;
    }
    if (kind === "login-admin") {
      const password = String(fd.get("password") || "");
      const res = await api("POST", "/api/admin/login", { password });
      if (res.ok) await afterLogin(res.data);
      else { state.loginError = errText(res); render(); }
      return;
    }
    if (kind === "pin-self") {
      const currentPin = J.normalizeDigits(String(fd.get("current_pin") || "").trim());
      const newPin = J.normalizeDigits(String(fd.get("new_pin") || "").trim());
      const confirmPin = J.normalizeDigits(String(fd.get("confirm_pin") || "").trim());
      if (!/^\d{4,10}$/.test(newPin)) { flash("error", "رمز جدید باید ۴ تا ۱۰ رقم باشد."); render(); return; }
      if (newPin !== confirmPin) { flash("error", "تکرار رمز جدید با آن یکی نیست."); render(); return; }
      if (newPin === currentPin) { flash("error", "رمز جدید باید با رمز فعلی فرق داشته باشد."); render(); return; }
      const res = await api("POST", "/api/me/pin", { current_pin: currentPin, new_pin: newPin });
      if (res.ok) {
        state.data = res.data;
        state.pinSelfOpen = false;
        flash("ok", "رمز ورود شما تغییر کرد. از این به بعد با رمز جدید وارد شوید.");
      } else {
        flash("error", errText(res));
      }
      render();
      return;
    }
    if (kind === "add-employee") {
      const name = String(fd.get("name") || "").trim();
      const pin = J.normalizeDigits(String(fd.get("pin") || "").trim());
      const quota = J.normalizeDigits(String(fd.get("quota") || "").trim());
      const used_base = J.normalizeDigits(String(fd.get("used_base") || "").trim());
      const body = { name, pin };
      if (quota !== "") body.quota = quota;
      if (used_base !== "") body.used_base = used_base;
      const res = await api("POST", "/api/employees", body);
      if (res.ok) {
        state.data = res.data;
        state.addEmpOpen = false;
        state.addEmpError = "";
        flash("ok", `کارمند «${name}» اضافه شد.`);
      } else {
        state.addEmpError = errText(res);
      }
      render();
    }
  });

  app.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "note-input") state.note = t.value;
  });
  function resizePhoto(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) { reject(new Error("فقط فایل عکس مجاز است.")); return; }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const size = 192;
        const c = document.createElement("canvas");
        c.width = size; c.height = size;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, size, size);
        const s = Math.min(img.naturalWidth, img.naturalHeight);
        ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
        resolve(c.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("عکس خوانده نشد.")); };
      img.src = url;
    });
  }

  app.addEventListener("change", async (e) => {
    const t = e.target;
    if (t.classList && t.classList.contains("photo-input")) {
      const id = t.dataset.photoId;
      const file = t.files && t.files[0];
      t.value = "";
      if (!file) return;
      try {
        const photo = await resizePhoto(file);
        const res = await api("POST", `/api/employees/${id}/photo`, { photo });
        if (res.ok) { state.data = res.data; flash("ok", "عکس ذخیره شد."); }
        else flash("error", errText(res));
      } catch (err) {
        flash("error", (err && err.message) || "عکس ذخیره نشد.");
      }
      render();
      return;
    }
    if (t.tagName === "SELECT" && t.name === "name") state.loginName = t.value;
    if (t.dataset && t.dataset.report) {
      state.report[t.dataset.report] = t.value;
      render();
    }
  });

  /* ---------- boot ---------- */

  async function boot() {
    const t = J.today();
    state.view = { jy: t.jy, jm: t.jm };
    await loadLoginNames();
    try {
      const res = await fetch("/api/state");
      if (res.ok) state.data = await res.json();
    } catch {}
    render();
    setInterval(() => { if (state.data && !editing()) refresh(false); }, 10000);
    window.addEventListener("focus", () => { if (state.data && !editing()) refresh(false); });
  }

  boot();
})();
