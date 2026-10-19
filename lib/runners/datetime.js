// runners/datetime.js — "date" and "time" (local, UTC, or an IANA zone).
//
// Pure; node + QML compatible. The clock is injected via ctx.now (ms since the
// epoch) so tests are deterministic; without it the wall clock is used. Local
// and UTC are separate functions (no boolean flag) so each is independently
// testable. A named zone is resolved with Intl where available and silently
// skipped where not, so the runner never throws on a runtime without full ICU.

function pad(n) {
  return (n < 10 ? "0" : "") + n;
}

// dateString(ms) -> "YYYY-MM-DD" in local time.
function dateString(ms) {
  var d = new Date(ms);
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}

// timeString(ms) -> "HH:MM:SS" in local time.
function timeString(ms) {
  var d = new Date(ms);
  return pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
}

// utcTimeString(ms) -> "HH:MM:SS" in UTC.
function utcTimeString(ms) {
  var d = new Date(ms);
  return pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()) + ":" + pad(d.getUTCSeconds());
}

// zoneTime(ms, zone) -> "HH:MM:SS" in an IANA zone, or null when the runtime
// cannot resolve it (no Intl, or an unknown zone).
function zoneTime(ms, zone) {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: zone, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
    }).format(new Date(ms));
  } catch (e) {
    return null;
  }
}

function row(id, title, subtitle, value) {
  return {
    id: id,
    title: title,
    subtitle: subtitle,
    icon: "T",
    category: "Time",
    score: 600,
    actions: [{ title: "Copy " + subtitle.toLowerCase(), type: "copy", value: value }]
  };
}

function query(text, ctx) {
  var now = (ctx && typeof ctx.now === "number") ? ctx.now : Date.now();
  var s = String(text == null ? "" : text).trim();
  var lower = s.toLowerCase();
  var out = [];

  if (lower === "date") {
    var d = dateString(now);
    out.push(row("date:" + d, d, "Date", d));
    return out;
  }

  var m = /^time(?:\s+(.+))?$/i.exec(s);
  if (!m) return out;
  var zone = m[1] ? m[1].trim() : "";
  var zoneLower = zone.toLowerCase();
  if (zone === "") {
    var t = timeString(now);
    out.push(row("time:" + t, t, "Time", t));
  } else if (zoneLower === "utc" || zoneLower === "gmt") {
    var tu = utcTimeString(now);
    out.push(row("time:utc:" + tu, tu, "Time (UTC)", tu));
  } else {
    var zt = zoneTime(now, zone);
    if (zt) out.push(row("time:" + zone + ":" + zt, zt, "Time (" + zone + ")", zt));
  }
  return out;
}

if (typeof module !== "undefined") {
  module.exports = {
    id: "datetime", title: "Time", query: query,
    dateString: dateString, timeString: timeString, utcTimeString: utcTimeString, zoneTime: zoneTime
  };
}
