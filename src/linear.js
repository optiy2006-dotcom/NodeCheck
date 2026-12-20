// Exact arithmetic for small, linear equations. Nothing in the input is executed.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Linear = factory();
})(globalThis, () => {
  'use strict';
  function gcd(a, b) {
    while (b) [a, b] = [b, a % b];
    return a < 0n ? -a : a;
  }
  function fraction(n, d = 1n) {
    if (!d) throw new Error('Division by zero. Check each denominator.');
    const divisor = gcd(n, d) * (d < 0n ? -1n : 1n);
    return { n: n / divisor, d: d / divisor };
  }
  function number(x) {
    const s = String(x);
    if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) throw new Error('Use a number, decimal or fraction.');
    return fraction(BigInt(s.replace('.', '')), 10n ** BigInt((s.split('.')[1] || '').length));
  }
  const zero = number(0), one = number(1);
  const add = (a, b) => fraction(a.n * b.d + a.d * b.n, a.d * b.d);
  const neg = a => fraction(-a.n, a.d);
  const sub = (a, b) => add(a, neg(b));
  const mul = (a, b) => fraction(a.n * b.n, a.d * b.d);
  const div = (a, b) => fraction(a.n * b.d, a.d * b.n);
  const eq = (a, b) => a.n === b.n && a.d === b.d;
  const str = a => a.d === 1n ? String(a.n) : a.n + '/' + a.d;
  const decimal = a => Number(a.n) / Number(a.d);
  const scale = (row, a) => row.map(x => mul(x, a));
  const sum = (a, b) => a.map((x, i) => add(x, b[i]));
  const diff = (a, b) => a.map((x, i) => sub(x, b[i]));
  const blank = count => Array(count + 1).fill(zero);
  function constant(count, c) {
    const row = blank(count);
    row[count] = number(c);
    return row;
  }
  function variable(count, id) {
    const row = blank(count);
    row[id - 1] = one;
    return row;
  }
  const scalar = row => row.slice(0, -1).every(x => !x.n);
  // A nonzero multiple (including a reversed current convention) is the same equation.
  function equivalent(a, b) {
    const i = b.findIndex(x => x.n);
    if (i < 0 || a.length !== b.length || !a[i].n) return false;
    return a.every((x, j) => eq(mul(x, b[i]), mul(b[j], a[i])));
  }
  function integers(row) {
    const d = row.reduce((v, x) => v / gcd(v, x.d) * x.d, 1n);
    const nums = row.map(x => x.n * (d / x.d));
    const common = nums.reduce(gcd, 0n) || 1n;
    return nums.map(n => fraction(n, common));
  }

  // An expression is represented by [coefficient of V1, ..., constant].
  // Grammar: equation = expression [ '=' expression ], with an implied RHS of 0.
  function parse(raw, count, symbols = {}) {
    if (typeof raw !== 'string' || !raw.trim()) throw new Error('Enter a KCL equation for this node.');
    if (raw.length > 240) throw new Error('Keep this equation within 240 characters.');
    const text = raw.toUpperCase().replace(/[−–]/g, '-').replace(/[×·⋅]/g, '*')
      .replace(/÷/g, '/').replace(/[₀-₉]/g, x => '₀₁₂₃₄₅₆₇₈₉'.indexOf(x))
      .replace(/([VRI])_(?=\d)/g, '$1');
    const tokens = [];
    const pattern = /\s+|(?:\d+(?:\.\d*)?|\.\d+)|[A-Z]+\d*|[()+*/=\-]/gy;
    for (let pos = 0; pos < text.length;) {
      pattern.lastIndex = pos;
      const m = pattern.exec(text);
      if (!m) throw new Error('Unexpected “' + text[pos] + '”. Use +, −, *, / and parentheses.');
      pos = pattern.lastIndex;
      if (m[0].trim()) tokens.push(m[0]);
    }
    if (tokens.filter(t => t === '=').length > 1) throw new Error('Use only one equals sign per equation.');
    let cursor = 0;
    const peek = () => tokens[cursor] || '';
    const take = () => tokens[cursor++];
    function factor() {
      const token = take();
      if (token === '+') return factor();
      if (token === '-') return scale(factor(), neg(one));
      if (token === '(') {
        const value = expression();
        if (take() !== ')') throw new Error('Check for a missing closing parenthesis.');
        return value;
      }
      if (!token || token === '=' || token === ')') throw new Error('A number or variable is missing. Check both sides and the parentheses.');
      if (/^[\d.]/.test(token)) return constant(count, token);
      if (/^V[1-9]$/.test(token) && +token[1] <= count) return variable(count, +token[1]);
      if (Object.hasOwn(symbols, token)) return constant(count, symbols[token]);
      if (/^[A-Z]/.test(token)) throw new Error('Unknown symbol ' + token + '. Use the node and component names on the diagram, without units.');
      throw new Error('Expected a number, a node voltage or an opening parenthesis.');
    }
    function product() {
      let left = factor();
      while (peek() === '*' || peek() === '/' || /^[A-Z(]/.test(peek())) {
        const op = (peek() === '*' || peek() === '/') ? take() : '*';
        const right = factor();
        if (op === '/') {
          if (!scalar(right)) throw new Error('A voltage cannot be in the denominator. Divide the voltage drop by the resistance.');
          left = scale(left, div(one, right[count]));
        } else if (scalar(right)) left = scale(left, right[count]);
        else if (scalar(left)) left = scale(right, left[count]);
        else throw new Error('Two unknown voltages cannot be multiplied in a linear KCL equation.');
      }
      return left;
    }
    function expression() {
      let left = product();
      while (peek() === '+' || peek() === '-') {
        const op = take();
        const right = product();
        left = op === '+' ? sum(left, right) : diff(left, right);
      }
      return left;
    }
    let row = expression();
    if (peek() === '=') {
      take();
      row = diff(row, expression());
    }
    if (peek()) throw new Error('Unexpected “' + peek() + '”. Check your operators and parentheses.');
    return row;
  }

  // Forward elimination and back substitution also yield a trace for the worked solution.
  function solve(rows) {
    const n = rows.length;
    const work = rows.map(integers);
    const operations = [], values = Array(n), substitutions = [];
    for (let k = 0; k < n; k++) {
      const pivot = work.findIndex((r, i) => i >= k && r[k].n);
      if (pivot < 0) throw new Error('No unique solution. Check connections to the reference node.');
      if (pivot !== k) {
        [work[pivot], work[k]] = [work[k], work[pivot]];
        operations.push({swap: [pivot, k]});
      }
      for (let i = k + 1; i < n; i++) {
        if (!work[i][k].n) continue;
        const factor = div(work[i][k], work[k][k]);
        work[i] = integers(diff(work[i], scale(work[k], factor)));
        operations.push({i, k, factor, row: work[i]});
      }
    }
    for (let i = n - 1; i >= 0; i--) {
      let rhs = neg(work[i][n]);
      for (let j = i + 1; j < n; j++) rhs = sub(rhs, mul(work[i][j], values[j]));
      values[i] = div(rhs, work[i][i]);
      substitutions.push({i, row: work[i], rhs, value: values[i]});
    }
    return {operations, substitutions, values};
  }
  return {number, zero, one, add, neg, sub, mul, div, eq, str, decimal, scale, sum, diff,
    blank, variable, constant, scalar, equivalent, integers, parse, solve};
});
