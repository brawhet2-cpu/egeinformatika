import React from 'react';

const PY_KEYWORDS = new Set([
  'False',
  'None',
  'True',
  'and',
  'as',
  'assert',
  'break',
  'class',
  'continue',
  'def',
  'del',
  'elif',
  'else',
  'except',
  'finally',
  'for',
  'from',
  'global',
  'if',
  'import',
  'in',
  'is',
  'lambda',
  'nonlocal',
  'not',
  'or',
  'pass',
  'raise',
  'return',
  'try',
  'while',
  'with',
  'yield',
]);

const PY_BUILTINS = new Set([
  'abs',
  'all',
  'any',
  'bin',
  'bool',
  'chr',
  'dict',
  'enumerate',
  'filter',
  'float',
  'hex',
  'input',
  'int',
  'len',
  'list',
  'map',
  'max',
  'min',
  'oct',
  'ord',
  'pow',
  'print',
  'range',
  'reversed',
  'round',
  'set',
  'sorted',
  'str',
  'sum',
  'tuple',
  'type',
  'zip',
  'product',
  'permutations',
  'combinations',
  'lru_cache',
  'fnmatch',
]);

type TokenKind = 'comment' | 'string' | 'keyword' | 'builtin' | 'number' | 'operator' | 'plain';

interface Token {
  kind: TokenKind;
  value: string;
}

const TOKEN_RE =
  /(#[^\n]*)|((?:[fFrRbBuU]{0,2})(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'))|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_][A-Za-z0-9_]*\b)|(==|!=|<=|>=|\/\/|\*\*|->|[+\-*/%=<>:&|^~])/g;

function tokenizePythonLine(line: string): Token[] {
  const tokens: Token[] = [];
  let lastIdx = 0;
  TOKEN_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = TOKEN_RE.exec(line)) !== null) {
    if (match.index > lastIdx) {
      tokens.push({ kind: 'plain', value: line.slice(lastIdx, match.index) });
    }
    const [full, comment, str, num, ident, op] = match;
    if (comment) {
      tokens.push({ kind: 'comment', value: full });
    } else if (str) {
      tokens.push({ kind: 'string', value: full });
    } else if (num) {
      tokens.push({ kind: 'number', value: full });
    } else if (ident) {
      if (PY_KEYWORDS.has(ident)) {
        tokens.push({ kind: 'keyword', value: full });
      } else if (PY_BUILTINS.has(ident)) {
        tokens.push({ kind: 'builtin', value: full });
      } else {
        tokens.push({ kind: 'plain', value: full });
      }
    } else if (op) {
      tokens.push({ kind: 'operator', value: full });
    } else {
      tokens.push({ kind: 'plain', value: full });
    }
    lastIdx = TOKEN_RE.lastIndex;
  }

  if (lastIdx < line.length) {
    tokens.push({ kind: 'plain', value: line.slice(lastIdx) });
  }

  return tokens;
}

const TOKEN_CLASS: Record<TokenKind, string> = {
  comment: 'text-[#666E78] italic',
  string: 'text-[#8FD6A8]',
  keyword: 'text-[#79C2C4]',
  builtin: 'text-[#9EC5EA]',
  number: 'text-[#E2B770]',
  operator: 'text-[#B9C2CC]',
  plain: 'text-[#ECEEF0]',
};

interface PythonCodeViewProps {
  code: string;
  showLineNumbers?: boolean;
  className?: string;
}

export function PythonCodeView({
  code,
  showLineNumbers = false,
  className = '',
}: PythonCodeViewProps) {
  const lines = code.split('\n');

  const renderedCode = (
    <pre className={`font-mono leading-6 overflow-x-auto ${className}`}>
      <code>
        {lines.map((line, lineIdx) => (
          <React.Fragment key={lineIdx}>
            {tokenizePythonLine(line).map((tok, tokIdx) => (
              <span key={tokIdx} className={TOKEN_CLASS[tok.kind]}>
                {tok.value}
              </span>
            ))}
            {lineIdx < lines.length - 1 ? '\n' : null}
          </React.Fragment>
        ))}
      </code>
    </pre>
  );

  if (!showLineNumbers) {
    return renderedCode;
  }

  return (
    <div className="flex overflow-x-auto">
      <div
        aria-hidden="true"
        className="py-3.5 px-3 text-right select-none font-mono text-xs text-[#525760] leading-6 bg-[#0A0B0D] border-r border-white/[0.06] tabular-nums shrink-0"
      >
        {lines.map((_, idx) => (
          <div key={idx}>{idx + 1}</div>
        ))}
      </div>
      <div className="flex-1 min-w-0 p-3.5">{renderedCode}</div>
    </div>
  );
}
