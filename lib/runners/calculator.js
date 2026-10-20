// runners/calculator.js — arithmetic, with a pure fallback.
//
// If the caller injects ctx.qalc (a function expr -> string), it is preferred
// (libqalculate also does units/currency). When it is missing or returns null,
// this module's own parser answers plain arithmetic, so the runner degrades
// gracefully on a machine without qalc.
//
// Pure; node + QML compatible.

// Only treat input as math when it is made of numbers/operators/parens AND
// contains a digit and an operator, so a bare number or an IP literal is not
// "computed".
function looksLikeMath(text) {
  var s = String(text == null ? "" : text).trim();
  if (!/^[0-9+\-*/%^().\s]+$/.test(s)) return false;
  if (!/[0-9]/.test(s)) return false;
  return /[+\-*/%^()]/.test(s);
}

function isDigitOrDot(ch) {
  return /^[0-9.]$/.test(ch);
}

function tokenize(expr) {
  var toks = [];
  var i = 0;
  while (i < expr.length) {
    var c = expr.charAt(i);
    if (c === " " || c === "\t") { i++; continue; }
    if (isDigitOrDot(c)) {
      var start = i;
      while (isDigitOrDot(expr.charAt(i))) i++;
      var num = expr.slice(start, i);
      var dots = num.match(/\./g);
      if (dots !== null && dots.length > 1) return null;
      toks.push({ t: "num", v: parseFloat(num) });
      continue;
    }
    if ("+-*/%^()".indexOf(c) !== -1) { toks.push({ t: c }); i++; continue; }
    return null;
  }
  return toks;
}

function evaluate(expr) {
  var toks = tokenize(String(expr == null ? "" : expr));
  if (!toks || toks.length === 0) return null;
  var pos = 0;
  var ok = true;

  function peek() { return toks[pos]; }
  function eat(type) {
    var tk = toks[pos];
    if (tk && tk.t === type) { pos++; return tk; }
    ok = false;
    return null;
  }

  function primary() {
    var tk = peek();
    if (!tk) { ok = false; return 0; }
    if (tk.t === "num") { pos++; return tk.v; }
    if (tk.t === "(") {
      pos++;
      var v = addsub();
      eat(")");
      return v;
    }
    ok = false;
    return 0;
  }

  function unary() {
    if (peek() && (peek().t === "-" || peek().t === "+")) {
      var op = toks[pos++].t;
      var v = unary();
      return op === "-" ? -v : v;
    }
    return primary();
  }

  function power() {
    var base = unary();
    if (peek() && peek().t === "^") {
      pos++;
      return Math.pow(base, unary());
    }
    return base;
  }

  function muldiv() {
    var v = power();
    while (peek() && (peek().t === "*" || peek().t === "/" || peek().t === "%")) {
      var op = toks[pos++].t;
      var r = power();
      if (op === "*") v = v * r;
      else if (op === "/") v = v / r;
      else v = v % r;
    }
    return v;
  }

  function addsub() {
    var v = muldiv();
    while (peek() && (peek().t === "+" || peek().t === "-")) {
      var op = toks[pos++].t;
      var r = muldiv();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }

  var result = addsub();
  if (!ok || pos !== toks.length) return null;
  if (typeof result !== "number" || !isFinite(result)) return null;
  return result;
}

function format(n) {
  var r = Math.round(n * 1e12) / 1e12;
  if (Object.is(r, -0)) r = 0;
  return String(r);
}

// needsExternal(text) -> true when the input is beyond plain arithmetic (units,
// currency, functions, symbolic), i.e. a case where qalc is worth calling. A
// bare number or word, and a pure arithmetic expression, stay in-process.
function needsExternal(text) {
  var s = String(text == null ? "" : text).trim();
  if (!s) return false;
  if (looksLikeMath(s)) return false;
  return /[0-9]/.test(s) && /[A-Za-z]/.test(s);
}

function query(text, ctx) {
  var expr = String(text == null ? "" : text).trim();
  if (!expr) return [];
  var result = null;
  // 1. an external result already computed by the view (qalc helper), then
  // 2. an injected qalc function, then 3. the in-process arithmetic fallback.
  if (ctx && typeof ctx.calcResult === "string" && ctx.calcResult) {
    result = ctx.calcResult;
  } else if (ctx && typeof ctx.qalc === "function") {
    try { result = ctx.qalc(expr); } catch (e) { result = null; }
  }
  if (result == null) {
    if (!looksLikeMath(expr)) return [];
    var n = evaluate(expr);
    if (n == null) return [];
    result = format(n);
  }
  result = String(result);
  if (!result) return [];
  return [{
    id: "calc:" + expr,
    title: result,
    subtitle: "= " + expr,
    icon: "=",
    category: "Calculator",
    score: 900,
    actions: [{ title: "Copy result", type: "copy", value: result }]
  }];
}

if (typeof module !== "undefined") {
  module.exports = {
    id: "calculator",
    title: "Calculator",
    query: query,
    evaluate: evaluate,
    looksLikeMath: looksLikeMath,
    needsExternal: needsExternal,
    format: format
  };
}
