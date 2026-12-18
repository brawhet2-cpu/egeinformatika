import { CodeTestCase, PythonRunResult, TestCaseRunResult } from '../types';

type TokenType =
  | 'NUMBER'
  | 'STRING'
  | 'FSTRING'
  | 'NAME'
  | 'OP'
  | 'NEWLINE'
  | 'INDENT'
  | 'DEDENT'
  | 'EOF';

interface Token {
  type: TokenType;
  value: string;
  line: number;
}

const KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'break', 'continue', 'def', 'elif',
  'else', 'for', 'from', 'if', 'import', 'in', 'is', 'lambda', 'not', 'or',
  'pass', 'return', 'while', 'global',
]);

const TWO_CHAR_OPS = new Set([
  '==', '!=', '<=', '>=', '//', '**', '+=', '-=', '*=', '/=', '%=', '<<', '>>', '->',
]);
const THREE_CHAR_OPS = new Set(['//=', '**=']);

class PyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PyError';
  }
}

class ReturnSignal {
  constructor(public value: PyVal) {}
}
class BreakSignal {}
class ContinueSignal {}

type PyVal =
  | number
  | string
  | boolean
  | null
  | PyList
  | PyTuple
  | PySet
  | PyDict
  | PyFunc
  | PyBuiltin
  | PyModule;

interface PyList {
  __type: 'list';
  items: PyVal[];
}
interface PyTuple {
  __type: 'tuple';
  items: PyVal[];
}
interface PySet {
  __type: 'set';
  items: PyVal[];
}
interface PyDict {
  __type: 'dict';
  entries: Map<string, { key: PyVal; value: PyVal }>;
}
interface PyFunc {
  __type: 'func';
  name: string;
  params: { name: string; defaultExpr?: Expr }[];
  body: Stmt[];
  closure: Env;
  memo?: Map<string, PyVal>;
}
interface PyBuiltin {
  __type: 'builtin';
  name: string;
  fn: (args: PyVal[], kwargs: Record<string, PyVal>, ctx: ExecContext) => PyVal;
}
interface PyModule {
  __type: 'module';
  name: string;
  attrs: Record<string, PyVal>;
}

const mkList = (items: PyVal[]): PyList => ({ __type: 'list', items });
const mkTuple = (items: PyVal[]): PyTuple => ({ __type: 'tuple', items });
const mkSet = (items: PyVal[]): PySet => {
  const res: PyVal[] = [];
  for (const item of items) {
    if (!res.some((x) => pyEquals(x, item))) res.push(item);
  }
  return { __type: 'set', items: res };
};
const mkDict = (): PyDict => ({ __type: 'dict', entries: new Map() });

function isPyObj(v: PyVal): v is PyList | PyTuple | PySet | PyDict | PyFunc | PyBuiltin | PyModule {
  return typeof v === 'object' && v !== null && '__type' in v;
}

function keyHash(v: PyVal): string {
  if (v === null) return 'none';
  if (typeof v === 'boolean') return `num:${v ? 1 : 0}`;
  if (typeof v === 'number') return `num:${v}`;
  if (typeof v === 'string') return `str:${v}`;
  if (isPyObj(v) && v.__type === 'tuple') {
    return `tup:(${v.items.map(keyHash).join(',')})`;
  }
  throw new PyError('TypeError: Нехэшируемый тип данных в качестве ключа');
}

function pyTruthy(v: PyVal): boolean {
  if (v === null || v === false) return false;
  if (v === true) return true;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') return v.length > 0;
  if (isPyObj(v)) {
    if (v.__type === 'list' || v.__type === 'tuple' || v.__type === 'set') return v.items.length > 0;
    if (v.__type === 'dict') return v.entries.size > 0;
  }
  return true;
}

function pyEquals(a: PyVal, b: PyVal): boolean {
  if (a === b) return true;
  if (typeof a === 'boolean' && typeof b === 'number') return (a ? 1 : 0) === b;
  if (typeof a === 'number' && typeof b === 'boolean') return a === (b ? 1 : 0);
  if (isPyObj(a) && isPyObj(b) && a.__type === b.__type) {
    if (a.__type === 'list' && b.__type === 'list') {
      return a.items.length === b.items.length && a.items.every((x, i) => pyEquals(x, b.items[i]));
    }
    if (a.__type === 'tuple' && b.__type === 'tuple') {
      return a.items.length === b.items.length && a.items.every((x, i) => pyEquals(x, b.items[i]));
    }
    if (a.__type === 'set' && b.__type === 'set') {
      return a.items.length === b.items.length && a.items.every((x) => b.items.some((y) => pyEquals(x, y)));
    }
    if (a.__type === 'dict' && b.__type === 'dict') {
      if (a.entries.size !== b.entries.size) return false;
      for (const [k, entry] of a.entries.entries()) {
        const other = b.entries.get(k);
        if (!other || !pyEquals(entry.value, other.value)) return false;
      }
      return true;
    }
  }
  return false;
}

function pyCompare(a: PyVal, b: PyVal): number {
  const an = typeof a === 'boolean' ? (a ? 1 : 0) : a;
  const bn = typeof b === 'boolean' ? (b ? 1 : 0) : b;
  if (typeof an === 'number' && typeof bn === 'number') {
    return an < bn ? -1 : an > bn ? 1 : 0;
  }
  if (typeof a === 'string' && typeof b === 'string') {
    return a < b ? -1 : a > b ? 1 : 0;
  }
  if (isPyObj(a) && isPyObj(b) && (a.__type === 'list' || a.__type === 'tuple') && a.__type === b.__type) {
    const len = Math.min(a.items.length, b.items.length);
    for (let i = 0; i < len; i++) {
      const c = pyCompare(a.items[i], b.items[i]);
      if (c !== 0) return c;
    }
    return a.items.length < b.items.length ? -1 : a.items.length > b.items.length ? 1 : 0;
  }
  throw new PyError('TypeError: Невозможно сравнить эти типы данных');
}

