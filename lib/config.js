// config.js — user configuration for the runner, with safe defaults.
//
// Read from ~/.config/omarchy-runner/config.json by the context CLI and applied
// by the view. Every field is optional; a missing, wrongly-typed or unknown
// field falls back to the default, so a bad config can never break the runner.
// Pure; node + QML compatible.

var DEFAULTS = {
  max: 40,
  perRunnerCap: 8,
  disabled: [],
  position: "center",
  weights: { applications: 1.4, calculator: 1.4, web: 1.2, files: 0.8 }
};

function positiveInt(value, fallback) {
  if (typeof value === "number" && isFinite(value) && value > 0) return Math.floor(value);
  return fallback;
}

function stringList(value) {
  if (!Array.isArray(value)) return [];
  var out = [];
  value.forEach(function (item) {
    if (typeof item === "string" && item) out.push(item);
  });
  return out;
}

// weights: only the known runners keep a weight; anything else is ignored, and a
// bad value falls back to that runner's default.
function weightsOf(value) {
  var src = (value && typeof value === "object" && !Array.isArray(value)) ? value : {};
  var out = {};
  for (var key in DEFAULTS.weights) {
    if (!DEFAULTS.weights.hasOwnProperty(key)) continue;
    var n = src[key];
    out[key] = (typeof n === "number" && isFinite(n) && n > 0) ? n : DEFAULTS.weights[key];
  }
  return out;
}

function normalize(data) {
  var d = (data && typeof data === "object" && !Array.isArray(data)) ? data : {};
  return {
    max: positiveInt(d.max, DEFAULTS.max),
    perRunnerCap: positiveInt(d.perRunnerCap, DEFAULTS.perRunnerCap),
    disabled: stringList(d.disabled),
    position: (d.position === "top" || d.position === "center") ? d.position : DEFAULTS.position,
    weights: weightsOf(d.weights)
  };
}

// isEnabled(config, runnerId) -> false when the runner was disabled by the user.
function isEnabled(config, runnerId) {
  return config.disabled.indexOf(runnerId) === -1;
}

if (typeof module !== "undefined") {
  module.exports = { DEFAULTS: DEFAULTS, normalize: normalize, isEnabled: isEnabled, weightsOf: weightsOf };
}
