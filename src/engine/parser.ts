import { QuboProblem, normalizeUpperTriangular } from './qubo';

/**
 * Linear polynomial representation: constTerm + sum_i coeffs[i] * x_i
 * where variables are 0-indexed (x1 -> index 0).
 */
interface LinearPoly {
  constTerm: number;
  coeffs: Map<number, number>;
}

/**
 * Quadratic polynomial representation over binary x_i in {0,1} (using x_i^2 = x_i):
 * offset + sum_i linear[i]*x_i + sum_{i<j} quad[i,j]*x_i*x_j
 */
interface QuadPoly {
  offset: number;
  linear: Map<number, number>;
  quad: Map<string, number>; // key "i,j" with i < j
}

function addToQuad(target: QuadPoly, src: QuadPoly, scale = 1): void {
  target.offset += src.offset * scale;
  for (const [k, v] of src.linear) {
    target.linear.set(k, (target.linear.get(k) ?? 0) + v * scale);
  }
  for (const [k, v] of src.quad) {
    target.quad.set(k, (target.quad.get(k) ?? 0) + v * scale);
  }
}

function multiplyQuad(a: QuadPoly, b: QuadPoly): QuadPoly | null {
  // Check degree: we only support products whose total degree <= 2
  const aHasQuad = Array.from(a.quad.values()).some((v) => Math.abs(v) > 1e-9);
  const bHasQuad = Array.from(b.quad.values()).some((v) => Math.abs(v) > 1e-9);
  const aHasLin = Array.from(a.linear.values()).some((v) => Math.abs(v) > 1e-9);
  const bHasLin = Array.from(b.linear.values()).some((v) => Math.abs(v) > 1e-9);

  if ((aHasQuad && (bHasLin || bHasQuad)) || (bHasQuad && (aHasLin || aHasQuad))) {
    return null; // Degree > 2 not representable in pure QUBO without slack vars
  }

  const out: QuadPoly = {
    offset: a.offset * b.offset,
    linear: new Map(),
    quad: new Map(),
  };

  // a.offset * b
  addToQuad(out, b, a.offset);
  out.offset -= a.offset * b.offset; // already added above

  // b.offset * a (excluding const*const)
  for (const [i, v] of a.linear) {
    out.linear.set(i, (out.linear.get(i) ?? 0) + v * b.offset);
  }
  for (const [k, v] of a.quad) {
    out.quad.set(k, (out.quad.get(k) ?? 0) + v * b.offset);
  }

  // a.linear * b.linear using binary idempotence x_i^2 = x_i
  for (const [i, vi] of a.linear) {
    for (const [j, vj] of b.linear) {
      const prod = vi * vj;
      if (Math.abs(prod) < 1e-12) continue;
      if (i === j) {
        out.linear.set(i, (out.linear.get(i) ?? 0) + prod);
      } else {
        const u = Math.min(i, j);
        const v = Math.max(i, j);
        const key = `${u},${v}`;
        out.quad.set(key, (out.quad.get(key) ?? 0) + prod);
      }
    }
  }

  return out;
}

type Token =
  | { type: 'num'; value: number }
  | { type: 'var'; index: number }
  | { type: 'op'; value: '+' | '-' | '*' | '^' }
  | { type: 'lparen' }
  | { type: 'rparen' };

function tokenize(input: string): Token[] | string {
  const tokens: Token[] = [];
  let i = 0;
  const s = input.trim();

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let end = i;
      while (end < s.length && /[0-9.]/.test(s[end])) end++;
      const val = Number(s.slice(i, end));
      if (Number.isNaN(val)) return `Invalid number "${s.slice(i, end)}"`;
      tokens.push({ type: 'num', value: val });
      i = end;
      continue;
    }
    if (ch === 'x' || ch === 'X') {
      let end = i + 1;
      if (s[end] === '_') end++;
      const numStart = end;
      while (end < s.length && /[0-9]/.test(s[end])) end++;
      if (numStart === end) return 'Variables must be numbered like x1, x2, ...';
      const idx = parseInt(s.slice(numStart, end), 10);
      if (idx < 1 || idx > 8) return `Variable x${idx} out of range (use x1 through x8)`;
      tokens.push({ type: 'var', index: idx - 1 });
      i = end;
      continue;
    }
    return `Unexpected character "${ch}"`;
  }

  // Insert implicit '*' tokens where needed: num var, num (, ) (, ) var, var var, var (
  const expanded: Token[] = [];
  for (let k = 0; k < tokens.length; k++) {
    const curr = tokens[k];
    const prev = expanded[expanded.length - 1];
    if (prev) {
      const prevEndsAtom =
        prev.type === 'num' || prev.type === 'var' || prev.type === 'rparen';
      const currStartsAtom =
        curr.type === 'var' || curr.type === 'lparen' || curr.type === 'num';
      if (prevEndsAtom && currStartsAtom && !(prev.type === 'num' && curr.type === 'num')) {
        expanded.push({ type: 'op', value: '*' });
      }
    }
    expanded.push(curr);
  }
  return expanded;
}

