// sources/desktop.js — parse a freedesktop .desktop file.
//
// Only the [Desktop Entry] group matters here. Returns null when the entry is
// not an application that should appear in a launcher (NoDisplay, Type !=
// Application, or no Name/Exec). Pure; node + QML compatible.

function parseDesktopEntry(text) {
  var lines = String(text == null ? "" : text).split(/\r?\n/);
  var inEntry = false;
  var fields = {};
  lines.forEach(function (line) {
    if (line.charAt(0) === "[") {
      inEntry = (line.trim() === "[Desktop Entry]");
      return;
    }
    if (!inEntry) return;
    var parts = line.split("=");
    if (parts.length < 2) return;
    var key = parts[0].trim();
    if (!key) return;
    if (Object.prototype.hasOwnProperty.call(fields, key)) return;   // first wins
    fields[key] = parts.slice(1).join("=").trim();
  });
  if (fields["Type"] && fields["Type"] !== "Application") return null;
  if (truthy(fields["NoDisplay"])) return null;
  if (!fields["Name"]) return null;
  if (!fields["Exec"]) return null;
  return {
    name: fields["Name"],
    exec: stripFieldCodes(fields["Exec"]),
    comment: fields["Comment"] || "",
    icon: fields["Icon"] || "",
    keywords: (fields["Keywords"] || "").replace(/;/g, " ").trim(),
    terminal: truthy(fields["Terminal"])
  };
}

function truthy(v) {
  return v === "true" || v === "1";
}

// Drop the %U/%f/%i style field codes a launcher does not pass on.
function stripFieldCodes(exec) {
  return String(exec).replace(/%[fFuUdDnNickvm]/g, "").replace(/\s+/g, " ").trim();
}

// execArgv(exec) -> the argv vector, split on whitespace but honouring single
// and double quotes. A launcher must exec the program directly, not hand the
// whole line to a shell: a desktop Exec with quotes or a title-bearing argument
// otherwise runs the wrong thing (or is a shell-injection surface).
//
// The scan advances while the index has not yet reached the string's length
// (`!==`, not `<`): the old `<` bound was indistinguishable from `<=` because
// charAt() past the end returns "", which appends nothing — so the empty-string
// boundary was unobservable and a broken bound survived. `!==` pins the edge.
function execArgv(exec) {
  var s = stripFieldCodes(exec);
  var out = [];
  var cur = "";
  var quote = null;
  for (var i = 0; i !== s.length; i++) {
    var ch = s.charAt(i);
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === " ") {
      if (cur) { out.push(cur); cur = ""; }
    } else {
      cur += ch;
    }
  }
  if (cur) out.push(cur);
  return out;
}

if (typeof module !== "undefined") {
  module.exports = {
    parseDesktopEntry: parseDesktopEntry,
    stripFieldCodes: stripFieldCodes,
    execArgv: execArgv
  };
}
