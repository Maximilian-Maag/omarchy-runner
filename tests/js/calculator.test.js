'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Calc = require('../../lib/runners/calculator.js');

test('looksLikeMath needs an operator, not just digits', () => {
  assert.equal(Calc.looksLikeMath('2+2'), true);
  assert.equal(Calc.looksLikeMath('(3)'), true);
  assert.equal(Calc.looksLikeMath('123'), false);      // bare number: not "computed"
  assert.equal(Calc.looksLikeMath('1.2.3'), false);    // dots are not an operator
  assert.equal(Calc.looksLikeMath('abc'), false);
  assert.equal(Calc.looksLikeMath(''), false);
  assert.equal(Calc.looksLikeMath('192.168.1.1'), false);
  assert.equal(Calc.looksLikeMath('++'), false);        // operator but no digit
  assert.equal(Calc.looksLikeMath(')'), false);
});

test('evaluate covers the four operators, precedence, parens and power', () => {
  assert.equal(Calc.evaluate('2+2'), 4);
  assert.equal(Calc.evaluate('2-3'), -1);
  assert.equal(Calc.evaluate('2*3'), 6);
  assert.equal(Calc.evaluate('10/4'), 2.5);
  assert.equal(Calc.evaluate('7%4'), 3);
  assert.equal(Calc.evaluate('2^10'), 1024);
  assert.equal(Calc.evaluate('(1+2)*3'), 9);
  assert.equal(Calc.evaluate('-5+3'), -2);
  assert.equal(Calc.evaluate('2 + 3 * 4'), 14);        // precedence, with spaces
  assert.equal(Calc.evaluate('1.5+1'), 2.5);           // a single-dot literal is fine
  assert.equal(Calc.evaluate('3.25*2'), 6.5);
  assert.equal(Calc.evaluate('5'), 5);                 // a single bare token
});

test('evaluate returns null on malformed or non-finite input', () => {
  assert.equal(Calc.evaluate('2+'), null);
  assert.equal(Calc.evaluate('(2+3'), null);
  assert.equal(Calc.evaluate('2 3'), null);
  assert.equal(Calc.evaluate('1/0'), null);            // not finite
  assert.equal(Calc.evaluate(''), null);
  assert.equal(Calc.evaluate('a+b'), null);
  assert.equal(Calc.evaluate('1.2.3'), null);
});

test('format trims float noise and negative zero', () => {
  assert.equal(Calc.format(0.1 + 0.2), '0.3');
  assert.equal(Calc.format(-0), '0');
  assert.equal(Calc.format(2.5), '2.5');
});

test('query yields a copy action with the result', () => {
  const out = Calc.query('  2+2  ', {});
  assert.equal(out.length, 1);
  assert.equal(out[0].title, '4');
  assert.equal(out[0].subtitle, '= 2+2');
  assert.equal(out[0].category, 'Calculator');
  assert.equal(out[0].actions[0].type, 'copy');
  assert.equal(out[0].actions[0].value, '4');
});

test('query prefers the injected qalc backend', () => {
  const out = Calc.query('2+2', { qalc: () => '4.000000' });
  assert.equal(out[0].title, '4.000000');
});

test('query falls back to the internal parser when qalc returns null or throws', () => {
  assert.equal(Calc.query('2+2', { qalc: () => null })[0].title, '4');
  assert.equal(Calc.query('2+2', { qalc: () => { throw new Error('gone'); } })[0].title, '4');
});

test('query returns nothing for non-math or uncomputable input', () => {
  assert.deepEqual(Calc.query('abc', {}), []);
  assert.deepEqual(Calc.query('123', {}), []);
  assert.deepEqual(Calc.query('2+', {}), []);
});

test('an external calcResult wins over everything', () => {
  assert.equal(Calc.query('5 gallons in liters', { calcResult: '18.927 L' })[0].title, '18.927 L');
  assert.equal(Calc.query('2+2', { calcResult: '4', qalc: () => 'x' })[0].title, '4');
});

test('an injected qalc function answers non-arithmetic input', () => {
  assert.equal(Calc.query('sqrt(4)', { qalc: () => '2' })[0].title, '2');
});

test('an empty calcResult falls through to the built-in arithmetic', () => {
  assert.equal(Calc.query('2+2', { calcResult: '' })[0].title, '4');
});

test('needsExternal flags units/functions, not arithmetic or plain words', () => {
  assert.equal(Calc.needsExternal('5 gallons in liters'), true);
  assert.equal(Calc.needsExternal('sqrt(4)'), true);
  assert.equal(Calc.needsExternal('2+2'), false);
  assert.equal(Calc.needsExternal('hello'), false);
  assert.equal(Calc.needsExternal(''), false);
  assert.equal(Calc.needsExternal(null), false);
});
