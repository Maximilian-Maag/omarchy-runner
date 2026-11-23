// view.js — the small pure helpers the QML view leans on.
//
// Keeping these here (rather than inline in Runner.qml, which is mutation-exempt)
// means the view's own decisions are unit-tested: how Tab cycles a row's
// actions, whether an icon is a file to draw or a glyph to print, and how the
// file-result cache stays bounded. Pure; node + QML compatible.

// cycleIndex(current, count) -> the next index, wrapping. Fewer than two entries
// is a no-op (there is nothing to cycle to).
function cycleIndex(current, count) {
  if (count < 2) return 0;
  return (current + 1) % count;
}

// clampIndex(current, count, delta) -> the result-row selection after a move,
// clamped to the list (no wrap: the ends are the ends). Empty or single-entry
// lists clamp to 0 on their own.
function clampIndex(current, count, delta) {
  return Math.max(0, Math.min(count - 1, current + delta));
}

// stepIndex(current, count, delta) -> the action index after a move, wrapping in
// both directions (so Left/Right cycle a row's actions). Fewer than two -> 0.
function stepIndex(current, count, delta) {
  if (count < 2) return 0;
  return (((current + delta) % count) + count) % count;
}

// arrowTarget(actionCount) -> what an Up/Down arrow steps through on the selected
// row: its alternative actions when it has more than one (KRunner's behaviour),
// otherwise the result list, so the arrows never dead-end on a single-action row.
function arrowTarget(actionCount) {
  return Number(actionCount) > 1 ? "action" : "row";
}

// iconKind(icon) -> "image" (a path/URL to draw as-is), "name" (a freedesktop
// icon name the view must resolve through the shell's icon lookup) or "glyph"
// (a single character to print as text, like ">" or "?").
//
// Runner modules tag application, place and file rows with the .desktop `Icon=`
// name ("firefox", "text-x-generic"), which is NOT a path: drawing it as a file
// gives a blank icon box. "name" says so, and the view resolves it — the letter
// fallback remains only for rows whose icon really is a glyph.
var ICON_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._+-]*$/;

function iconKind(icon) {
  var s = String(icon == null ? "" : icon);
  if (s.indexOf("file://") === 0 || s.indexOf("image://") === 0) return "image";
  if (s.charAt(0) === "/") return "image";
  if (s.length > 1 && ICON_NAME_RE.test(s)) return "name";
  return "glyph";
}

// ensureVisible(index, stride, viewportHeight, contentY) -> the contentY that
// brings row `index` back inside the viewport, changing nothing when it already
// is. Without this the keyboard selection walks below the fold and the launcher
// looks like it lost the highlight. `stride` is the row height plus the list's
// row spacing; a non-positive stride or viewport is a no-op.
function ensureVisible(index, stride, viewportHeight, contentY) {
  var step = Number(stride);
  var view = Number(viewportHeight);
  var top = Number(contentY) || 0;
  if (!(step > 0) || !(view > 0)) return top;
  var y = Math.max(0, Number(index) || 0) * step;
  // Scroll as little as possible: the viewport origin stays put while the row sits
  // inside it, and is clamped to [y + step - view, y] otherwise. Written as a
  // clamp, not two comparisons — the comparisons had an unobservable boundary
  // (y === top returns the same either way), which no test can kill.
  var lowest = y + step - view;      // any lower and the row is below the fold
  return Math.min(Math.max(top, lowest), y);
}

// statusText(count, searching) -> the line under the result list. "No matches"
// is a claim, so it is only made once nothing is still being searched: a file
// search takes a few hundred milliseconds and the list would otherwise say "No
// matches" and then contradict itself.
function statusText(count, searching) {
  var n = Number(count) || 0;
  if (n > 0) return n === 1 ? "1 result" : n + " results";
  return searching ? "Searching…" : "No matches";
}

// cached(cache, key) -> the cached value for `key`, or null when nothing has been
// cached under it. A bare `cache[key]` truth test is wrong: a key that names an
// Object.prototype member ("constructor", "toString", "valueOf", "hasOwnProperty",
// "isPrototypeOf", ...) reads back an inherited function even on an empty cache, so
// the guard must be own-property (hasOwnProperty), never a plain lookup.
function cached(cache, key) {
  if (cache && Object.prototype.hasOwnProperty.call(cache, key)) return cache[key];
  return null;
}

// remember(cache, key, value, cap) -> a NEW bounded cache with `key` set to
// `value`, the newest entry, and the oldest entries dropped once it would exceed
// `cap`. Never mutates the input, so the caller can keep it in a QML property
// binding.
function remember(cache, key, value, cap) {
  var next = {};
  var keys = Object.keys(cache || {});
  for (var i = 0; i < keys.length; i++) {
    if (keys[i] !== key) next[keys[i]] = cache[keys[i]];
  }
  next[key] = value;                         // the newest entry is added last
  var order = Object.keys(next);
  var drop = order.length - cap;             // evict the oldest, not the newest
  for (var d = 0; d < drop; d++) delete next[order[d]];
  return next;
}

if (typeof module !== "undefined") {
  module.exports = {
  cycleIndex: cycleIndex,
  clampIndex: clampIndex,
  stepIndex: stepIndex,
  arrowTarget: arrowTarget,
  iconKind: iconKind,
  ensureVisible: ensureVisible,
  statusText: statusText,
  cached: cached,
  remember: remember
};
}
