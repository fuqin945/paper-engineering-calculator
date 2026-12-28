import { UNIT_GROUPS, BUILTIN_UNITS, calculateDecimal, formatDecimal, combineUnits, validateUnit } from './calculator.js';

const $ = id => document.getElementById(id);
const STORE = { history: 'precision-calc.history.v1', custom: 'precision-calc.units.v1' };
let operator = '+', latest = null, toastTimer;
const read = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; } };
let customUnits = read(STORE.custom, []);
let historyItems = read(STORE.history, []);
if (!Array.isArray(customUnits)) customUnits = [];
if (!Array.isArray(historyItems)) historyItems = [];

function makeUnitSelect(select) {
  const known = BUILTIN_UNITS;
  select.innerHTML = '<option value="">无单位</option>';
  for (const [group, units] of Object.entries(UNIT_GROUPS)) {
    const optgroup = document.createElement('optgroup'); optgroup.label = group;
    units.forEach(unit => { const option = document.createElement('option'); option.value = unit; option.textContent = unit; optgroup.append(option); });
    select.append(optgroup);
  }
  if (customUnits.length) {
    const optgroup = document.createElement('optgroup'); optgroup.label = '自定义';
    customUnits.filter(u => !known.includes(u)).forEach(unit => { const o = document.createElement('option'); o.value = unit; o.textContent = unit; optgroup.append(o); });
    select.append(optgroup);
  }
  const add = document.createElement('option'); add.value = '__add__'; add.textContent = '＋ 添加自定义单位…'; select.append(add);
}
function refreshSelects() { for (const id of ['unitA','unitB']) { const s = $(id), v = s.value; makeUnitSelect(s); s.value = [...BUILTIN_UNITS, ...customUnits].includes(v) ? v : ''; } }
refreshSelects();
for (const id of ['unitA','unitB']) $(id).addEventListener('change', e => {
  if (e.target.value !== '__add__') return;
  const raw = window.prompt('输入自定义单位符号（例如 ppm 或 item）：');
  if (raw === null) { e.target.value = ''; return; }
  const unit = raw.trim();
  try {
    if (!unit) throw Error('单位不能为空。');
    validateUnit(unit);
    if (!customUnits.includes(unit) && !BUILTIN_UNITS.includes(unit)) { customUnits.push(unit); localStorage.setItem(STORE.custom, JSON.stringify(customUnits)); }
    refreshSelects(); e.target.value = unit;
  } catch (error) { showError(error.message); e.target.value = ''; }
});

function displayInput(raw) { return String(raw).trim(); }
function formatExpression(item) {
  const left = `${item.a}${item.unitA ? ` ${item.unitA}` : ''}`;
  const right = `${item.b}${item.unitB ? ` ${item.unitB}` : ''}`;
  return `${left} ${item.op} ${right} = ${item.result}${item.resultUnit ? ` ${item.resultUnit}` : ''}`;
}
function showError(message) { $('error').textContent = message; $('error').hidden = false; }
function clearError() { $('error').hidden = true; $('error').textContent = ''; }
function runCalculation() {
  clearError();
  const a = displayInput($('a').value), b = displayInput($('b').value), precision = Number($('precision').value);
  if (!a || !b) return showError('请填写数字 A 和数字 B。');
  try {
    const value = calculateDecimal(a, b, operator, precision);
    const result = formatDecimal(value, precision);
    const resultUnit = combineUnits($('unitA').value, $('unitB').value, operator);
    latest = { id: crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`, a, unitA: $('unitA').value, op: operator, b, unitB: $('unitB').value, result, resultUnit, precision, timestamp: Date.now() };
    $('equation').textContent = formatExpression(latest); $('resultCard').hidden = false;
    historyItems.unshift(latest); historyItems = historyItems.slice(0, 100); persistHistory(); renderHistory();
  } catch (error) { showError(error.message || '计算失败，请检查输入。'); }
}
function persistHistory() { try { localStorage.setItem(STORE.history, JSON.stringify(historyItems)); } catch { showError('浏览器本地存储不可用，当前历史记录无法保存。'); } }
function escapeText(value) { return String(value); }
function renderHistory() {
  const host = $('history'); host.replaceChildren(); $('historyCount').textContent = String(historyItems.length); $('emptyHistory').hidden = historyItems.length > 0;
  for (const item of historyItems) {
    const row = document.createElement('article'); row.className = 'history-item';
    const main = document.createElement('button'); main.className = 'history-expression'; main.type = 'button'; main.textContent = formatExpression(item); main.title = '加载此记录以修改并重新计算';
    main.addEventListener('click', () => { $('a').value = item.a; $('b').value = item.b; $('unitA').value = item.unitA || ''; $('unitB').value = item.unitB || ''; $('precision').value = item.precision; setOperator(item.op); $('resultCard').hidden = true; $('a').focus(); });
    const actions = document.createElement('div'); actions.className = 'history-actions';
    const copyEq = document.createElement('button'); copyEq.type = 'button'; copyEq.className = 'icon-button'; copyEq.textContent = '算式'; copyEq.title = '复制完整算式'; copyEq.addEventListener('click', () => copyPlain(formatExpression(item), '完整算式已复制'));
    const copyR = document.createElement('button'); copyR.type = 'button'; copyR.className = 'icon-button'; copyR.textContent = '结果'; copyR.title = '仅复制结果'; copyR.addEventListener('click', () => copyPlain(`${item.result}${item.resultUnit ? ` ${item.resultUnit}` : ''}`, '计算结果已复制'));
    actions.append(copyEq, copyR); row.append(main, actions); host.append(row);
  }
}
renderHistory();
function setOperator(op) { operator = op; document.querySelectorAll('#operators button').forEach(button => { const active = button.dataset.op === op; button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active)); }); }
document.querySelectorAll('#operators button').forEach(button => button.addEventListener('click', () => setOperator(button.dataset.op)));
$('calculate').addEventListener('click', runCalculation);
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.target.matches('button,select')) { e.preventDefault(); runCalculation(); } });
async function copyPlain(text, success) {
  try {
    if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') throw Error('当前浏览器不支持安全剪贴板写入。请通过 localhost/HTTPS 打开应用，并允许剪贴板权限。');
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([text], { type: 'text/plain' }) })]);
    showToast(success);
  } catch (error) { showToast(error.message?.includes('Clipboard') || error.name === 'NotAllowedError' ? '复制失败：请允许浏览器剪贴板权限，并通过 localhost 或 HTTPS 使用。' : `复制失败：${error.message || '浏览器拒绝访问剪贴板'}`); }
}
function showToast(message) { const el = $('toast'); el.textContent = message; el.classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('visible'), 2600); }
$('copyEquation').addEventListener('click', () => latest && copyPlain(formatExpression(latest), '完整算式已复制'));
$('copyResult').addEventListener('click', () => latest && copyPlain(`${latest.result}${latest.resultUnit ? ` ${latest.resultUnit}` : ''}`, '计算结果已复制'));
$('clearHistory').addEventListener('click', () => { if (!historyItems.length) return; historyItems = []; persistHistory(); renderHistory(); showToast('历史记录已清空'); });
