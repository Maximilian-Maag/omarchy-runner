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

// iconKind(icon) -> "image" for an absolute path (draw it), "glyph" otherwise.
// A freedesktop icon NAME cannot be resolved here, so the view prints a glyph.
function iconKind(icon) {
  var s = String(icon == null ? "" : icon);
  return s.charAt(0) === "/" ? "image" : "glyph";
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
  iconKind: iconKind,
  cached: cached,
  remember: remember
};
}
