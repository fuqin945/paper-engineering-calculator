import test from 'node:test';
import assert from 'node:assert/strict';
const { calculateDecimal, formatDecimal, combineUnits, parseDecimal } = await import('../src/calculator.js');
const calc = (a,b,op,p=2) => formatDecimal(calculateDecimal(a,b,op,p),p);
test('four operations and requested trailing zeros', () => {
  assert.equal(calc('7','8','+'), '15.00'); assert.equal(calc('7','8','−'), '-1.00');
  assert.equal(calc('7','8','×'), '56.00'); assert.equal(calc('7','8','÷'), '0.88');
  assert.equal(calc('10','3','÷',0), '3'); assert.equal(calc('10','3','÷',1), '3.3');
  assert.equal(calc('10','3','÷',2), '3.33'); assert.equal(calc('10','3','÷',3), '3.333');
  assert.equal(calc('10','3','÷',4), '3.3333'); assert.equal(calc('10','3','÷',5), '3.33333');
  assert.equal(calc('12','8','+',1), '20.0');
});
test('decimal inputs, negatives, exponents, no binary floating error', () => {
  assert.equal(calc('0.1','0.2','+'), '0.30'); assert.equal(calc('1.005','0','+',2), '1.01');
  assert.equal(calc('-1.25','0.5','×',3), '-0.625'); assert.equal(calc('-10','4','÷',2), '-2.50');
  assert.equal(calc('1e3','2.5e-1','×',1), '250.0'); assert.equal(parseDecimal('.5').n, 5n);
});
test('division by zero and invalid values are rejected', () => {
  assert.throws(() => calculateDecimal('1','0','÷',2), /除数/); assert.throws(() => calculateDecimal('abc','1','+',2), /有效数字/);
});
test('unit compatibility and unit algebra', () => {
  assert.equal(combineUnits('kg','kg','+'), 'kg'); assert.throws(() => combineUnits('kg','g','+'), /不自动换算/);
  assert.equal(combineUnits('kg','kg','×'), 'kg²'); assert.equal(combineUnits('m','m','×'), 'm²');
  assert.equal(combineUnits('N','m','×'), 'N·m'); assert.equal(combineUnits('m','s','÷'), 'm/s');
  assert.equal(combineUnits('kg','m³','÷'), 'kg/m³'); assert.equal(combineUnits('m/s','s','×'), 'm');
  assert.equal(combineUnits('','s','÷'), '1/s');
  assert.throws(() => combineUnits('℃','s','×'), /特殊单位/); assert.throws(() => combineUnits('%','kg','÷'), /特殊单位/);
  assert.equal(combineUnits('widget','s','×'), 'widget·s');
});
