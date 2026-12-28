export const UNIT_GROUPS = {
  长度: ['mm','cm','m','km'], 质量: ['mg','g','kg','t'], 时间: ['ms','s','min','h','d'],
  速度: ['m/s','km/h'], 面积: ['mm²','cm²','m²','km²'], 体积: ['mL','L','m³'], 温度: ['℃','K'],
  电学: ['mV','V','mA','A','Ω','kΩ','W','kW'], 力学: ['N','kN','Pa','kPa','MPa','J','kJ'], 其他: ['%','°']
};
export const BUILTIN_UNITS = Object.values(UNIT_GROUPS).flat();
const SPECIAL = new Set(['℃','K','%','°']);
const powLabel = n => n === 1 ? '' : n === 2 ? '²' : n === 3 ? '³' : `^${n}`;

export function parseDecimal(value) {
  const s = String(value).trim();
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)) throw Error('请输入有效数字（支持小数和科学计数法）。');
  const [mantissa, expText] = s.toLowerCase().split('e');
  const exp = Number(expText || 0);
  if (!Number.isInteger(exp) || Math.abs(exp) > 1000) throw Error('数值超出支持范围（科学计数法指数最大为 ±1000）。');
  const neg = mantissa.startsWith('-');
  const raw = mantissa.replace(/^[+-]/, '');
  const [whole, frac = ''] = raw.split('.');
  let coefficient = BigInt((whole || '0') + frac);
  let scale = frac.length - exp;
  if (scale < 0) { coefficient *= 10n ** BigInt(-scale); scale = 0; }
  if (scale > 1000) throw Error('数值精度超出支持范围。');
  return { n: neg ? -coefficient : coefficient, scale };
}
const pow10 = n => 10n ** BigInt(n);
function normalized(n, scale) {
  while (scale > 0 && n % 10n === 0n) { n /= 10n; scale--; }
  return { n, scale };
}
export function calculateDecimal(aText, bText, op, precision) {
  const a = parseDecimal(aText), b = parseDecimal(bText);
  if (!Number.isInteger(precision) || precision < 0 || precision > 5) throw Error('小数位数必须为 0～5。');
  let n, scale;
  if (op === '+' || op === '−') {
    scale = Math.max(a.scale, b.scale);
    n = a.n * pow10(scale - a.scale) + (op === '+' ? b.n : -b.n) * pow10(scale - b.scale);
  } else if (op === '×') { n = a.n * b.n; scale = a.scale + b.scale; }
  else if (op === '÷') {
    if (b.n === 0n) throw Error('除数不能为零。');
    const shift = precision + b.scale - a.scale;
    let numerator = a.n, denominator = b.n;
    if (shift >= 0) numerator *= pow10(shift); else denominator *= pow10(-shift);
    let q = numerator / denominator, r = numerator % denominator;
    if ((r < 0n ? -r : r) * 2n >= (denominator < 0n ? -denominator : denominator)) q += (numerator < 0n) !== (denominator < 0n) ? -1n : 1n;
    n = q; scale = precision;
  } else throw Error('不支持的运算符。');
  return normalized(n, scale);
}
export function formatDecimal(value, precision) {
  const n = value.n, scale = value.scale;
  const neg = n < 0n, abs = neg ? -n : n;
  let digits = abs.toString();
  if (scale > precision) {
    const divisor = pow10(scale - precision);
    let q = abs / divisor;
    if (abs % divisor * 2n >= divisor) q++;
    digits = q.toString();
  } else if (scale < precision) digits = (abs * pow10(precision - scale)).toString();
  if (precision) digits = digits.padStart(precision + 1, '0');
  const body = precision ? `${digits.slice(0, -precision) || '0'}.${digits.slice(-precision)}` : digits;
  return `${neg && BigInt(digits) !== 0n ? '-' : ''}${body}`;
}
function parseUnit(unit) {
  const result = new Map();
  if (!unit) return result;
  if (SPECIAL.has(unit)) throw Error(`“${unit}”是特殊单位，暂不支持参与乘除运算。`);
  const parts = unit.replace(/·/g, '*').split('/');
  parts.forEach((part, index) => {
    for (const token of part.split('*').filter(Boolean)) {
      const m = token.match(/^(.*?)(?:\^(-?\d+)|([²³]))?$/u);
      if (!m || !m[1]) throw Error(`单位“${unit}”格式无效。`);
      const base = m[1], exponent = m[2] ? Number(m[2]) : m[3] === '²' ? 2 : m[3] === '³' ? 3 : 1;
      const signed = exponent * (index ? -1 : 1);
      result.set(base, (result.get(base) || 0) + signed);
    }
  });
  return result;
}
export function combineUnits(a, b, op) {
  if (op === '+' || op === '−') {
    if (a && b && a !== b) throw Error(`加减要求单位完全一致（当前为“${a}”和“${b}”）；第一版不自动换算。`);
    return a || b;
  }
  if (!a) {
    if (op === '÷' && b) {
      const denominator = parseUnit(b);
      const negated = [...denominator].map(([base, exponent]) => `${base}${powLabel(exponent)}`).join('·');
      return `1/${negated}`;
    }
    return b;
  }
  if (!b) return a;
  const out = parseUnit(a), rhs = parseUnit(b), sign = op === '×' ? 1 : -1;
  for (const [base, exponent] of rhs) out.set(base, (out.get(base) || 0) + exponent * sign);
  const pos = [], neg = [];
  for (const [base, exponent] of out) {
    if (!exponent) continue;
    const term = `${base}${powLabel(Math.abs(exponent))}`;
    (exponent > 0 ? pos : neg).push(term);
  }
  const numerator = pos.join('·') || (neg.length ? '1' : '');
  return `${numerator}${neg.length ? `/${neg.join('·')}` : ''}`;
}
export function validateUnit(unit) {
  if (!unit) return;
  if (unit.length > 32 || /[\s\u0000-\u001f=+×÷]/u.test(unit)) throw Error('单位最多 32 个字符，且不能包含空格、等号或运算符。');
  if (/[/·*^²³]/u.test(unit)) parseUnit(unit);
}