function pyStr(v: PyVal, repr = false): string {
  if (v === null) return 'None';
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (typeof v === 'number') {
    if (Object.is(v, -0)) return '0';
    return String(v);
  }
  if (typeof v === 'string') {
    if (!repr) return v;
    return `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  }
  if (isPyObj(v)) {
    if (v.__type === 'list') return `[${v.items.map((x) => pyStr(x, true)).join(', ')}]`;
    if (v.__type === 'tuple') {
      if (v.items.length === 1) return `(${pyStr(v.items[0], true)},)`;
      return `(${v.items.map((x) => pyStr(x, true)).join(', ')})`;
    }
    if (v.__type === 'set') {
      if (v.items.length === 0) return 'set()';
      return `{${v.items.map((x) => pyStr(x, true)).join(', ')}}`;
    }
    if (v.__type === 'dict') {
      const parts: string[] = [];
      for (const { key, value } of v.entries.values()) {
        parts.push(`${pyStr(key, true)}: ${pyStr(value, true)}`);
      }
      return `{${parts.join(', ')}}`;
    }
    if (v.__type === 'func') return `<function ${v.name}>`;
    if (v.__type === 'builtin') return `<built-in function ${v.name}>`;
    if (v.__type === 'module') return `<module '${v.name}'>`;
  }
  return String(v);
}

function toIterable(v: PyVal): PyVal[] {
  if (typeof v === 'string') return Array.from(v);
  if (isPyObj(v)) {
    if (v.__type === 'list' || v.__type === 'tuple' || v.__type === 'set') return [...v.items];
    if (v.__type === 'dict') return Array.from(v.entries.values()).map((e) => e.key);
  }
  throw new PyError('TypeError: Объект не является итерируемым');
}

function toNum(v: PyVal): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  throw new PyError('TypeError: Ожидалось число');
}

// ==========================================
// LEXER
// ==========================================

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  const rawLines = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const indentStack: number[] = [0];
  let parenDepth = 0;

  for (let lineIdx = 0; lineIdx < rawLines.length; lineIdx++) {
    const lineNum = lineIdx + 1;
    const line = rawLines[lineIdx];

    // Check blank or comment-only line
    let i = 0;
    let indent = 0;
    while (i < line.length && (line[i] === ' ' || line[i] === '\t')) {
      indent += line[i] === '\t' ? 4 : 1;
      i++;
    }
    if (i >= line.length || line[i] === '#') {
      continue;
    }

    if (parenDepth === 0) {
      const currentIndent = indentStack[indentStack.length - 1];
      if (indent > currentIndent) {
        indentStack.push(indent);
        tokens.push({ type: 'INDENT', value: '', line: lineNum });
      } else if (indent < currentIndent) {
        while (indentStack.length > 1 && indentStack[indentStack.length - 1] > indent) {
          indentStack.pop();
          tokens.push({ type: 'DEDENT', value: '', line: lineNum });
        }
        if (indentStack[indentStack.length - 1] !== indent) {
          throw new PyError(`IndentationError (строка ${lineNum}): Неверный уровень отступа`);
        }
      }
    }

    while (i < line.length) {
      const ch = line[i];
      if (ch === ' ' || ch === '\t') {
        i++;
        continue;
      }
      if (ch === '#') break;

      // f-string or raw string
      if ((ch === 'f' || ch === 'F') && (line[i + 1] === '"' || line[i + 1] === "'")) {
        const quote = line[i + 1];
        i += 2;
        let str = '';
        while (i < line.length && line[i] !== quote) {
          if (line[i] === '\\' && i + 1 < line.length) {
            const nxt = line[i + 1];
            str += nxt === 'n' ? '\n' : nxt === 't' ? '\t' : nxt === '\\' ? '\\' : nxt;
            i += 2;
          } else {
            str += line[i++];
          }
        }
        if (i >= line.length) throw new PyError(`SyntaxError (строка ${lineNum}): Незакрытая f-строка`);
        i++;
        tokens.push({ type: 'FSTRING', value: str, line: lineNum });
        continue;
      }

      // String literal
      if (ch === '"' || ch === "'") {
        const quote = ch;
        const triple = line.slice(i, i + 3) === quote.repeat(3);
        i += triple ? 3 : 1;
        let str = '';
        while (i < line.length) {
          if (triple && line.slice(i, i + 3) === quote.repeat(3)) {
            i += 3;
            break;
          }
          if (!triple && line[i] === quote) {
            i++;
            break;
          }
          if (line[i] === '\\' && i + 1 < line.length) {
            const nxt = line[i + 1];
            str += nxt === 'n' ? '\n' : nxt === 't' ? '\t' : nxt === '\\' ? '\\' : nxt;
            i += 2;
          } else {
            str += line[i++];
          }
        }
        tokens.push({ type: 'STRING', value: str, line: lineNum });
        continue;
      }

      // Number
      if (/[0-9]/.test(ch)) {
        let start = i;
        if (ch === '0' && i + 1 < line.length && /[bBoOxX]/.test(line[i + 1])) {
          i += 2;
          while (i < line.length && /[0-9a-fA-F_]/.test(line[i])) i++;
        } else {
          while (i < line.length && /[0-9_]/.test(line[i])) i++;
          if (line[i] === '.' && /[0-9]/.test(line[i + 1] || '')) {
            i++;
            while (i < line.length && /[0-9_]/.test(line[i])) i++;
          }
          if (line[i] === 'e' || line[i] === 'E') {
            i++;
            if (line[i] === '+' || line[i] === '-') i++;
            while (i < line.length && /[0-9]/.test(line[i])) i++;
          }
        }
        tokens.push({ type: 'NUMBER', value: line.slice(start, i).replace(/_/g, ''), line: lineNum });
        continue;
      }

      // Identifier / keyword (including Cyrillic names just in case)
      if (/[a-zA-Z_а-яА-ЯёЁ]/.test(ch)) {
        let start = i;
        while (i < line.length && /[a-zA-Z0-9_а-яА-ЯёЁ]/.test(line[i])) i++;
        tokens.push({ type: 'NAME', value: line.slice(start, i), line: lineNum });
        continue;
      }

      // 3-char ops
      const op3 = line.slice(i, i + 3);
      if (THREE_CHAR_OPS.has(op3)) {
        tokens.push({ type: 'OP', value: op3, line: lineNum });
        i += 3;
        continue;
      }

      // 2-char ops
      const op2 = line.slice(i, i + 2);
      if (TWO_CHAR_OPS.has(op2)) {
        tokens.push({ type: 'OP', value: op2, line: lineNum });
        i += 2;
        continue;
      }

      // 1-char ops/delimiters
      if ('+-*/%=<>()[]{}:,.;@&|^~'.includes(ch)) {
        if ('([{'.includes(ch)) parenDepth++;
        if (')]}'.includes(ch)) parenDepth = Math.max(0, parenDepth - 1);
        tokens.push({ type: 'OP', value: ch, line: lineNum });
        i++;
        continue;
      }

      throw new PyError(`SyntaxError (строка ${lineNum}): Неожиданный символ '${ch}'`);
    }

    if (parenDepth === 0) {
      tokens.push({ type: 'NEWLINE', value: '\n', line: lineNum });
    }
  }

  while (indentStack.length > 1) {
    indentStack.pop();
    tokens.push({ type: 'DEDENT', value: '', line: rawLines.length + 1 });
  }
  tokens.push({ type: 'EOF', value: '', line: rawLines.length + 1 });
  return tokens;
}

// ==========================================
// AST DEFINITIONS
// ==========================================

type Stmt =
  | { kind: 'expr'; expr: Expr }
  | { kind: 'assign'; target: Target; value: Expr }
  | { kind: 'augassign'; target: Target; op: string; value: Expr }
  | { kind: 'if'; branches: { test: Expr; body: Stmt[] }[]; elseBody: Stmt[] }
  | { kind: 'while'; test: Expr; body: Stmt[] }
  | { kind: 'for'; target: Target; iter: Expr; body: Stmt[] }
  | { kind: 'def'; name: string; params: { name: string; defaultExpr?: Expr }[]; body: Stmt[]; decorators: string[] }
  | { kind: 'return'; value: Expr | null }
  | { kind: 'break' }
  | { kind: 'continue' }
  | { kind: 'pass' }
  | { kind: 'global'; names: string[] }
  | { kind: 'import'; module: string; alias?: string }
  | { kind: 'fromImport'; module: string; names: { name: string; alias?: string }[] };

type Target =
  | { kind: 'var'; name: string }
  | { kind: 'tuple'; items: Target[] }
  | { kind: 'index'; obj: Expr; index: Expr };

interface CompClause {
  target: Target;
  iter: Expr;
  ifs: Expr[];
}

type Expr =
  | { kind: 'num'; value: number }
  | { kind: 'str'; value: string }
  | { kind: 'fstr'; raw: string }
  | { kind: 'bool'; value: boolean }
  | { kind: 'none' }
  | { kind: 'var'; name: string }
  | { kind: 'list'; items: Expr[] }
  | { kind: 'tuple'; items: Expr[] }
  | { kind: 'set'; items: Expr[] }
  | { kind: 'dict'; pairs: { key: Expr; value: Expr }[] }
  | { kind: 'listcomp'; expr: Expr; clauses: CompClause[]; asSet?: boolean }
  | { kind: 'unary'; op: string; arg: Expr }
  | { kind: 'binop'; op: string; left: Expr; right: Expr }
  | { kind: 'boolop'; op: 'and' | 'or'; left: Expr; right: Expr }
  | { kind: 'compare'; left: Expr; ops: string[]; comparators: Expr[] }
  | { kind: 'ternary'; test: Expr; body: Expr; orelse: Expr }
  | { kind: 'call'; callee: Expr; args: { expr: Expr; star?: boolean }[]; kwargs: { name: string; expr: Expr }[] }
  | { kind: 'attr'; obj: Expr; attr: string }
  | { kind: 'subscript'; obj: Expr; index: Expr }
  | { kind: 'slice'; obj: Expr; start: Expr | null; stop: Expr | null; step: Expr | null }
  | { kind: 'lambda'; params: string[]; body: Expr };

// ==========================================
// PARSER
// ==========================================

class Parser {
  private pos = 0;
  constructor(private tokens: Token[]) {}

  private peek(offset = 0): Token {
    return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
  }
  private consume(): Token {
    return this.tokens[this.pos++];
  }
  private match(type: TokenType, value?: string): boolean {
    const t = this.peek();
    if (t.type === type && (value === undefined || t.value === value)) {
      this.pos++;
      return true;
    }
    return false;
  }
  private expect(type: TokenType, value?: string): Token {
    const t = this.peek();
    if (t.type === type && (value === undefined || t.value === value)) {
      return this.consume();
    }
    throw new PyError(
      `SyntaxError (строка ${t.line}): Ожидалось '${value ?? type}', получено '${t.value || t.type}'`
    );
  }
  private skipNewlines() {
    while (this.match('NEWLINE')) {
      // skip
    }
  }

  parseProgram(): Stmt[] {
    const stmts: Stmt[] = [];
    this.skipNewlines();
    while (this.peek().type !== 'EOF') {
      stmts.push(...this.parseStmt());
      this.skipNewlines();
    }
    return stmts;
  }

  private parseBlock(): Stmt[] {
    this.expect('OP', ':');
    if (this.peek().type !== 'NEWLINE') {
      const inline = this.parseSimpleStmts();
      this.match('NEWLINE');
      return inline;
    }
    this.skipNewlines();
    this.expect('INDENT');
    const stmts: Stmt[] = [];
    while (this.peek().type !== 'DEDENT' && this.peek().type !== 'EOF') {
      stmts.push(...this.parseStmt());
      this.skipNewlines();
    }
    this.match('DEDENT');
    return stmts;
  }

  private parseStmt(): Stmt[] {
    const t = this.peek();
    if (t.type === 'OP' && t.value === '@') {
      const decorators: string[] = [];
      while (this.match('OP', '@')) {
        let dec = this.expect('NAME').value;
        while (this.match('OP', '.')) {
          dec += '.' + this.expect('NAME').value;
        }
        if (this.match('OP', '(')) {
          while (!this.match('OP', ')') && this.peek().type !== 'EOF') {
            this.consume();
          }
        }
        decorators.push(dec);
        this.skipNewlines();
      }
      return [this.parseDef(decorators)];
    }
    if (t.type === 'NAME') {
      if (t.value === 'if') return [this.parseIf()];
      if (t.value === 'while') return [this.parseWhile()];
      if (t.value === 'for') return [this.parseFor()];
      if (t.value === 'def') return [this.parseDef([])];
    }
    const simple = this.parseSimpleStmts();
    if (this.peek().type !== 'EOF' && this.peek().type !== 'DEDENT') {
      this.expect('NEWLINE');
    }
    return simple;
  }

  private parseSimpleStmts(): Stmt[] {
    const stmts: Stmt[] = [this.parseSingleSimpleStmt()];
    while (this.match('OP', ';')) {
      if (this.peek().type === 'NEWLINE' || this.peek().type === 'EOF') break;
      stmts.push(this.parseSingleSimpleStmt());
    }
    return stmts;
  }

  private parseSingleSimpleStmt(): Stmt {
    const t = this.peek();
    if (t.type === 'NAME') {
      if (t.value === 'return') {
        this.consume();
        if (this.peek().type === 'NEWLINE' || this.peek().type === 'EOF' || (this.peek().type === 'OP' && this.peek().value === ';')) {
          return { kind: 'return', value: null };
        }
        return { kind: 'return', value: this.parseTupleOrExpr() };
      }
      if (t.value === 'break') {
        this.consume();
        return { kind: 'break' };
      }
      if (t.value === 'continue') {
        this.consume();
        return { kind: 'continue' };
      }
      if (t.value === 'pass') {
        this.consume();
        return { kind: 'pass' };
      }
      if (t.value === 'global') {
        this.consume();
        const names = [this.expect('NAME').value];
        while (this.match('OP', ',')) names.push(this.expect('NAME').value);
        return { kind: 'global', names };
      }
      if (t.value === 'import') {
        this.consume();
        const mod = this.expect('NAME').value;
        let alias: string | undefined;
        if (this.match('NAME', 'as')) alias = this.expect('NAME').value;
        return { kind: 'import', module: mod, alias };
      }
      if (t.value === 'from') {
        this.consume();
        const mod = this.expect('NAME').value;
        this.expect('NAME', 'import');
        const names: { name: string; alias?: string }[] = [];
        if (this.match('OP', '*')) {
          names.push({ name: '*' });
        } else {
          do {
            const name = this.expect('NAME').value;
            let alias: string | undefined;
            if (this.match('NAME', 'as')) alias = this.expect('NAME').value;
            names.push({ name, alias });
          } while (this.match('OP', ','));
        }
        return { kind: 'fromImport', module: mod, names };
      }
    }

    const left = this.parseTupleOrExpr();
    const next = this.peek();
    if (next.type === 'OP' && next.value === '=') {
      this.consume();
      const right = this.parseTupleOrExpr();
      return { kind: 'assign', target: this.exprToTarget(left), value: right };
    }
    if (next.type === 'OP' && ['+=', '-=', '*=', '/=', '//=', '%=', '**='].includes(next.value)) {
      this.consume();
      const right = this.parseTupleOrExpr();
      return { kind: 'augassign', target: this.exprToTarget(left), op: next.value, value: right };
    }
    return { kind: 'expr', expr: left };
  }

  private exprToTarget(expr: Expr): Target {
    if (expr.kind === 'var') return { kind: 'var', name: expr.name };
    if (expr.kind === 'tuple' || expr.kind === 'list') {
      return { kind: 'tuple', items: expr.items.map((x) => this.exprToTarget(x)) };
    }
    if (expr.kind === 'subscript') {
      return { kind: 'index', obj: expr.obj, index: expr.index };
    }
    throw new PyError('SyntaxError: Нельзя присвоить значение этому выражению');
  }

  private parseIf(): Stmt {
    this.expect('NAME', 'if');
    const branches: { test: Expr; body: Stmt[] }[] = [];
    const test = this.parseExpr();
    const body = this.parseBlock();
    branches.push({ test, body });
    while (this.peek().type === 'NAME' && this.peek().value === 'elif') {
      this.consume();
      const elifTest = this.parseExpr();
      const elifBody = this.parseBlock();
      branches.push({ test: elifTest, body: elifBody });
    }
    let elseBody: Stmt[] = [];
    if (this.peek().type === 'NAME' && this.peek().value === 'else') {
      this.consume();
      elseBody = this.parseBlock();
    }
    return { kind: 'if', branches, elseBody };
  }

  private parseWhile(): Stmt {
    this.expect('NAME', 'while');
    const test = this.parseExpr();
    const body = this.parseBlock();
    return { kind: 'while', test, body };
  }

  private parseFor(): Stmt {
    this.expect('NAME', 'for');
    const target = this.parseForTarget();
    this.expect('NAME', 'in');
    const iter = this.parseTupleOrExpr();
    const body = this.parseBlock();
    return { kind: 'for', target, iter, body };
  }

  private parseForTarget(): Target {
    const first: Target = this.match('OP', '(')
      ? (() => {
          const inner = this.parseForTarget();
          this.expect('OP', ')');
          return inner;
        })()
      : { kind: 'var', name: this.expect('NAME').value };
    if (this.peek().type === 'OP' && this.peek().value === ',') {
      const items: Target[] = [first];
      while (this.match('OP', ',')) {
        if (this.peek().type === 'NAME' && this.peek().value === 'in') break;
        items.push({ kind: 'var', name: this.expect('NAME').value });
      }
      return { kind: 'tuple', items };
    }
    return first;
  }

  private parseDef(decorators: string[]): Stmt {
    this.expect('NAME', 'def');
    const name = this.expect('NAME').value;
    this.expect('OP', '(');
    const params: { name: string; defaultExpr?: Expr }[] = [];
    if (!this.match('OP', ')')) {
      do {
        if (this.peek().type === 'OP' && this.peek().value === ')') break;
        const pName = this.expect('NAME').value;
        let defaultExpr: Expr | undefined;
        if (this.match('OP', '=')) {
          defaultExpr = this.parseExpr();
        }
        params.push({ name: pName, defaultExpr });
      } while (this.match('OP', ','));
      this.expect('OP', ')');
    }
    const body = this.parseBlock();
    return { kind: 'def', name, params, body, decorators };
  }

  private parseTupleOrExpr(): Expr {
    const first = this.parseExpr();
    if (this.peek().type === 'OP' && this.peek().value === ',') {
      const items: Expr[] = [first];
      while (this.match('OP', ',')) {
        const nxt = this.peek();
        if (
          nxt.type === 'NEWLINE' ||
          nxt.type === 'EOF' ||
          (nxt.type === 'OP' && [')', ']', '}', '=', ':', ';'].includes(nxt.value))
        ) {
          break;
        }
        items.push(this.parseExpr());
      }
      return { kind: 'tuple', items };
    }
    return first;
  }

  parseExpr(): Expr {
    if (this.peek().type === 'NAME' && this.peek().value === 'lambda') {
      this.consume();
      const params: string[] = [];
      if (!(this.peek().type === 'OP' && this.peek().value === ':')) {
        do {
          params.push(this.expect('NAME').value);
        } while (this.match('OP', ','));
      }
      this.expect('OP', ':');
      const body = this.parseExpr();
      return { kind: 'lambda', params, body };
    }
    const expr = this.parseOr();
    if (this.peek().type === 'NAME' && this.peek().value === 'if') {
      this.consume();
      const test = this.parseOr();
      this.expect('NAME', 'else');
      const orelse = this.parseExpr();
      return { kind: 'ternary', test, body: expr, orelse };
    }
    return expr;
  }

  private parseOr(): Expr {
    let left = this.parseAnd();
    while (this.match('NAME', 'or')) {
      left = { kind: 'boolop', op: 'or', left, right: this.parseAnd() };
    }
    return left;
  }

  private parseAnd(): Expr {
    let left = this.parseNot();
    while (this.match('NAME', 'and')) {
      left = { kind: 'boolop', op: 'and', left, right: this.parseNot() };
    }
    return left;
  }

  private parseNot(): Expr {
    if (this.match('NAME', 'not')) {
      return { kind: 'unary', op: 'not', arg: this.parseNot() };
    }
    return this.parseCompare();
  }

  private parseCompare(): Expr {
    const left = this.parseBitOr();
    const ops: string[] = [];
    const comparators: Expr[] = [];
    while (true) {
      const t = this.peek();
      if (t.type === 'OP' && ['==', '!=', '<', '<=', '>', '>='].includes(t.value)) {
        ops.push(this.consume().value);
        comparators.push(this.parseBitOr());
      } else if (t.type === 'NAME' && t.value === 'in') {
        this.consume();
        ops.push('in');
        comparators.push(this.parseBitOr());
      } else if (t.type === 'NAME' && t.value === 'not' && this.peek(1).type === 'NAME' && this.peek(1).value === 'in') {
        this.consume();
        this.consume();
        ops.push('not in');
        comparators.push(this.parseBitOr());
      } else if (t.type === 'NAME' && t.value === 'is') {
        this.consume();
        if (this.match('NAME', 'not')) {
          ops.push('is not');
        } else {
          ops.push('is');
        }
        comparators.push(this.parseBitOr());
      } else {
        break;
      }
    }
    if (ops.length === 0) return left;
    return { kind: 'compare', left, ops, comparators };
  }

  private parseBitOr(): Expr {
    let left = this.parseBitXor();
    while (this.match('OP', '|')) {
      left = { kind: 'binop', op: '|', left, right: this.parseBitXor() };
    }
    return left;
  }

  private parseBitXor(): Expr {
    let left = this.parseBitAnd();
    while (this.match('OP', '^')) {
      left = { kind: 'binop', op: '^', left, right: this.parseBitAnd() };
    }
    return left;
  }

  private parseBitAnd(): Expr {
    let left = this.parseShift();
    while (this.match('OP', '&')) {
      left = { kind: 'binop', op: '&', left, right: this.parseShift() };
    }
    return left;
  }

  private parseShift(): Expr {
    let left = this.parseAdd();
    while (this.peek().type === 'OP' && (this.peek().value === '<<' || this.peek().value === '>>')) {
      const op = this.consume().value;
      left = { kind: 'binop', op, left, right: this.parseAdd() };
    }
    return left;
  }

  private parseAdd(): Expr {
    let left = this.parseMul();
    while (this.peek().type === 'OP' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.consume().value;
      left = { kind: 'binop', op, left, right: this.parseMul() };
    }
    return left;
  }

  private parseMul(): Expr {
    let left = this.parseUnary();
    while (this.peek().type === 'OP' && ['*', '/', '//', '%'].includes(this.peek().value)) {
      const op = this.consume().value;
      left = { kind: 'binop', op, left, right: this.parseUnary() };
    }
    return left;
  }

  private parseUnary(): Expr {
    if (this.peek().type === 'OP' && ['+', '-', '~'].includes(this.peek().value)) {
      const op = this.consume().value;
      return { kind: 'unary', op, arg: this.parseUnary() };
    }
    return this.parsePower();
  }

  private parsePower(): Expr {
    const left = this.parsePostfix();
    if (this.match('OP', '**')) {
      return { kind: 'binop', op: '**', left, right: this.parseUnary() };
    }
    return left;
  }

  private parsePostfix(): Expr {
    let expr = this.parsePrimary();
    while (true) {
      if (this.match('OP', '(')) {
        const args: { expr: Expr; star?: boolean }[] = [];
        const kwargs: { name: string; expr: Expr }[] = [];
        if (!this.match('OP', ')')) {
          do {
            if (this.peek().type === 'OP' && this.peek().value === ')') break;
            if (this.match('OP', '*')) {
              args.push({ expr: this.parseExpr(), star: true });
            } else if (
              this.peek().type === 'NAME' &&
              this.peek(1).type === 'OP' &&
              this.peek(1).value === '='
            ) {
              const name = this.consume().value;
              this.consume(); // =
              kwargs.push({ name, expr: this.parseExpr() });
            } else {
              const argExpr = this.parseExpr();
              // Generator expression as single argument: sum(x for x in ...)
              if (this.peek().type === 'NAME' && this.peek().value === 'for') {
                const clauses = this.parseCompClauses();
                args.push({ expr: { kind: 'listcomp', expr: argExpr, clauses } });
              } else {
                args.push({ expr: argExpr });
              }
            }
          } while (this.match('OP', ','));
          this.expect('OP', ')');
        }
        expr = { kind: 'call', callee: expr, args, kwargs };
      } else if (this.match('OP', '.')) {
        const attr = this.expect('NAME').value;
        expr = { kind: 'attr', obj: expr, attr };
      } else if (this.match('OP', '[')) {
        let start: Expr | null = null;
        let stop: Expr | null = null;
        let step: Expr | null = null;
        let isSlice = false;
        if (!(this.peek().type === 'OP' && this.peek().value === ':')) {
          start = this.parseExpr();
        }
        if (this.match('OP', ':')) {
          isSlice = true;
          if (!(this.peek().type === 'OP' && (this.peek().value === ':' || this.peek().value === ']'))) {
            stop = this.parseExpr();
          }
          if (this.match('OP', ':')) {
            if (!(this.peek().type === 'OP' && this.peek().value === ']')) {
              step = this.parseExpr();
            }
          }
        }
        this.expect('OP', ']');
        if (isSlice) {
          expr = { kind: 'slice', obj: expr, start, stop, step };
        } else {
          expr = { kind: 'subscript', obj: expr, index: start! };
        }
      } else {
        break;
      }
    }
    return expr;
  }

  private parseCompClauses(): CompClause[] {
    const clauses: CompClause[] = [];
    while (this.match('NAME', 'for')) {
      const target = this.parseForTarget();
      this.expect('NAME', 'in');
      const iter = this.parseOr();
      const ifs: Expr[] = [];
      while (this.match('NAME', 'if')) {
        ifs.push(this.parseOr());
      }
      clauses.push({ target, iter, ifs });
    }
    return clauses;
  }

  private parsePrimary(): Expr {
    const t = this.peek();
    if (t.type === 'NUMBER') {
      this.consume();
      const v = t.value.toLowerCase();
      if (v.startsWith('0b')) return { kind: 'num', value: parseInt(v.slice(2), 2) };
      if (v.startsWith('0o')) return { kind: 'num', value: parseInt(v.slice(2), 8) };
      if (v.startsWith('0x')) return { kind: 'num', value: parseInt(v.slice(2), 16) };
      return { kind: 'num', value: Number(v) };
    }
    if (t.type === 'STRING') {
      this.consume();
      return { kind: 'str', value: t.value };
    }
    if (t.type === 'FSTRING') {
      this.consume();
      return { kind: 'fstr', raw: t.value };
    }
    if (t.type === 'NAME') {
      this.consume();
      if (t.value === 'True') return { kind: 'bool', value: true };
      if (t.value === 'False') return { kind: 'bool', value: false };
      if (t.value === 'None') return { kind: 'none' };
      return { kind: 'var', name: t.value };
    }
    if (this.match('OP', '(')) {
      if (this.match('OP', ')')) return { kind: 'tuple', items: [] };
      const first = this.parseExpr();
      if (this.peek().type === 'NAME' && this.peek().value === 'for') {
        const clauses = this.parseCompClauses();
        this.expect('OP', ')');
        return { kind: 'listcomp', expr: first, clauses };
      }
      if (this.match('OP', ',')) {
        const items: Expr[] = [first];
        while (!(this.peek().type === 'OP' && this.peek().value === ')')) {
          items.push(this.parseExpr());
          if (!this.match('OP', ',')) break;
        }
        this.expect('OP', ')');
        return { kind: 'tuple', items };
      }
      this.expect('OP', ')');
      return first;
    }
    if (this.match('OP', '[')) {
      if (this.match('OP', ']')) return { kind: 'list', items: [] };
      const first = this.parseExpr();
      if (this.peek().type === 'NAME' && this.peek().value === 'for') {
        const clauses = this.parseCompClauses();
        this.expect('OP', ']');
        return { kind: 'listcomp', expr: first, clauses };
      }
      const items: Expr[] = [first];
      while (this.match('OP', ',')) {
        if (this.peek().type === 'OP' && this.peek().value === ']') break;
        items.push(this.parseExpr());
      }
      this.expect('OP', ']');
      return { kind: 'list', items };
    }
    if (this.match('OP', '{')) {
      if (this.match('OP', '}')) return { kind: 'dict', pairs: [] };
      const first = this.parseExpr();
      if (this.match('OP', ':')) {
        const val = this.parseExpr();
        const pairs = [{ key: first, value: val }];
        while (this.match('OP', ',')) {
          if (this.peek().type === 'OP' && this.peek().value === '}') break;
          const k = this.parseExpr();
          this.expect('OP', ':');
          const v = this.parseExpr();
          pairs.push({ key: k, value: v });
        }
        this.expect('OP', '}');
        return { kind: 'dict', pairs };
      }
      if (this.peek().type === 'NAME' && this.peek().value === 'for') {
        const clauses = this.parseCompClauses();
        this.expect('OP', '}');
        return { kind: 'listcomp', expr: first, clauses, asSet: true };
      }
      const items: Expr[] = [first];
      while (this.match('OP', ',')) {
        if (this.peek().type === 'OP' && this.peek().value === '}') break;
        items.push(this.parseExpr());
      }
      this.expect('OP', '}');
      return { kind: 'set', items };
    }
    throw new PyError(`SyntaxError (строка ${t.line}): Неожиданный токен '${t.value || t.type}'`);
  }
}

// ==========================================
// ENVIRONMENT & EVALUATOR
// ==========================================

class Env {
  vars = new Map<string, PyVal>();
  globals = new Set<string>();
  constructor(public parent: Env | null = null) {}

  get(name: string): PyVal {
    if (this.vars.has(name)) return this.vars.get(name)!;
    if (this.parent) return this.parent.get(name);
    throw new PyError(`NameError: Имя '${name}' не определено`);
  }

  set(name: string, val: PyVal, rootEnv: Env) {
    if (this.globals.has(name)) {
      rootEnv.vars.set(name, val);
    } else {
      this.vars.set(name, val);
    }
  }
}

interface ExecContext {
  stdout: string[];
  stdinLines: string[];
  stdinIdx: number;
  steps: number;
  maxSteps: number;
  depth: number;
  maxDepth: number;
  rootEnv: Env;
}

function tick(ctx: ExecContext) {
  ctx.steps++;
  if (ctx.steps > ctx.maxSteps) {
    throw new PyError('TimeoutError: Программа выполняется слишком долго (возможно, бесконечный цикл)');
  }
}

function buildModules(): Record<string, PyModule> {
  const mathMod: PyModule = {
    __type: 'module',
    name: 'math',
    attrs: {
      pi: Math.PI,
      e: Math.E,
      sqrt: { __type: 'builtin', name: 'sqrt', fn: ([x]) => Math.sqrt(toNum(x)) },
      ceil: { __type: 'builtin', name: 'ceil', fn: ([x]) => Math.ceil(toNum(x)) },
      floor: { __type: 'builtin', name: 'floor', fn: ([x]) => Math.floor(toNum(x)) },
      fabs: { __type: 'builtin', name: 'fabs', fn: ([x]) => Math.abs(toNum(x)) },
      gcd: {
        __type: 'builtin',
        name: 'gcd',
        fn: (args) => {
          const gcd2 = (a: number, b: number): number => {
            a = Math.abs(Math.trunc(a));
            b = Math.abs(Math.trunc(b));
            while (b !== 0) {
              const t = b;
              b = a % b;
              a = t;
            }
            return a;
          };
          return args.map(toNum).reduce((acc, v) => gcd2(acc, v), 0);
        },
      },
      prod: {
        __type: 'builtin',
        name: 'prod',
        fn: ([it]) => toIterable(it).reduce<number>((a, b) => a * toNum(b), 1),
      },
      factorial: {
        __type: 'builtin',
        name: 'factorial',
        fn: ([n]) => {
          const k = Math.trunc(toNum(n));
          if (k < 0) throw new PyError('ValueError: Факториал не определён для отрицательных чисел');
          let r = 1;
          for (let i = 2; i <= k; i++) r *= i;
          return r;
        },
      },
    },
  };

  const itertoolsMod: PyModule = {
    __type: 'module',
    name: 'itertools',
    attrs: {
      product: {
        __type: 'builtin',
        name: 'product',
        fn: (args, kwargs, ctx) => {
          const repeat = kwargs.repeat !== undefined ? Math.trunc(toNum(kwargs.repeat)) : 1;
          const basePools = args.map(toIterable);
          const pools: PyVal[][] = [];
          for (let r = 0; r < repeat; r++) pools.push(...basePools);
          let result: PyVal[][] = [[]];
          for (const pool of pools) {
            const next: PyVal[][] = [];
            for (const prefix of result) {
              for (const item of pool) {
                tick(ctx);
                next.push([...prefix, item]);
              }
            }
            result = next;
          }
          return mkList(result.map((arr) => mkTuple(arr)));
        },
      },
      permutations: {
        __type: 'builtin',
        name: 'permutations',
        fn: (args, _kwargs, ctx) => {
          const pool = toIterable(args[0]);
          const r = args.length > 1 && args[1] !== null ? Math.trunc(toNum(args[1])) : pool.length;
          const res: PyVal[] = [];
          const used = new Array(pool.length).fill(false);
          const current: PyVal[] = [];
          const backtrack = () => {
            if (current.length === r) {
              tick(ctx);
              res.push(mkTuple([...current]));
              return;
            }
            for (let i = 0; i < pool.length; i++) {
              if (!used[i]) {
                used[i] = true;
                current.push(pool[i]);
                backtrack();
                current.pop();
                used[i] = false;
              }
            }
          };
          if (r >= 0 && r <= pool.length) backtrack();
          return mkList(res);
        },
      },
      combinations: {
        __type: 'builtin',
        name: 'combinations',
        fn: (args, _kwargs, ctx) => {
          const pool = toIterable(args[0]);
          const r = Math.trunc(toNum(args[1]));
          const res: PyVal[] = [];
          const current: PyVal[] = [];
          const backtrack = (start: number) => {
            if (current.length === r) {
              tick(ctx);
              res.push(mkTuple([...current]));
              return;
            }
            for (let i = start; i < pool.length; i++) {
              current.push(pool[i]);
              backtrack(i + 1);
              current.pop();
            }
          };
          if (r >= 0 && r <= pool.length) backtrack(0);
          return mkList(res);
        },
      },
    },
  };

  const functoolsMod: PyModule = {
    __type: 'module',
    name: 'functools',
    attrs: {
      lru_cache: { __type: 'builtin', name: 'lru_cache', fn: (args) => args[0] ?? null },
      cache: { __type: 'builtin', name: 'cache', fn: (args) => args[0] ?? null },
    },
  };

  const fnmatchMod: PyModule = {
    __type: 'module',
    name: 'fnmatch',
    attrs: {
      fnmatch: {
        __type: 'builtin',
        name: 'fnmatch',
        fn: ([nameVal, patVal]) => {
          const text = pyStr(nameVal ?? '');
          const pat = pyStr(patVal ?? '');
          let rx = '^';
          for (let i = 0; i < pat.length; i++) {
            const ch = pat[i];
            if (ch === '*') rx += '.*';
            else if (ch === '?') rx += '.';
            else rx += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&');
          }
          rx += '$';
          return new RegExp(rx).test(text);
        },
      },
    },
  };

  return { math: mathMod, itertools: itertoolsMod, functools: functoolsMod, fnmatch: fnmatchMod };
}

function createBuiltins(ctx: ExecContext): Map<string, PyVal> {
  const map = new Map<string, PyVal>();
  const def = (name: string, fn: PyBuiltin['fn']) => {
    map.set(name, { __type: 'builtin', name, fn });
  };

  def('print', (args, kwargs) => {
    const sep = kwargs.sep !== undefined ? pyStr(kwargs.sep) : ' ';
    const end = kwargs.end !== undefined ? pyStr(kwargs.end) : '\n';
    ctx.stdout.push(args.map((a) => pyStr(a)).join(sep) + end);
    return null;
  });

  def('input', (args) => {
    if (args.length > 0) ctx.stdout.push(pyStr(args[0]));
    if (ctx.stdinIdx < ctx.stdinLines.length) {
      return ctx.stdinLines[ctx.stdinIdx++];
    }
    return '';
  });

  def('len', ([v]) => {
    if (typeof v === 'string') return v.length;
    if (isPyObj(v)) {
      if (v.__type === 'list' || v.__type === 'tuple' || v.__type === 'set') return v.items.length;
      if (v.__type === 'dict') return v.entries.size;
    }
    throw new PyError('TypeError: У этого объекта нет длины len()');
  });

  def('range', (args) => {
    let start = 0, stop = 0, step = 1;
    if (args.length === 1) {
      stop = Math.trunc(toNum(args[0]));
    } else if (args.length === 2) {
      start = Math.trunc(toNum(args[0]));
      stop = Math.trunc(toNum(args[1]));
    } else if (args.length === 3) {
      start = Math.trunc(toNum(args[0]));
      stop = Math.trunc(toNum(args[1]));
      step = Math.trunc(toNum(args[2]));
    } else {
      throw new PyError('TypeError: range() принимает от 1 до 3 аргументов');
    }
    if (step === 0) throw new PyError('ValueError: Шаг range() не может быть равен 0');
    const items: number[] = [];
    if (step > 0) {
      for (let i = start; i < stop; i += step) {
        if (items.length > 100000) throw new PyError('MemoryError: Слишком большой диапазон range()');
        items.push(i);
      }
    } else {
      for (let i = start; i > stop; i += step) {
        if (items.length > 100000) throw new PyError('MemoryError: Слишком большой диапазон range()');
        items.push(i);
      }
    }
    return mkList(items);
  });

  def('int', (args) => {
    if (args.length === 0) return 0;
    if (args.length === 2) {
      const base = Math.trunc(toNum(args[1]));
      const str = pyStr(args[0]).trim();
      const parsed = parseInt(str, base);
      if (Number.isNaN(parsed)) throw new PyError(`ValueError: Невозможно перевести '${str}' в систему с основанием ${base}`);
      return parsed;
    }
    const v = args[0];
    if (typeof v === 'number') return Math.trunc(v);
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (typeof v === 'string') {
      const n = parseInt(v.trim(), 10);
      if (Number.isNaN(n)) throw new PyError(`ValueError: Невозможно преобразовать '${v}' в int`);
      return n;
    }
    throw new PyError('TypeError: Невозможно преобразовать в int');
  });

  def('float', (args) => {
    if (args.length === 0) return 0;
    const v = args[0];
    if (typeof v === 'number') return v;
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (typeof v === 'string') {
      const n = Number(v.trim());
      if (Number.isNaN(n)) throw new PyError(`ValueError: Невозможно преобразовать '${v}' в float`);
      return n;
    }
    throw new PyError('TypeError: Невозможно преобразовать в float');
  });

  def('str', (args) => (args.length === 0 ? '' : pyStr(args[0])));
  def('bool', (args) => (args.length === 0 ? false : pyTruthy(args[0])));
  def('list', (args) => (args.length === 0 ? mkList([]) : mkList(toIterable(args[0]))));
  def('tuple', (args) => (args.length === 0 ? mkTuple([]) : mkTuple(toIterable(args[0]))));
  def('set', (args) => (args.length === 0 ? mkSet([]) : mkSet(toIterable(args[0]))));
  def('dict', () => mkDict());
  def('abs', ([v]) => Math.abs(toNum(v)));
  def('round', (args) => {
    const num = toNum(args[0]);
    if (args.length === 1) return Math.round(num);
    const digits = Math.trunc(toNum(args[1]));
    const factor = Math.pow(10, digits);
    return Math.round(num * factor) / factor;
  });
  def('pow', (args) => {
    const a = toNum(args[0]);
    const b = toNum(args[1]);
    if (args.length === 3) {
      const m = toNum(args[2]);
      let res = 1;
      let base = ((a % m) + m) % m;
      let exp = Math.trunc(b);
      while (exp > 0) {
        if (exp % 2 === 1) res = (res * base) % m;
        base = (base * base) % m;
        exp = Math.floor(exp / 2);
      }
      return res;
    }
    return Math.pow(a, b);
  });
  def('divmod', ([a, b]) => {
    const x = toNum(a);
    const y = toNum(b);
    const q = Math.floor(x / y);
    const r = x - q * y;
    return mkTuple([q, r]);
  });

  def('sum', (args) => {
    const items = toIterable(args[0]);
    let acc = args.length > 1 ? toNum(args[1]) : 0;
    for (const item of items) acc += toNum(item);
    return acc;
  });

  def('min', (args, kwargs) => {
    const items = args.length === 1 ? toIterable(args[0]) : args;
    if (items.length === 0) throw new PyError('ValueError: min() получил пустую последовательность');
    const keyFn = kwargs.key;
    let best = items[0];
    let bestKey = keyFn ? callCallable(keyFn, [best], {}, ctx) : best;
    for (let i = 1; i < items.length; i++) {
      const k = keyFn ? callCallable(keyFn, [items[i]], {}, ctx) : items[i];
      if (pyCompare(k, bestKey) < 0) {
        best = items[i];
        bestKey = k;
      }
    }
    return best;
  });

  def('max', (args, kwargs) => {
    const items = args.length === 1 ? toIterable(args[0]) : args;
    if (items.length === 0) throw new PyError('ValueError: max() получил пустую последовательность');
    const keyFn = kwargs.key;
    let best = items[0];
    let bestKey = keyFn ? callCallable(keyFn, [best], {}, ctx) : best;
    for (let i = 1; i < items.length; i++) {
      const k = keyFn ? callCallable(keyFn, [items[i]], {}, ctx) : items[i];
      if (pyCompare(k, bestKey) > 0) {
        best = items[i];
        bestKey = k;
      }
    }
    return best;
  });

  def('sorted', (args, kwargs) => {
    const items = toIterable(args[0]);
    const reverse = kwargs.reverse !== undefined ? pyTruthy(kwargs.reverse) : false;
    const keyFn = kwargs.key;
    const decorated = items.map((item, idx) => ({
      item,
      idx,
      key: keyFn ? callCallable(keyFn, [item], {}, ctx) : item,
    }));
    decorated.sort((a, b) => {
      const c = pyCompare(a.key, b.key);
      if (c !== 0) return reverse ? -c : c;
      return a.idx - b.idx;
    });
    return mkList(decorated.map((d) => d.item));
  });

  def('reversed', ([v]) => mkList(toIterable(v).reverse()));

  def('enumerate', (args) => {
    const items = toIterable(args[0]);
    const start = args.length > 1 ? Math.trunc(toNum(args[1])) : 0;
    return mkList(items.map((item, i) => mkTuple([start + i, item])));
  });

  def('zip', (args) => {
    const lists = args.map(toIterable);
    const len = lists.length === 0 ? 0 : Math.min(...lists.map((l) => l.length));
    const res: PyVal[] = [];
    for (let i = 0; i < len; i++) {
      res.push(mkTuple(lists.map((l) => l[i])));
    }
    return mkList(res);
  });

  def('bin', ([v]) => {
    const n = Math.trunc(toNum(v));
    return n < 0 ? '-0b' + (-n).toString(2) : '0b' + n.toString(2);
  });
  def('oct', ([v]) => {
    const n = Math.trunc(toNum(v));
    return n < 0 ? '-0o' + (-n).toString(8) : '0o' + n.toString(8);
  });
  def('hex', ([v]) => {
    const n = Math.trunc(toNum(v));
    return n < 0 ? '-0x' + (-n).toString(16) : '0x' + n.toString(16);
  });
  def('ord', ([v]) => {
    if (typeof v !== 'string' || v.length !== 1) throw new PyError('TypeError: ord() ожидает один символ');
    return v.charCodeAt(0);
  });
  def('chr', ([v]) => String.fromCharCode(Math.trunc(toNum(v))));
  def('all', ([v]) => toIterable(v).every(pyTruthy));
  def('any', ([v]) => toIterable(v).some(pyTruthy));

  def('map', ([fn, it]) => {
    const items = toIterable(it);
    return mkList(items.map((item) => callCallable(fn, [item], {}, ctx)));
  });

  def('filter', ([fn, it]) => {
    const items = toIterable(it);
    return mkList(items.filter((item) => pyTruthy(fn === null ? item : callCallable(fn, [item], {}, ctx))));
  });

  return map;
}

function callCallable(callee: PyVal, args: PyVal[], kwargs: Record<string, PyVal>, ctx: ExecContext): PyVal {
  tick(ctx);
  if (isPyObj(callee) && callee.__type === 'builtin') {
    return callee.fn(args, kwargs, ctx);
  }
  if (isPyObj(callee) && callee.__type === 'func') {
    let cacheKey: string | null = null;
    if (callee.memo && Object.keys(kwargs).length === 0) {
      cacheKey = args.map(keyHash).join('|');
      if (callee.memo.has(cacheKey)) {
        return callee.memo.get(cacheKey)!;
      }
    }
    if (ctx.depth > ctx.maxDepth) {
      throw new PyError('RecursionError: Превышена максимальная глубина рекурсии');
    }
    const fnEnv = new Env(callee.closure);
    for (let i = 0; i < callee.params.length; i++) {
      const p = callee.params[i];
      if (i < args.length) {
        fnEnv.vars.set(p.name, args[i]);
      } else if (p.name in kwargs) {
        fnEnv.vars.set(p.name, kwargs[p.name]);
      } else if (p.defaultExpr) {
        fnEnv.vars.set(p.name, evalExpr(p.defaultExpr, callee.closure, ctx));
      } else {
        throw new PyError(`TypeError: Функция ${callee.name}() не получила обязательный аргумент '${p.name}'`);
      }
    }
    ctx.depth++;
    let result: PyVal = null;
    try {
      execBlock(callee.body, fnEnv, ctx);
    } catch (e) {
      if (e instanceof ReturnSignal) {
        result = e.value;
      } else {
        ctx.depth--;
        throw e;
      }
    }
    ctx.depth--;
    if (callee.memo && cacheKey !== null) {
      callee.memo.set(cacheKey, result);
    }
    return result;
  }
  throw new PyError('TypeError: Объект не является вызываемой функцией');
}

function assignTarget(target: Target, value: PyVal, env: Env, ctx: ExecContext) {
  if (target.kind === 'var') {
    env.set(target.name, value, ctx.rootEnv);
    return;
  }
  if (target.kind === 'tuple') {
    const items = toIterable(value);
    if (items.length !== target.items.length) {
      throw new PyError(`ValueError: Ожидалось ${target.items.length} значений для распаковки, получено ${items.length}`);
    }
    for (let i = 0; i < target.items.length; i++) {
      assignTarget(target.items[i], items[i], env, ctx);
    }
    return;
  }
  if (target.kind === 'index') {
    const obj = evalExpr(target.obj, env, ctx);
    const idx = evalExpr(target.index, env, ctx);
    if (isPyObj(obj) && obj.__type === 'list') {
      let i = Math.trunc(toNum(idx));
      if (i < 0) i += obj.items.length;
      if (i < 0 || i >= obj.items.length) throw new PyError('IndexError: Индекс списка вне диапазона');
      obj.items[i] = value;
      return;
    }
    if (isPyObj(obj) && obj.__type === 'dict') {
      obj.entries.set(keyHash(idx), { key: idx, value });
      return;
    }
    throw new PyError('TypeError: Объект не поддерживает присваивание по индексу');
  }
}

function applyBinOp(op: string, a: PyVal, b: PyVal): PyVal {
  if (op === '+') {
    if (typeof a === 'string' && typeof b === 'string') return a + b;
    if (isPyObj(a) && isPyObj(b) && a.__type === 'list' && b.__type === 'list') {
      return mkList([...a.items, ...b.items]);
    }
    if (isPyObj(a) && isPyObj(b) && a.__type === 'tuple' && b.__type === 'tuple') {
      return mkTuple([...a.items, ...b.items]);
    }
    return toNum(a) + toNum(b);
  }
  if (op === '-') {
    if (isPyObj(a) && isPyObj(b) && a.__type === 'set' && b.__type === 'set') {
      return mkSet(a.items.filter((x) => !b.items.some((y) => pyEquals(x, y))));
    }
    return toNum(a) - toNum(b);
  }
  if (op === '*') {
    if (typeof a === 'string' && typeof b === 'number') return a.repeat(Math.max(0, Math.trunc(b)));
    if (typeof b === 'string' && typeof a === 'number') return b.repeat(Math.max(0, Math.trunc(a)));
    if (isPyObj(a) && a.__type === 'list' && typeof b === 'number') {
      const res: PyVal[] = [];
      const times = Math.max(0, Math.trunc(b));
      for (let i = 0; i < times; i++) res.push(...a.items);
      return mkList(res);
    }
    if (isPyObj(b) && b.__type === 'list' && typeof a === 'number') {
      const res: PyVal[] = [];
      const times = Math.max(0, Math.trunc(a));
      for (let i = 0; i < times; i++) res.push(...b.items);
      return mkList(res);
    }
    return toNum(a) * toNum(b);
  }
  if (op === '/') {
    const denom = toNum(b);
    if (denom === 0) throw new PyError('ZeroDivisionError: Деление на ноль');
    return toNum(a) / denom;
  }
  if (op === '//') {
    const denom = toNum(b);
    if (denom === 0) throw new PyError('ZeroDivisionError: Целочисленное деление на ноль');
    return Math.floor(toNum(a) / denom);
  }
  if (op === '%') {
    const denom = toNum(b);
    if (denom === 0) throw new PyError('ZeroDivisionError: Остаток от деления на ноль');
    const x = toNum(a);
    return x - Math.floor(x / denom) * denom;
  }
  if (op === '**') return Math.pow(toNum(a), toNum(b));
  if (op === '&') {
    if (isPyObj(a) && isPyObj(b) && a.__type === 'set' && b.__type === 'set') {
      return mkSet(a.items.filter((x) => b.items.some((y) => pyEquals(x, y))));
    }
    return Math.trunc(toNum(a)) & Math.trunc(toNum(b));
  }
  if (op === '|') {
    if (isPyObj(a) && isPyObj(b) && a.__type === 'set' && b.__type === 'set') {
      return mkSet([...a.items, ...b.items]);
    }
    return Math.trunc(toNum(a)) | Math.trunc(toNum(b));
  }
  if (op === '^') return Math.trunc(toNum(a)) ^ Math.trunc(toNum(b));
  if (op === '<<') return Math.trunc(toNum(a)) << Math.trunc(toNum(b));
  if (op === '>>') return Math.trunc(toNum(a)) >> Math.trunc(toNum(b));
  throw new PyError(`Неподдерживаемый оператор '${op}'`);
}

function getAttr(obj: PyVal, attr: string, ctx: ExecContext): PyVal {
  if (isPyObj(obj) && obj.__type === 'module') {
    if (attr in obj.attrs) return obj.attrs[attr];
    throw new PyError(`AttributeError: В модуле '${obj.name}' нет атрибута '${attr}'`);
  }

  if (typeof obj === 'string') {
    const methods: Record<string, PyBuiltin['fn']> = {
      count: ([sub]) => {
        const needle = pyStr(sub);
        if (needle === '') return obj.length + 1;
        let count = 0;
        let idx = 0;
        while ((idx = obj.indexOf(needle, idx)) !== -1) {
          count++;
          idx += needle.length;
        }
        return count;
      },
      replace: (args) => {
        const oldStr = pyStr(args[0]);
        const newStr = pyStr(args[1]);
        const maxCount = args.length > 2 ? Math.trunc(toNum(args[2])) : Infinity;
        if (maxCount <= 0) return obj;
        if (maxCount === Infinity) return obj.split(oldStr).join(newStr);
        let res = obj;
        let replaced = 0;
        let searchFrom = 0;
        while (replaced < maxCount) {
          const idx = res.indexOf(oldStr, searchFrom);
          if (idx === -1) break;
          res = res.slice(0, idx) + newStr + res.slice(idx + oldStr.length);
          searchFrom = idx + newStr.length;
          replaced++;
        }
        return res;
      },
      split: (args) => {
        if (args.length === 0 || args[0] === null) {
          const trimmed = obj.trim();
          return mkList(trimmed === '' ? [] : trimmed.split(/\s+/));
        }
        return mkList(obj.split(pyStr(args[0])));
      },
      join: ([it]) => toIterable(it).map((x) => pyStr(x)).join(obj),
      strip: ([chars]) => {
        if (!chars) return obj.trim();
        const set = new Set(Array.from(pyStr(chars)));
        let l = 0, r = obj.length;
        while (l < r && set.has(obj[l])) l++;
        while (r > l && set.has(obj[r - 1])) r--;
        return obj.slice(l, r);
      },
      lstrip: () => obj.trimStart(),
      rstrip: () => obj.trimEnd(),
      lower: () => obj.toLowerCase(),
      upper: () => obj.toUpperCase(),
      startswith: ([p]) => obj.startsWith(pyStr(p)),
      endswith: ([p]) => obj.endsWith(pyStr(p)),
      find: (args) => obj.indexOf(pyStr(args[0]), args[1] ? Math.trunc(toNum(args[1])) : 0),
      index: (args) => {
        const idx = obj.indexOf(pyStr(args[0]), args[1] ? Math.trunc(toNum(args[1])) : 0);
        if (idx === -1) throw new PyError('ValueError: Подстрока не найдена');
        return idx;
      },
      isdigit: () => obj.length > 0 && /^\d+$/.test(obj),
      isalpha: () => obj.length > 0 && /^[a-zA-Zа-яА-ЯёЁ]+$/.test(obj),
      zfill: ([w]) => obj.padStart(Math.trunc(toNum(w)), '0'),
    };
    if (attr in methods) return { __type: 'builtin', name: `str.${attr}`, fn: methods[attr] };
  }

  if (isPyObj(obj) && obj.__type === 'list') {
    const methods: Record<string, PyBuiltin['fn']> = {
      append: ([x]) => {
        obj.items.push(x);
        return null;
      },
      extend: ([it]) => {
        obj.items.push(...toIterable(it));
        return null;
      },
      pop: (args) => {
        if (obj.items.length === 0) throw new PyError('IndexError: pop() из пустого списка');
        if (args.length === 0) return obj.items.pop()!;
        let idx = Math.trunc(toNum(args[0]));
        if (idx < 0) idx += obj.items.length;
        return obj.items.splice(idx, 1)[0];
      },
      insert: ([i, v]) => {
        let idx = Math.trunc(toNum(i));
        if (idx < 0) idx = Math.max(0, obj.items.length + idx);
        obj.items.splice(idx, 0, v);
        return null;
      },
      remove: ([x]) => {
        const idx = obj.items.findIndex((item) => pyEquals(item, x));
        if (idx === -1) throw new PyError('ValueError: Элемент не найден в списке');
        obj.items.splice(idx, 1);
        return null;
      },
      sort: (_args, kwargs) => {
        const reverse = kwargs.reverse !== undefined ? pyTruthy(kwargs.reverse) : false;
        const keyFn = kwargs.key;
        const dec = obj.items.map((item, idx) => ({
          item,
          idx,
          key: keyFn ? callCallable(keyFn, [item], {}, ctx) : item,
        }));
        dec.sort((a, b) => {
          const c = pyCompare(a.key, b.key);
          if (c !== 0) return reverse ? -c : c;
          return a.idx - b.idx;
        });
        obj.items = dec.map((d) => d.item);
        return null;
      },
      reverse: () => {
        obj.items.reverse();
        return null;
      },
      count: ([x]) => obj.items.filter((item) => pyEquals(item, x)).length,
      index: ([x]) => {
        const idx = obj.items.findIndex((item) => pyEquals(item, x));
        if (idx === -1) throw new PyError('ValueError: Элемент не найден в списке');
        return idx;
      },
      copy: () => mkList([...obj.items]),
      clear: () => {
        obj.items = [];
        return null;
      },
    };
    if (attr in methods) return { __type: 'builtin', name: `list.${attr}`, fn: methods[attr] };
  }

  if (isPyObj(obj) && obj.__type === 'set') {
    const methods: Record<string, PyBuiltin['fn']> = {
      add: ([x]) => {
        if (!obj.items.some((item) => pyEquals(item, x))) obj.items.push(x);
        return null;
      },
      discard: ([x]) => {
        obj.items = obj.items.filter((item) => !pyEquals(item, x));
        return null;
      },
      remove: ([x]) => {
        const idx = obj.items.findIndex((item) => pyEquals(item, x));
        if (idx === -1) throw new PyError('KeyError: Элемент не найден в множестве');
        obj.items.splice(idx, 1);
        return null;
      },
      union: ([other]) => mkSet([...obj.items, ...toIterable(other)]),
      intersection: ([other]) => {
        const o = toIterable(other);
        return mkSet(obj.items.filter((x) => o.some((y) => pyEquals(x, y))));
      },
    };
    if (attr in methods) return { __type: 'builtin', name: `set.${attr}`, fn: methods[attr] };
  }

  if (isPyObj(obj) && obj.__type === 'dict') {
    const methods: Record<string, PyBuiltin['fn']> = {
      get: (args) => {
        const entry = obj.entries.get(keyHash(args[0]));
        return entry ? entry.value : args.length > 1 ? args[1] : null;
      },
      keys: () => mkList(Array.from(obj.entries.values()).map((e) => e.key)),
      values: () => mkList(Array.from(obj.entries.values()).map((e) => e.value)),
      items: () => mkList(Array.from(obj.entries.values()).map((e) => mkTuple([e.key, e.value]))),
    };
    if (attr in methods) return { __type: 'builtin', name: `dict.${attr}`, fn: methods[attr] };
  }

  throw new PyError(`AttributeError: У объекта нет метода или атрибута '${attr}'`);
}

function evalSlice<T>(arr: T[], startVal: PyVal | null, stopVal: PyVal | null, stepVal: PyVal | null): T[] {
  const len = arr.length;
  const step = stepVal === null ? 1 : Math.trunc(toNum(stepVal));
  if (step === 0) throw new PyError('ValueError: Шаг среза не может быть равен 0');

  let start: number;
  let stop: number;
  if (step > 0) {
    start = startVal === null ? 0 : Math.trunc(toNum(startVal));
    stop = stopVal === null ? len : Math.trunc(toNum(stopVal));
    if (start < 0) start = Math.max(0, len + start);
    if (stop < 0) stop = Math.max(0, len + stop);
    start = Math.min(start, len);
    stop = Math.min(stop, len);
    const out: T[] = [];
    for (let i = start; i < stop; i += step) out.push(arr[i]);
    return out;
  } else {
    start = startVal === null ? len - 1 : Math.trunc(toNum(startVal));
    stop = stopVal === null ? -1 : Math.trunc(toNum(stopVal));
    if (start < 0) start += len;
    if (start >= len) start = len - 1;
    if (stopVal !== null && stop < 0) stop += len;
    const out: T[] = [];
    for (let i = start; i > stop; i += step) {
      if (i >= 0 && i < len) out.push(arr[i]);
    }
    return out;
  }
}

function evalExpr(expr: Expr, env: Env, ctx: ExecContext): PyVal {
  switch (expr.kind) {
    case 'num':
      return expr.value;
    case 'str':
      return expr.value;
    case 'fstr': {
      return expr.raw.replace(/\{([^}]+)\}/g, (_match, inner: string) => {
        const tokens = tokenize(inner.trim());
        const parser = new Parser(tokens);
        const subExpr = parser.parseExpr();
        return pyStr(evalExpr(subExpr, env, ctx));
      });
    }
    case 'bool':
      return expr.value;
    case 'none':
      return null;
    case 'var':
      return env.get(expr.name);
    case 'list':
      return mkList(expr.items.map((x) => evalExpr(x, env, ctx)));
    case 'tuple':
      return mkTuple(expr.items.map((x) => evalExpr(x, env, ctx)));
    case 'set':
      return mkSet(expr.items.map((x) => evalExpr(x, env, ctx)));
    case 'dict': {
      const d = mkDict();
      for (const p of expr.pairs) {
        const k = evalExpr(p.key, env, ctx);
        const v = evalExpr(p.value, env, ctx);
        d.entries.set(keyHash(k), { key: k, value: v });
      }
      return d;
    }
    case 'listcomp': {
      const out: PyVal[] = [];
      const compEnv = new Env(env);
      const runClause = (idx: number) => {
        if (idx >= expr.clauses.length) {
          out.push(evalExpr(expr.expr, compEnv, ctx));
          return;
        }
        const clause = expr.clauses[idx];
        const iter = toIterable(evalExpr(clause.iter, idx === 0 ? env : compEnv, ctx));
        for (const item of iter) {
          tick(ctx);
          assignTarget(clause.target, item, compEnv, ctx);
          if (clause.ifs.every((cond) => pyTruthy(evalExpr(cond, compEnv, ctx)))) {
            runClause(idx + 1);
          }
        }
      };
      runClause(0);
      return expr.asSet ? mkSet(out) : mkList(out);
    }
    case 'unary': {
      const v = evalExpr(expr.arg, env, ctx);
      if (expr.op === '-') return -toNum(v);
      if (expr.op === '+') return +toNum(v);
      if (expr.op === '~') return ~Math.trunc(toNum(v));
      if (expr.op === 'not') return !pyTruthy(v);
      throw new PyError(`Неизвестный унарный оператор ${expr.op}`);
    }
    case 'binop': {
      const l = evalExpr(expr.left, env, ctx);
      const r = evalExpr(expr.right, env, ctx);
      return applyBinOp(expr.op, l, r);
    }
    case 'boolop': {
      const l = evalExpr(expr.left, env, ctx);
      if (expr.op === 'and') return pyTruthy(l) ? evalExpr(expr.right, env, ctx) : l;
      return pyTruthy(l) ? l : evalExpr(expr.right, env, ctx);
    }
    case 'compare': {
      let leftVal = evalExpr(expr.left, env, ctx);
      for (let i = 0; i < expr.ops.length; i++) {
        const op = expr.ops[i];
        const rightVal = evalExpr(expr.comparators[i], env, ctx);
        let ok = false;
        if (op === '==') ok = pyEquals(leftVal, rightVal);
        else if (op === '!=') ok = !pyEquals(leftVal, rightVal);
        else if (op === '<') ok = pyCompare(leftVal, rightVal) < 0;
        else if (op === '<=') ok = pyCompare(leftVal, rightVal) <= 0;
        else if (op === '>') ok = pyCompare(leftVal, rightVal) > 0;
        else if (op === '>=') ok = pyCompare(leftVal, rightVal) >= 0;
        else if (op === 'is') ok = leftVal === rightVal;
        else if (op === 'is not') ok = leftVal !== rightVal;
        else if (op === 'in' || op === 'not in') {
          let found = false;
          if (typeof rightVal === 'string') {
            found = rightVal.includes(pyStr(leftVal));
          } else if (isPyObj(rightVal) && rightVal.__type === 'dict') {
            found = rightVal.entries.has(keyHash(leftVal));
          } else {
            found = toIterable(rightVal).some((x) => pyEquals(x, leftVal));
          }
          ok = op === 'in' ? found : !found;
        }
        if (!ok) return false;
        leftVal = rightVal;
      }
      return true;
    }
    case 'ternary':
      return pyTruthy(evalExpr(expr.test, env, ctx))
        ? evalExpr(expr.body, env, ctx)
        : evalExpr(expr.orelse, env, ctx);
    case 'call': {
      const callee = evalExpr(expr.callee, env, ctx);
      const args: PyVal[] = [];
      for (const a of expr.args) {
        const val = evalExpr(a.expr, env, ctx);
        if (a.star) args.push(...toIterable(val));
        else args.push(val);
      }
      const kwargs: Record<string, PyVal> = {};
      for (const kw of expr.kwargs) {
        kwargs[kw.name] = evalExpr(kw.expr, env, ctx);
      }
      return callCallable(callee, args, kwargs, ctx);
    }
    case 'attr': {
      const obj = evalExpr(expr.obj, env, ctx);
      return getAttr(obj, expr.attr, ctx);
    }
    case 'subscript': {
      const obj = evalExpr(expr.obj, env, ctx);
      const idx = evalExpr(expr.index, env, ctx);
      if (typeof obj === 'string') {
        let i = Math.trunc(toNum(idx));
        if (i < 0) i += obj.length;
        if (i < 0 || i >= obj.length) throw new PyError('IndexError: Индекс строки вне диапазона');
        return obj[i];
      }
      if (isPyObj(obj) && (obj.__type === 'list' || obj.__type === 'tuple')) {
        let i = Math.trunc(toNum(idx));
        if (i < 0) i += obj.items.length;
        if (i < 0 || i >= obj.items.length) throw new PyError('IndexError: Индекс вне диапазона');
        return obj.items[i];
      }
      if (isPyObj(obj) && obj.__type === 'dict') {
        const entry = obj.entries.get(keyHash(idx));
        if (!entry) throw new PyError(`KeyError: Ключ ${pyStr(idx, true)} не найден`);
        return entry.value;
      }
      throw new PyError('TypeError: Объект не поддерживает индексацию');
    }
    case 'slice': {
      const obj = evalExpr(expr.obj, env, ctx);
      const start = expr.start ? evalExpr(expr.start, env, ctx) : null;
      const stop = expr.stop ? evalExpr(expr.stop, env, ctx) : null;
      const step = expr.step ? evalExpr(expr.step, env, ctx) : null;
      if (typeof obj === 'string') {
        return evalSlice(Array.from(obj), start, stop, step).join('');
      }
      if (isPyObj(obj) && obj.__type === 'list') {
        return mkList(evalSlice(obj.items, start, stop, step));
      }
      if (isPyObj(obj) && obj.__type === 'tuple') {
        return mkTuple(evalSlice(obj.items, start, stop, step));
      }
      throw new PyError('TypeError: Объект не поддерживает срезы');
    }
    case 'lambda':
      return {
        __type: 'func',
        name: '<lambda>',
        params: expr.params.map((name) => ({ name })),
        body: [{ kind: 'return', value: expr.body }],
        closure: env,
      };
  }
}

function execBlock(stmts: Stmt[], env: Env, ctx: ExecContext) {
  const modules = buildModules();
  for (const stmt of stmts) {
    tick(ctx);
    switch (stmt.kind) {
      case 'expr':
        evalExpr(stmt.expr, env, ctx);
        break;
      case 'assign': {
        const val = evalExpr(stmt.value, env, ctx);
        assignTarget(stmt.target, val, env, ctx);
        break;
      }
      case 'augassign': {
        const op = stmt.op.slice(0, -1);
        const right = evalExpr(stmt.value, env, ctx);
        if (stmt.target.kind === 'var') {
          const cur = env.get(stmt.target.name);
          env.set(stmt.target.name, applyBinOp(op, cur, right), ctx.rootEnv);
        } else if (stmt.target.kind === 'index') {
          const obj = evalExpr(stmt.target.obj, env, ctx);
          const idx = evalExpr(stmt.target.index, env, ctx);
          if (isPyObj(obj) && obj.__type === 'list') {
            let i = Math.trunc(toNum(idx));
            if (i < 0) i += obj.items.length;
            obj.items[i] = applyBinOp(op, obj.items[i], right);
          } else if (isPyObj(obj) && obj.__type === 'dict') {
            const k = keyHash(idx);
            const cur = obj.entries.get(k);
            if (!cur) throw new PyError(`KeyError: Ключ ${pyStr(idx, true)} не найден`);
            obj.entries.set(k, { key: idx, value: applyBinOp(op, cur.value, right) });
          }
        }
        break;
      }
      case 'if': {
        let executed = false;
        for (const b of stmt.branches) {
          if (pyTruthy(evalExpr(b.test, env, ctx))) {
            execBlock(b.body, env, ctx);
            executed = true;
            break;
          }
        }
        if (!executed && stmt.elseBody.length > 0) {
          execBlock(stmt.elseBody, env, ctx);
        }
        break;
      }
      case 'while': {
        while (pyTruthy(evalExpr(stmt.test, env, ctx))) {
          tick(ctx);
          try {
            execBlock(stmt.body, env, ctx);
          } catch (e) {
            if (e instanceof BreakSignal) break;
            if (e instanceof ContinueSignal) continue;
            throw e;
          }
        }
        break;
      }
      case 'for': {
        const items = toIterable(evalExpr(stmt.iter, env, ctx));
        for (const item of items) {
          tick(ctx);
          assignTarget(stmt.target, item, env, ctx);
          try {
            execBlock(stmt.body, env, ctx);
          } catch (e) {
            if (e instanceof BreakSignal) break;
            if (e instanceof ContinueSignal) continue;
            throw e;
          }
        }
        break;
      }
      case 'def': {
        const useMemo = stmt.decorators.some((d) => d.includes('lru_cache') || d.includes('cache'));
        const fn: PyFunc = {
          __type: 'func',
          name: stmt.name,
          params: stmt.params,
          body: stmt.body,
          closure: env,
          memo: useMemo ? new Map() : undefined,
        };
        env.set(stmt.name, fn, ctx.rootEnv);
        break;
      }
      case 'return': {
        const val = stmt.value ? evalExpr(stmt.value, env, ctx) : null;
        throw new ReturnSignal(val);
      }
      case 'break':
        throw new BreakSignal();
      case 'continue':
        throw new ContinueSignal();
      case 'pass':
        break;
      case 'global':
        for (const n of stmt.names) env.globals.add(n);
        break;
      case 'import': {
        const mod = modules[stmt.module];
        if (!mod) throw new PyError(`ModuleNotFoundError: Модуль '${stmt.module}' не поддерживается в тренажёре`);
        env.set(stmt.alias || stmt.module, mod, ctx.rootEnv);
        break;
      }
      case 'fromImport': {
        const mod = modules[stmt.module];
        if (!mod) throw new PyError(`ModuleNotFoundError: Модуль '${stmt.module}' не поддерживается в тренажёре`);
        for (const item of stmt.names) {
          if (item.name === '*') {
            for (const [k, v] of Object.entries(mod.attrs)) {
              env.set(k, v, ctx.rootEnv);
            }
          } else if (item.name in mod.attrs) {
            env.set(item.alias || item.name, mod.attrs[item.name], ctx.rootEnv);
          } else {
            throw new PyError(`ImportError: Невозможно импортировать '${item.name}' из '${stmt.module}'`);
          }
        }
        break;
      }
    }
  }
}

// ==========================================
// PUBLIC API
// ==========================================

export function runPython(code: string, stdin = ''): PythonRunResult {
  const start = performance.now();
  const rootEnv = new Env(null);
  const ctx: ExecContext = {
    stdout: [],
    stdinLines: stdin ? stdin.replace(/\r\n/g, '\n').split('\n') : [],
    stdinIdx: 0,
    steps: 0,
    maxSteps: 1500000,
    depth: 0,
    maxDepth: 400,
    rootEnv,
  };

  const builtins = createBuiltins(ctx);
  for (const [k, v] of builtins.entries()) {
    rootEnv.vars.set(k, v);
  }

  try {
    const tokens = tokenize(code);
    const parser = new Parser(tokens);
    const ast = parser.parseProgram();
    execBlock(ast, rootEnv, ctx);
    return {
      stdout: ctx.stdout.join('').replace(/\n+$/, ''),
      error: null,
      durationMs: Math.max(1, Math.round(performance.now() - start)),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Неизвестная ошибка выполнения';
    return {
      stdout: ctx.stdout.join('').replace(/\n+$/, ''),
      error: message,
      durationMs: Math.max(1, Math.round(performance.now() - start)),
    };
  }
}

function normalizeOutput(out: string): string {
  return out
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim();
}

export function evaluateCodeTests(code: string, testCases: CodeTestCase[]): {
  allPassed: boolean;
  results: TestCaseRunResult[];
} {
  const results: TestCaseRunResult[] = testCases.map((tc) => {
    const run = runPython(code, tc.stdin ?? '');
    const actual = normalizeOutput(run.stdout);
    const expected = normalizeOutput(tc.expectedStdout);
    const passed = !run.error && actual === expected;
    return {
      testId: tc.id,
      label: tc.label,
      passed,
      expected,
      actual,
      error: run.error,
    };
  });

  return {
    allPassed: results.length > 0 && results.every((r) => r.passed),
    results,
  };
}