export interface ParsedQuboResult {
  problem?: QuboProblem;
  error?: string;
}

/**
 * Parse a user-typed QUBO expression like:
 * "2*x1 + 3*x2 + 5*x3 + 4*x4 + 4*(x1 + x2 + x3 + x4 - 2)^2"
 */
export function parseQuboFormula(formula: string, minVars = 2): ParsedQuboResult {
  if (!formula.trim()) {
    return { error: 'Enter a QUBO expression using variables x1, x2, ...' };
  }

  const tokRes = tokenize(formula);
  if (typeof tokRes === 'string') return { error: tokRes };
  const tokens = tokRes;

  let pos = 0;

  function peek(): Token | undefined {
    return tokens[pos];
  }

  function consume(): Token {
    return tokens[pos++];
  }

  function parseExpr(): QuadPoly | string {
    let left = parseTerm();
    if (typeof left === 'string') return left;

    while (true) {
      const t = peek();
      if (t && t.type === 'op' && (t.value === '+' || t.value === '-')) {
        consume();
        const right = parseTerm();
        if (typeof right === 'string') return right;
        addToQuad(left, right, t.value === '+' ? 1 : -1);
      } else {
        break;
      }
    }
    return left;
  }

  function parseTerm(): QuadPoly | string {
    let left = parseUnary();
    if (typeof left === 'string') return left;

    while (true) {
      const t = peek();
      if (t && t.type === 'op' && t.value === '*') {
        consume();
        const right = parseUnary();
        if (typeof right === 'string') return right;
        const prod = multiplyQuad(left, right);
        if (!prod) return 'Expression exceeds quadratic degree (xᵢ·xⱼ·xₖ terms are not QUBO)';
        left = prod;
      } else {
        break;
      }
    }
    return left;
  }

  function parseUnary(): QuadPoly | string {
    const t = peek();
    if (t && t.type === 'op' && (t.value === '+' || t.value === '-')) {
      consume();
      const inner = parseUnary();
      if (typeof inner === 'string') return inner;
      if (t.value === '-') {
        const neg: QuadPoly = { offset: 0, linear: new Map(), quad: new Map() };
        addToQuad(neg, inner, -1);
        return neg;
      }
      return inner;
    }
    return parsePower();
  }

  function parsePower(): QuadPoly | string {
    const base = parsePrimary();
    if (typeof base === 'string') return base;

    const t = peek();
    if (t && t.type === 'op' && t.value === '^') {
      consume();
      const expTok = peek();
      if (!expTok || expTok.type !== 'num' || !Number.isInteger(expTok.value)) {
        return 'Exponents must be 1 or 2 (e.g., (x1 + x2 - 1)^2)';
      }
      consume();
      if (expTok.value === 1) return base;
      if (expTok.value === 2) {
        const sq = multiplyQuad(base, base);
        if (!sq) return 'Cannot square a quadratic term (degree would exceed 2)';
        return sq;
      }
      if (expTok.value === 0) {
        return { offset: 1, linear: new Map(), quad: new Map() };
      }
      return 'Only ^2 (squaring) is supported in QUBO formulas';
    }
    return base;
  }

  function parsePrimary(): QuadPoly | string {
    const t = peek();
    if (!t) return 'Unexpected end of expression';

    if (t.type === 'num') {
      consume();
      return { offset: t.value, linear: new Map(), quad: new Map() };
    }
    if (t.type === 'var') {
      consume();
      const linear = new Map<number, number>();
      linear.set(t.index, 1);
      return { offset: 0, linear, quad: new Map() };
    }
    if (t.type === 'lparen') {
      consume();
      const inner = parseExpr();
      if (typeof inner === 'string') return inner;
      const close = peek();
      if (!close || close.type !== 'rparen') return 'Missing closing parenthesis ")"';
      consume();
      return inner;
    }
    return 'Unexpected token in expression';
  }

  const parsed = parseExpr();
  if (typeof parsed === 'string') return { error: parsed };
  if (pos < tokens.length) return { error: 'Unexpected trailing symbols in expression' };

  // Determine highest variable index referenced
  let maxIdx = minVars - 1;
  for (const idx of parsed.linear.keys()) maxIdx = Math.max(maxIdx, idx);
  for (const key of parsed.quad.keys()) {
    const [a, b] = key.split(',').map(Number);
    maxIdx = Math.max(maxIdx, a, b);
  }
  const n = Math.min(8, Math.max(minVars, maxIdx + 1));

  const Q = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (const [i, v] of parsed.linear) {
    if (i < n) Q[i][i] += v;
  }
  for (const [key, v] of parsed.quad) {
    const [i, j] = key.split(',').map(Number);
    if (i < n && j < n) Q[i][j] += v;
  }

  // Keep unused LinearPoly import avoided if needed
  const _unused: LinearPoly | null = null;
  void _unused;

  return {
    problem: {
      id: 'formula-custom',
      title: 'Formulated QUBO',
      n,
      labels: Array.from({ length: n }, (_, idx) => `x${idx + 1}`),
      Q: normalizeUpperTriangular(Q),
      offset: parsed.offset,
    },
  };
}
