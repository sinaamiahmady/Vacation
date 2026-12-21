/* Jalali (Persian) <-> Gregorian conversion, based on the jalaali algorithm.
   Works in the browser (window.Jalali) and in Bun (globalThis.Jalali). */
(function (global) {
  "use strict";

  var BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

  function div(a, b) { return ~~(a / b); }
  function mod(a, b) { return a - ~~(a / b) * b; }

  function jalCal(jy) {
    var bl = BREAKS.length, gy = jy + 621, leapJ = -14, jp = BREAKS[0], jm, jump, leap, leapG, march, n, i;
    if (jy < jp || jy >= BREAKS[bl - 1]) throw new Error("Invalid Jalali year " + jy);
    for (i = 1; i < bl; i += 1) {
      jm = BREAKS[i];
      jump = jm - jp;
      if (jy < jm) break;
      leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
      jp = jm;
    }
    n = jy - jp;
    leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
    if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
    leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
    march = 20 + leapJ - leapG;
    if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
    leap = mod(mod(n + 1, 33) - 1, 4);
    if (leap === -1) leap = 4;
    return { leap: leap, gy: gy, march: march };
  }

  function g2d(gy, gm, gd) {
    var d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4)
      + div(153 * mod(gm + 9, 12) + 2, 5)
      + gd - 34840408;
    d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
    return d;
  }

  function d2g(jdn) {
    var j, i, gd, gm, gy;
    j = 4 * jdn + 139361631;
    j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    i = div(mod(j, 1461), 4) * 5 + 308;
    gd = div(mod(i, 153), 5) + 1;
    gm = mod(div(i, 153), 12) + 1;
    gy = div(j, 1461) - 100100 + div(8 - gm, 6);
    return { gy: gy, gm: gm, gd: gd };
  }

  function j2d(jy, jm, jd) {
    var r = jalCal(jy);
    return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
  }

  function d2j(jdn) {
    var gy = d2g(jdn).gy, jy = gy - 621, r = jalCal(jy), jdn1f = g2d(gy, 3, r.march), jd, jm, k;
    k = jdn - jdn1f;
    if (k >= 0) {
      if (k <= 185) {
        jm = 1 + div(k, 31);
        jd = mod(k, 31) + 1;
        return { jy: jy, jm: jm, jd: jd };
      }
      k -= 186;
    } else {
      jy -= 1;
      k += 179;
      if (r.leap === 1) k += 1;
    }
    jm = 7 + div(k, 30);
    jd = mod(k, 30) + 1;
    return { jy: jy, jm: jm, jd: jd };
  }

  var MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  var WEEKDAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

  function pad(n) { return n < 10 ? "0" + n : "" + n; }

  function toJalaali(gy, gm, gd) { return d2j(g2d(gy, gm, gd)); }
  function toGregorian(jy, jm, jd) { return d2g(j2d(jy, jm, jd)); }

  function isLeapYear(jy) { return jalCal(jy).leap === 0; }

  function monthLength(jy, jm) {
    if (jm <= 6) return 31;
    if (jm <= 11) return 30;
    return isLeapYear(jy) ? 30 : 29;
  }

  function today() {
    var d = new Date();
    return toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }

  function toISO(jy, jm, jd) {
    var g = toGregorian(jy, jm, jd);
    return g.gy + "-" + pad(g.gm) + "-" + pad(g.gd);
  }

  function fromISO(iso) {
    var p = iso.split("-");
    return toJalaali(Number(p[0]), Number(p[1]), Number(p[2]));
  }

  function dayNumber(iso) {
    var j = fromISO(iso);
    return j2d(j.jy, j.jm, j.jd);
  }

  function fromDayNumber(n) {
    var j = d2j(n);
    return toISO(j.jy, j.jm, j.jd);
  }

  /* 0 = Saturday ... 6 = Friday */
  function weekdayIndex(jy, jm, jd) {
    var g = toGregorian(jy, jm, jd);
    var d = new Date(Date.UTC(g.gy, g.gm - 1, g.gd)).getUTCDay();
    return (d + 1) % 7;
  }

  /* Thursday (5) and Friday (6) are weekends/holidays. */
  function isHoliday(iso) {
    var j = fromISO(iso);
    var w = weekdayIndex(j.jy, j.jm, j.jd);
    return w === 5 || w === 6;
  }

  /* Number of working days (Saturday..Wednesday) in [start, end]. */
  function workdays(start, end) {
    var a = dayNumber(start), b = dayNumber(end), n = 0;
    if (a > b) return 0;
    var w = weekdayIndex(fromISO(start).jy, fromISO(start).jm, fromISO(start).jd);
    for (var d = a; d <= b; d++) {
      if (w !== 5 && w !== 6) n++;
      w = (w + 1) % 7;
    }
    return n;
  }

  function toFa(n) {
    return String(n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[Number(d)]; });
  }

  function normalizeDigits(s) {
    return String(s)
      .replace(/[۰-۹]/g, function (d) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)); })
      .replace(/[٠-٩]/g, function (d) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(d)); });
  }

  global.Jalali = {
    toJalaali: toJalaali,
    toGregorian: toGregorian,
    isLeapYear: isLeapYear,
    monthLength: monthLength,
    today: today,
    toISO: toISO,
    fromISO: fromISO,
    dayNumber: dayNumber,
    fromDayNumber: fromDayNumber,
    weekdayIndex: weekdayIndex,
    isHoliday: isHoliday,
    workdays: workdays,
    toFa: toFa,
    normalizeDigits: normalizeDigits,
    MONTHS: MONTHS,
    WEEKDAYS: WEEKDAYS
  };
})(typeof window !== "undefined" ? window : globalThis);
