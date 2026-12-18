import { CodeChallenge, TestCaseRunResult } from '../types';

export interface CodeDiagnostic {
  /** Short clear title of the diagnosed issue */
  title: string;
  /** 1-based line number in the student's code if pinpointed */
  line?: number;
  /** Exact source text of that offending line */
  lineCode?: string;
  /** Plain-Russian explanation of WHY the student's code fails */
  why: string;
  /** Concrete guidance on WHAT to add/change and WHERE (never dumps full solution) */
  howToFix: string;
  /** Category for icon/accent nuance */
  severity: 'syntax' | 'runtime' | 'logic';
}

const PY_KEYWORDS = new Set([
  'if',
  'elif',
  'else',
  'for',
  'while',
  'def',
  'return',
  'break',
  'continue',
  'pass',
  'in',
  'not',
  'and',
  'or',
  'True',
  'False',
  'None',
  'from',
  'import',
  'as',
]);

const PY_BUILTINS = [
  'print',
  'input',
  'int',
  'float',
  'str',
  'len',
  'range',
  'sum',
  'min',
  'max',
  'abs',
  'list',
  'set',
  'tuple',
  'dict',
  'sorted',
  'reversed',
  'enumerate',
  'zip',
  'map',
  'filter',
  'all',
  'any',
  'bin',
  'oct',
  'hex',
  'chr',
  'ord',
  'round',
  'bool',
];

const COMMON_TYPOS: Record<string, string> = {
  prnit: 'print',
  pirnt: 'print',
  pritn: 'print',
  pint: 'print',
  prnt: 'print',
  inpt: 'input',
  imput: 'input',
  inptu: 'input',
  ragne: 'range',
  rnage: 'range',
  rnge: 'range',
  whlie: 'while',
  wihle: 'while',
  fro: 'for',
  esle: 'else',
  eliff: 'elif',
  retrun: 'return',
  retrn: 'return',
  retun: 'return',
  lne: 'len',
  ture: 'True',
  flase: 'False',
  true: 'True',
  false: 'False',
  none: 'None',
};

const MODULE_HINTS: Record<string, string> = {
  product: 'from itertools import product',
  permutations: 'from itertools import permutations',
  combinations: 'from itertools import combinations',
  lru_cache: 'from functools import lru_cache',
  cache: 'from functools import cache',
  fnmatch: 'from fnmatch import fnmatch',
  sqrt: 'from math import sqrt',
  gcd: 'from math import gcd',
  factorial: 'from math import factorial',
};

function stripInlineComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "'" && !inDouble && line[i - 1] !== '\\') inSingle = !inSingle;
    else if (ch === '"' && !inSingle && line[i - 1] !== '\\') inDouble = !inDouble;
    else if (ch === '#' && !inSingle && !inDouble) return line.slice(0, i);
  }
  return line;
}

function getIndent(line: string): number {
  let n = 0;
  for (const ch of line) {
    if (ch === ' ') n += 1;
    else if (ch === '\t') n += 4;
    else break;
  }
  return n;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function extractDefinedNames(lines: string[]): string[] {
  const names = new Set<string>();
  for (const raw of lines) {
    const clean = stripInlineComment(raw).trim();
    const defMatch = clean.match(/^def\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)/);
    if (defMatch) {
      names.add(defMatch[1]);
      for (const p of defMatch[2].split(',')) {
        const pname = p.split('=')[0].trim();
        if (/^[a-zA-Z_]\w*$/.test(pname)) names.add(pname);
      }
    }
    const forMatch = clean.match(/^for\s+([a-zA-Z_,\s]+)\s+in\b/);
    if (forMatch) {
      for (const v of forMatch[1].split(',')) {
        const vn = v.trim();
        if (/^[a-zA-Z_]\w*$/.test(vn)) names.add(vn);
      }
    }
    const assignMatch = clean.match(/^([a-zA-Z_][a-zA-Z0-9_,\s]*?)\s*=(?!=)/);
    if (assignMatch) {
      for (const v of assignMatch[1].split(',')) {
        const vn = v.trim();
        if (/^[a-zA-Z_]\w*$/.test(vn)) names.add(vn);
      }
    }
  }
  return Array.from(names);
}

function findLineMatching(lines: string[], regex: RegExp): { line: number; text: string } | null {
  for (let i = 0; i < lines.length; i++) {
    const clean = stripInlineComment(lines[i]);
    if (regex.test(clean)) {
      return { line: i + 1, text: lines[i].trim() };
    }
  }
  return null;
}

function extractErrorLineNumber(errorMsg: string): number | undefined {
  const m = errorMsg.match(/строка\s+(\d+)/i);
  return m ? Number(m[1]) : undefined;
}

/**
 * Checks static Python syntax / structure mistakes directly from the student's written lines
 * before or alongside runtime error parsing.
 */
function diagnoseSyntaxAndStructure(
  code: string,
  errorMsg: string | null
): CodeDiagnostic | null {
  const lines = code.split('\n');
  const errLine = errorMsg ? extractErrorLineNumber(errorMsg) : undefined;

  // 1. Check missing colon after block header (if / elif / else / for / while / def)
  for (let i = 0; i < lines.length; i++) {
    const clean = stripInlineComment(lines[i]).trim();
    if (!clean) continue;
    const isBlockHeader =
      /^(if|elif|for|while|def)\s+.+$/.test(clean) || /^else\b.*$/.test(clean);
    if (isBlockHeader && !clean.endsWith(':')) {
      // Allow valid single-line inline blocks such as `if x > 0: break` or `else: continue`
      const stripped = clean.replace(/'[^']*'|"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '');
      if (/:\s*\S/.test(stripped)) continue;
      const kw = clean.split(/\s+/)[0];
      return {
        title: `Пропущено двоеточие в конце строки ${i + 1}`,
        line: i + 1,
        lineCode: lines[i].trim(),
        why: `Заголовок конструкции «${kw}» в Python обязан заканчиваться двоеточием «:» — без него интерпретатор не понимает, где начинается вложенный блок команд.`,
        howToFix: `Поставьте двоеточие «:» в самом конце строки ${i + 1}, а следующую строку напишите с отступом в 4 пробела (клавиша Tab).`,
        severity: 'syntax',
      };
    }
  }

  // 2. Check single '=' used inside if / elif / while condition instead of '=='
  for (let i = 0; i < lines.length; i++) {
    const clean = stripInlineComment(lines[i]).trim();
    const condMatch = clean.match(/^(if|elif|while)\s+(.+):?$/);
    if (condMatch) {
      const expr = condMatch[2];
      // Remove string literals before checking for single '='
      const noStr = expr.replace(/'[^']*'|"[^"]*"/g, '');
      if (/(?<![=!<>])=(?!=)/.test(noStr)) {
        return {
          title: `Одиночное «=» вместо «==» в условии (строка ${i + 1})`,
          line: i + 1,
          lineCode: lines[i].trim(),
          why: 'В Python одиночный знак «=» используется только для записи значения в переменную. Внутри условия if/elif/while нужно сравнивать значения через двойное «==».',
          howToFix: `Замените одиночное «=» на двойное «==» в строке ${i + 1}.`,
          severity: 'syntax',
        };
      }
    }
  }

  // 3. Check missing indentation right after a line ending with ':'
  for (let i = 0; i < lines.length - 1; i++) {
    const clean = stripInlineComment(lines[i]).trim();
    if (
      clean.endsWith(':') &&
      /^(if|elif|else|for|while|def)\b/.test(clean)
    ) {
      // Find next non-empty, non-comment line
      let nextIdx = i + 1;
      while (nextIdx < lines.length && stripInlineComment(lines[nextIdx]).trim() === '') {
        nextIdx++;
      }
      if (nextIdx >= lines.length) {
        return {
          title: `Пустой блок после двоеточия (строка ${i + 1})`,
          line: i + 1,
          lineCode: lines[i].trim(),
          why: `После строки «${clean}» с двоеточием Python ждёт хотя бы одну команду с отступом.`,
          howToFix: `Добавьте команду на новой строке под строкой ${i + 1} с отступом в 4 пробела.`,
          severity: 'syntax',
        };
      }
      const headerIndent = getIndent(lines[i]);
      const bodyIndent = getIndent(lines[nextIdx]);
      if (bodyIndent <= headerIndent) {
        return {
          title: `Не хватает отступа после двоеточия (строка ${nextIdx + 1})`,
          line: nextIdx + 1,
          lineCode: lines[nextIdx].trim(),
          why: `Строка ${i + 1} заканчивается двоеточием «:», поэтому команда на строке ${nextIdx + 1} должна быть сдвинута вправо, чтобы Python понял, что она относится к этому блоку.`,
          howToFix: `Поставьте 4 пробела (нажмите Tab) в начале строки ${nextIdx + 1}.`,
          severity: 'syntax',
        };
      }
    }
  }

  // 4. Check unbalanced parentheses / brackets / quotes
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    let inSingle = false;
    let inDouble = false;
    let paren = 0;
    let bracket = 0;
    for (let j = 0; j < raw.length; j++) {
      const ch = raw[j];
      if (ch === '#' && !inSingle && !inDouble) break;
      if (ch === "'" && !inDouble && raw[j - 1] !== '\\') inSingle = !inSingle;
      else if (ch === '"' && !inSingle && raw[j - 1] !== '\\') inDouble = !inDouble;
      else if (!inSingle && !inDouble) {
        if (ch === '(') paren++;
        else if (ch === ')') paren--;
        else if (ch === '[') bracket++;
        else if (ch === ']') bracket--;
      }
    }
    if (inSingle || inDouble) {
      return {
        title: `Незакрытая кавычка в строке ${i + 1}`,
        line: i + 1,
        lineCode: raw.trim(),
        why: 'Строка текста началась с кавычки, но не была закрыта такой же кавычкой до конца строки.',
        howToFix: `Закройте строку парной кавычкой (${inDouble ? '"' : "'"}) в строке ${i + 1}.`,
        severity: 'syntax',
      };
    }
    if (paren !== 0) {
      return {
        title: `${paren > 0 ? 'Не закрыта' : 'Лишняя закрывающая'} круглая скобка (строка ${i + 1})`,
        line: i + 1,
        lineCode: raw.trim(),
        why:
          paren > 0
            ? 'Количество открывающих скобок «(» больше, чем закрывающих «)».'
            : 'В строке стоит лишняя закрывающая скобка «)» без открывающей пары.',
        howToFix:
          paren > 0
            ? `Допишите недостающую «)» в строке ${i + 1} (часто её забывают в int(input())).`
            : `Уберите лишнюю «)» или добавьте открывающую «(» в строке ${i + 1}.`,
        severity: 'syntax',
      };
    }
    if (bracket !== 0) {
      return {
        title: `${bracket > 0 ? 'Не закрыта' : 'Лишняя'} квадратная скобка (строка ${i + 1})`,
        line: i + 1,
        lineCode: raw.trim(),
        why: 'Открывающие и закрывающие квадратные скобки «[» и «]» не совпадают по количеству.',
        howToFix: `Проверьте парность скобок [...] в строке ${i + 1}.`,
        severity: 'syntax',
      };
    }
  }

  // 5. IndentationError reported by runner
  if (errorMsg && errorMsg.startsWith('IndentationError')) {
    const ln = errLine || 1;
    return {
      title: `Сбился отступ на строке ${ln}`,
      line: ln,
      lineCode: lines[ln - 1]?.trim(),
      why: 'В Python все строки внутри одного блока (после if, for, while, def) должны начинаться строго на одном уровне отступа — обычно кратно 4 пробелам.',
      howToFix: `Выровняйте пробелы в начале строки ${ln}, чтобы она совпадала по левому краю с соседними командами того же блока.`,
      severity: 'syntax',
    };
  }

  // 6. Generic SyntaxError from runner (check typos / Cyrillic lookalikes first)
  if (errorMsg && errorMsg.startsWith('SyntaxError')) {
    const ln = errLine;
    const targetLine = ln ? lines[ln - 1] || '' : '';
    const cleanTarget = stripInlineComment(targetLine).trim();

    // Check typo in keyword on that line
    const firstWord = cleanTarget.split(/[\s(:]+/)[0];
    if (firstWord && COMMON_TYPOS[firstWord.toLowerCase()]) {
      const fixed = COMMON_TYPOS[firstWord.toLowerCase()];
      return {
        title: `Опечатка в команде «${firstWord}» (строка ${ln})`,
        line: ln,
        lineCode: cleanTarget,
        why: `Python не знает команду «${firstWord}» — похоже на опечатку в ключевом слове «${fixed}».`,
        howToFix: `Исправьте «${firstWord}» на «${fixed}» в строке ${ln}.`,
        severity: 'syntax',
      };
    }

    // Check Cyrillic letters accidentally typed outside quotes
    const outsideStrings = cleanTarget.replace(/'[^']*'|"[^"]*"/g, '');
    if (/[а-яА-ЯёЁ]/.test(outsideStrings)) {
      return {
        title: `Русские буквы в коде на строке ${ln || '?'}`,
        line: ln,
        lineCode: cleanTarget,
        why: 'Вне кавычек обнаружены русские буквы — возможно, случайно осталась русская раскладка в имени переменной или команды (например, «с» вместо латинской «c»).',
        howToFix: `Переключите раскладку на английскую и перепечатайте имена переменных/команд в строке ${ln || ''}. Русский текст должен быть только внутри кавычек.`,
        severity: 'syntax',
      };
    }

    return {
      title: ln ? `Синтаксическая ошибка на строке ${ln}` : 'Синтаксическая ошибка в коде',
      line: ln,
      lineCode: cleanTarget || undefined,
      why: `Python не смог разобрать эту запись (${errorMsg.replace(/^SyntaxError[^:]*:\s*/, '')}).`,
      howToFix:
        'Проверьте запятые, операторы (+, -, *, //, %, ==), скобки и двоеточие в конце строки' +
        (ln ? ` ${ln}` : '') +
        '.',
      severity: 'syntax',
    };
  }

  return null;
}

/**
 * Diagnoses runtime errors (NameError, TypeError, IndexError, TimeoutError, ZeroDivisionError, ValueError, RecursionError)
 * by inspecting the student's actual lines of code.
 */
function diagnoseRuntimeError(code: string, errorMsg: string): CodeDiagnostic {
  const lines = code.split('\n');

  // NameError: Имя 'X' не определено
  const nameMatch = errorMsg.match(/NameError:\s*Имя\s*'([^']+)'/i);
  if (nameMatch) {
    const missing = nameMatch[1];
    const hit = findLineMatching(lines, new RegExp(`\\b${missing.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`));

    if (COMMON_TYPOS[missing.toLowerCase()]) {
      const suggestion = COMMON_TYPOS[missing.toLowerCase()];
      return {
        title: `Опечатка «${missing}» вместо «${suggestion}»${hit ? ` (строка ${hit.line})` : ''}`,
        line: hit?.line,
        lineCode: hit?.text,
        why:
          missing.toLowerCase() === 'true' || missing.toLowerCase() === 'false'
            ? `В Python логические значения чувствительны к регистру и пишутся с заглавной буквы: ${suggestion}.`
            : `Python не знает имя «${missing}» — скорее всего, имелась в виду стандартная команда «${suggestion}».`,
        howToFix: `Замените «${missing}» на «${suggestion}»${hit ? ` в строке ${hit.line}` : ''}.`,
        severity: 'runtime',
      };
    }

    if (MODULE_HINTS[missing]) {
      return {
        title: `Не подключён модуль для «${missing}»`,
        line: hit?.line,
        lineCode: hit?.text,
        why: `Функция «${missing}» находится в стандартной библиотеке, но её сначала нужно импортировать в начале программы.`,
        howToFix: `Добавьте в самом верху программы (на строке 1): ${MODULE_HINTS[missing]}`,
        severity: 'runtime',
      };
    }

    // Check if variable is used in += / -= before initialization
    if (hit && new RegExp(`\\b${missing}\\s*[+\\-*/]=`).test(hit.text)) {
      return {
        title: `Переменная «${missing}» не задана до цикла (строка ${hit.line})`,
        line: hit.line,
        lineCode: hit.text,
        why: `Вы пытаетесь изменить переменную «${missing}», но Python ещё не знает её начальное значение.`,
        howToFix: `Объявите переменную ДО начала цикла — например, напишите «${missing} = 0» строкой выше цикла.`,
        severity: 'runtime',
      };
    }

    // Check close spelling match with student's own variables or builtins
    const candidates = [...extractDefinedNames(lines), ...PY_BUILTINS].filter(
      (c) => c !== missing && !PY_KEYWORDS.has(c)
    );
    let best: { name: string; dist: number } | null = null;
    for (const c of candidates) {
      const d = levenshtein(missing.toLowerCase(), c.toLowerCase());
      if (d <= 2 && (!best || d < best.dist)) {
        best = { name: c, dist: d };
      }
    }

    if (best) {
      return {
        title: `Неизвестное имя «${missing}»${hit ? ` (строка ${hit.line})` : ''}`,
        line: hit?.line,
        lineCode: hit?.text,
        why: `Переменная или функция «${missing}» нигде не объявлена. Возможно, это опечатка — рядом уже используется «${best.name}».`,
        howToFix: `Проверьте написание: замените «${missing}» на «${best.name}» или объявите «${missing}» заранее.`,
        severity: 'runtime',
      };
    }

    return {
      title: `Переменная «${missing}» не объявлена${hit ? ` (строка ${hit.line})` : ''}`,
      line: hit?.line,
      lineCode: hit?.text,
      why: `Python встретил имя «${missing}», но раньше в программе ему не было присвоено никакого значения.`,
      howToFix: `Задайте начальное значение для «${missing}» выше строки ${hit?.line ?? 1} (например, через «${missing} = ...» или ввод «input()»). Если это текст — возьмите его в кавычки.`,
      severity: 'runtime',
    };
  }

  // TimeoutError (Infinite loop)
  if (errorMsg.startsWith('TimeoutError')) {
    const whileHit = findLineMatching(lines, /^\s*while\b/);
    const unAssignedReplace = findLineMatching(lines, /^\s*[a-zA-Z_]\w*\.replace\(/);
    if (unAssignedReplace) {
      return {
        title: `Бесконечный цикл: строка не меняется (строка ${unAssignedReplace.line})`,
        line: unAssignedReplace.line,
        lineCode: unAssignedReplace.text,
        why: 'Метод .replace() не изменяет исходную строку — он возвращает новую. Из-за этого условие цикла while всегда остаётся истинным.',
        howToFix: `Сохраните результат замены обратно в переменную: напишите «s = ${unAssignedReplace.text}» (подставьте имя вашей строковой переменной).`,
        severity: 'runtime',
      };
    }
    return {
      title: `Бесконечный цикл${whileHit ? ` (строка ${whileHit.line})` : ''}`,
      line: whileHit?.line,
      lineCode: whileHit?.text,
      why: 'Условие цикла while остаётся истинным на каждом шаге, поэтому программа не может остановиться.',
      howToFix:
        'Проверьте тело цикла while: переменная из условия обязана приближаться к выходу на каждом шаге (например, n //= 10, n -= 1 или замена подстроки s = s.replace(...)).',
      severity: 'runtime',
    };
  }

  // IndexError
  if (errorMsg.startsWith('IndexError')) {
    const pairHit = findLineMatching(lines, /\[\s*\w+\s*\+\s*1\s*\]/);
    const rangeLenHit = findLineMatching(lines, /range\(\s*len\([^)]+\)\s*\)/);
    if (pairHit && rangeLenHit) {
      return {
        title: `Выход за границу списка на последнем элементе (строка ${rangeLenHit.line})`,
        line: rangeLenHit.line,
        lineCode: rangeLenHit.text,
        why: `Внутри цикла вы берёте соседа «${pairHit.text}», но цикл доходит до самого последнего индекса, где элемента [i + 1] уже не существует.`,
        howToFix: `Уменьшите правую границу на 1: замените range(len(...)) на range(len(...) - 1) в строке ${rangeLenHit.line}.`,
        severity: 'runtime',
      };
    }
    const idxHit = findLineMatching(lines, /\w+\s*\[.+\]/);
    return {
      title: `Индекс вышел за пределы списка или строки${idxHit ? ` (строка ${idxHit.line})` : ''}`,
      line: idxHit?.line,
      lineCode: idxHit?.text,
      why: 'Вы обратились к элементу по номеру, которого нет (индексация в Python идёт от 0 до len - 1).',
      howToFix:
        'Проверьте границы цикла или индекс в квадратных скобках: последний элемент всегда имеет индекс len(s) - 1 (или просто s[-1]).',
      severity: 'runtime',
    };
  }

  // ZeroDivisionError
  if (errorMsg.startsWith('ZeroDivisionError')) {
    const divHit = findLineMatching(lines, /(\/\/|\/|%)/);
    const rangeZero = findLineMatching(lines, /range\(\s*0\s*,/);
    return {
      title: `Деление на ноль${divHit ? ` (строка ${divHit.line})` : ''}`,
      line: rangeZero?.line ?? divHit?.line,
      lineCode: rangeZero?.text ?? divHit?.text,
      why: 'В операции деления или остатка делитель оказался равен 0.',
      howToFix: rangeZero
        ? `Перебор начинается с 0 на строке ${rangeZero.line}. Если вы делите на переменную цикла (например, ищете делители), начните range с 1 или 2.`
        : 'Убедитесь, что переменная-делитель никогда не равна 0 (проверьте начало range() или добавьте условие делитель != 0).',
      severity: 'runtime',
    };
  }

  // TypeError
  if (errorMsg.startsWith('TypeError')) {
    const rawInputHit = findLineMatching(lines, /=\s*input\s*\(\s*\)/);
    if (rawInputHit) {
      return {
        title: `input() вернул строку вместо числа (строка ${rawInputHit.line})`,
        line: rawInputHit.line,
        lineCode: rawInputHit.text,
        why: 'Команда input() всегда читает данные как текст (строку str), поэтому с ней нельзя выполнять числовые операции или передавать в range().',
        howToFix: `Оберните ввод в int(): замените input() на int(input()) в строке ${rawInputHit.line}.`,
        severity: 'runtime',
      };
    }
    const forIntHit = findLineMatching(lines, /^\s*for\s+\w+\s+in\s+[a-zA-Z_]\w*\s*:/);
    if (errorMsg.includes('итерируемым') && forIntHit) {
      return {
        title: `Нельзя перебирать число напрямую (строка ${forIntHit.line})`,
        line: forIntHit.line,
        lineCode: forIntHit.text,
        why: 'Цикл for перебирает последовательности (range, строку, список), а не одиночное число.',
        howToFix: `Оберните границу в range(...), например: for i in range(1, n + 1): в строке ${forIntHit.line}.`,
        severity: 'runtime',
      };
    }
    return {
      title: 'Несовместимые типы данных (TypeError)',
      why: `Операция получила неподходящий тип данных (${errorMsg.replace(/^TypeError:\s*/, '')}). Часто это бывает, когда смешивают строку и число.`,
      howToFix:
        'Проверьте типы переменных: для чисел из ввода используйте int(input()), для перевода числа в строку — str(x), для списка чисел — [int(x) for x in input().split()].',
      severity: 'runtime',
    };
  }

  // ValueError
  if (errorMsg.startsWith('ValueError')) {
    if (errorMsg.includes('пустую последовательность')) {
      const mmHit = findLineMatching(lines, /\b(min|max)\s*\(/);
      return {
        title: `Пустой список передан в min() / max()${mmHit ? ` (строка ${mmHit.line})` : ''}`,
        line: mmHit?.line,
        lineCode: mmHit?.text,
        why: 'В список не попало ни одного подходящего числа, поэтому min() или max() не из чего выбирать.',
        howToFix:
          'Проверьте условие отбора if и диапазон перебора — возможно, условие слишком строгое или перевёрнут знак сравнения.',
        severity: 'runtime',
      };
    }
    const intHit = findLineMatching(lines, /\bint\s*\(/);
    return {
      title: `Ошибка значения (ValueError)${intHit ? ` (строка ${intHit.line})` : ''}`,
      line: intHit?.line,
      lineCode: intHit?.text,
      why: errorMsg.replace(/^ValueError:\s*/, ''),
      howToFix:
        'Проверьте, что в int() передаётся корректная строка числа, а при чтении нескольких чисел в одной строке используйте input().split().',
      severity: 'runtime',
    };
  }

  // RecursionError
  if (errorMsg.startsWith('RecursionError')) {
    const defHit = findLineMatching(lines, /^\s*def\s+/);
    return {
      title: `Рекурсия ушла слишком глубоко${defHit ? ` (строка ${defHit.line})` : ''}`,
      line: defHit?.line,
      lineCode: defHit?.text,
      why: 'Функция вызывает саму себя бесконечно или делает слишком много повторяющихся вызовов.',
      howToFix:
        'Проверьте две вещи: 1) в начале функции должен стоять базовый случай остановки (if n <= ...: return ...); 2) сверху над def добавьте @lru_cache(None) из functools.',
      severity: 'runtime',
    };
  }

  return {
    title: 'Ошибка при выполнении программы',
    why: errorMsg,
    howToFix: 'Проверьте значения переменных и типы данных перед местом, где возникает ошибка.',
    severity: 'runtime',
  };
}

/**
 * Main mentor entry point: analyzes the student's actual Python code, runtime errors,
 * and test results to explain WHY their code fails and WHAT to add/fix — without giving away the full solution.
 */
export function analyzeStudentCode(
  code: string,
  challenge: CodeChallenge,
  testResults: TestCaseRunResult[] | null,
  consoleError: string | null
): CodeDiagnostic | null {
  const lines = code.split('\n');
  const activeLines = lines
    .map((l, idx) => ({ line: idx + 1, raw: l, clean: stripInlineComment(l).trim() }))
    .filter((l) => l.clean.length > 0);

  // 1. Check empty code
  if (activeLines.length === 0) {
    return {
      title: 'Редактор пока пустой',
      line: 1,
      why: 'В редакторе нет ни одной исполняемой команды (комментарии с # Python игнорирует).',
      howToFix:
        'Начните с чтения входных данных (если они есть в условии) или с создания нужных переменных, а в конце выведите ответ командой print().',
      severity: 'logic',
    };
  }

  // 2. Check if student left placeholder `pass` in their code
  const passLine = activeLines.find((l) => l.clean === 'pass');
  if (passLine && (!testResults || testResults.some((r) => !r.passed))) {
    return {
      title: `В коде осталась заглушка «pass» (строка ${passLine.line})`,
      line: passLine.line,
      lineCode: passLine.raw.trim(),
      why: 'Команда pass ничего не делает — это временная заготовка из шаблона, вместо которой нужно вписать вычисление.',
      howToFix: `Удалите «pass» на строке ${passLine.line} и напишите вместо него нужные действия внутри блока (сохраняя отступ 4 пробела).`,
      severity: 'logic',
    };
  }

  // 3. First check any error (from test run or direct run)
  const firstFailedTest = testResults?.find((r) => !r.passed) ?? null;
  const activeError = firstFailedTest?.error || consoleError;

  if (activeError) {
    const syntaxDiag = diagnoseSyntaxAndStructure(code, activeError);
    if (syntaxDiag) return syntaxDiag;
    return diagnoseRuntimeError(code, activeError);
  }

  // If no test results yet or all tests passed, nothing to diagnose
  if (!testResults || !firstFailedTest) return null;

  const actual = firstFailedTest.actual.trim();
  const expected = firstFailedTest.expected.trim();
  const sol = challenge.solution;

  // 4. Student didn't modify starter code at all
  if (code.trim() === challenge.starterCode.trim()) {
    return {
      title: 'Решение ещё не дописано',
      why: 'Сейчас в редакторе остался исходный шаблон без вашего кода.',
      howToFix: `Допишите недостающую логику по условию задачи. Ориентир: ${challenge.hint}`,
      severity: 'logic',
    };
  }

  // 5. Missing print() or print() never executed (empty stdout)
  const printLines = activeLines.filter((l) => /\bprint\s*\(/.test(l.clean));
  if (actual === '') {
    if (printLines.length === 0) {
      return {
        title: 'В программе нет вывода print()',
        line: lines.length,
        why: 'Программа выполнилась без ошибок, но ничего не напечатала в консоль, поэтому проверка получила пустой ответ.',
        howToFix:
          'Добавьте в конце программы команду print(переменная), чтобы вывести итоговый ответ на экран.',
        severity: 'logic',
      };
    }
    const indentedPrint = printLines.find((l) => getIndent(l.raw) > 0);
    if (indentedPrint) {
      return {
        title: `Команда print() не сработала (строка ${indentedPrint.line})`,
        line: indentedPrint.line,
        lineCode: indentedPrint.raw.trim(),
        why: 'Ваш print() находится внутри условия if или цикла, которое ни разу не выполнилось на этом тесте.',
        howToFix: `Проверьте условие выше строки ${indentedPrint.line}. Если нужно вывести накопленный итог (сумму/счётчик), уберите отступ перед print(), чтобы он выполнялся ПОСЛЕ цикла.`,
        severity: 'logic',
      };
    }
  }

  // 6. Output is "None" -> forgot return in def
  if (actual === 'None' || actual.split('\n').includes('None')) {
    const defHit = findLineMatching(lines, /^\s*def\s+/);
    return {
      title: `Программа вывела None${defHit ? ` (функция на строке ${defHit.line})` : ''}`,
      line: defHit?.line,
      lineCode: defHit?.text,
      why: 'Функция завершилась без команды return, поэтому Python вернул пустое значение None.',
      howToFix:
        'Добавьте команду return результат в конце вашей функции (вместо print() внутри функции) и печатайте уже результат её вызова.',
      severity: 'logic',
    };
  }

  // 7. Unassigned string method (s.replace(...) / s.lower() without s = ...)
  const unassignedMethod = activeLines.find((l) =>
    /^[a-zA-Z_]\w*\.(replace|lower|upper|strip)\s*\(/.test(l.clean)
  );
  if (unassignedMethod) {
    const varName = unassignedMethod.clean.split('.')[0];
    return {
      title: `Результат метода строки не сохранён (строка ${unassignedMethod.line})`,
      line: unassignedMethod.line,
      lineCode: unassignedMethod.raw.trim(),
      why: `Строки в Python неизменяемы: вызов «${unassignedMethod.clean}» создаёт новую строку и сразу её теряет, а переменная «${varName}» остаётся прежней.`,
      howToFix: `Присвойте результат обратно переменной: напишите «${varName} = ${unassignedMethod.clean}» в строке ${unassignedMethod.line}.`,
      severity: 'logic',
    };
  }

  // 8. Missing third parameter `, 1` in replace() when challenge expects single replacement (e.g. ЕГЭ №12)
  if (/\.replace\([^)]+,\s*1\s*\)/.test(sol)) {
    const repTwoArgs = activeLines.find(
      (l) => /\.replace\([^,]+,[^,)]+\)/.test(l.clean) && !/\.replace\([^,]+,[^,]+,\s*1\s*\)/.test(l.clean)
    );
    if (repTwoArgs) {
      return {
        title: `В replace() не указан третий параметр «1» (строка ${repTwoArgs.line})`,
        line: repTwoArgs.line,
        lineCode: repTwoArgs.raw.trim(),
        why: 'Без третьего аргумента replace() заменяет сразу ВСЕ вхождения подстроки за один раз, а по алгоритму нужно менять ровно первое слева.',
        howToFix: `Добавьте «, 1» в конец скобок replace(..., ..., 1) на строке ${repTwoArgs.line}.`,
        severity: 'logic',
      };
    }
  }

  // 9. Missing [2:] slice on bin(n)
  if (/bin\([^)]+\)\[2:\]/.test(sol)) {
    const binNoSlice = activeLines.find(
      (l) => /\bbin\s*\([^)]+\)/.test(l.clean) && !/\bbin\s*\([^)]+\)\[2:\]/.test(l.clean)
    );
    if (binNoSlice) {
      return {
        title: `У bin() остался префикс "0b" (строка ${binNoSlice.line})`,
        line: binNoSlice.line,
        lineCode: binNoSlice.raw.trim(),
        why: 'Функция bin(n) возвращает строку вида "0b1011". Без среза [2:] первые два символа "0b" мешают подсчёту цифр и переводу обратно.',
        howToFix: `Допишите срез [2:] сразу после вызова bin(...): например, bin(n)[2:] в строке ${binNoSlice.line}.`,
        severity: 'logic',
      };
    }
  }

  // 10. Multiple lines printed when 1 line expected (either missing break or print inside loop)
  const actualLines = actual.split('\n').map((s) => s.trim()).filter(Boolean);
  const expectedLines = expected.split('\n').map((s) => s.trim()).filter(Boolean);
  if (actualLines.length > 1 && expectedLines.length === 1) {
    const indentedPrint = printLines.find((l) => getIndent(l.raw) > 0);
    if (actualLines[0] === expectedLines[0]) {
      return {
        title: `Нужен только первый ответ — добавьте break${indentedPrint ? ` (после строки ${indentedPrint.line})` : ''}`,
        line: indentedPrint?.line,
        lineCode: indentedPrint?.raw.trim(),
        why: `Ваша программа нашла правильный ответ «${expectedLines[0]}» самым первым, но цикл не остановился и напечатал ещё ${actualLines.length - 1} лишних строк.`,
        howToFix: `Добавьте команду «break» на следующей строке сразу после print(...) с тем же отступом, чтобы цикл остановился на первом подходящем ответе.`,
        severity: 'logic',
      };
    }
    if (indentedPrint) {
      return {
        title: `print() стоит внутри цикла (строка ${indentedPrint.line})`,
        line: indentedPrint.line,
        lineCode: indentedPrint.raw.trim(),
        why: `Из-за отступа print() срабатывает на каждом шаге цикла (выведено ${actualLines.length} строк вместо одной итоговой).`,
        howToFix: `Уберите отступ перед строкой ${indentedPrint.line}, чтобы вывести итоговый результат ровно один раз — ПОСЛЕ завершения цикла.`,
        severity: 'logic',
      };
    }
  }

  // 11. Extra decorative text around the right answer (e.g. "Ответ: 42" instead of "42")
  if (
    expectedLines.length === 1 &&
    actualLines.length === 1 &&
    actual.length > expected.length &&
    actual.includes(expected) &&
    /[а-яА-Яa-zA-Z=:]/.test(actual.replace(expected, ''))
  ) {
    const pLine = printLines[printLines.length - 1];
    return {
      title: `Лишний текст в выводе print()${pLine ? ` (строка ${pLine.line})` : ''}`,
      line: pLine?.line,
      lineCode: pLine?.raw.trim(),
      why: `Вычислили верно («${expected}»), но вывели «${actual}». Проверка ждёт только само значение без пояснительных слов.`,
      howToFix: `Уберите лишний текст в кавычках внутри print() и оставьте вывод только самого ответа.`,
      severity: 'logic',
    };
  }

  // 12. Float instead of int (e.g. "5.0" vs "5")
  if (actual.endsWith('.0') && actual.slice(0, -2) === expected) {
    const slashHit = activeLines.find((l) => /(?<!\/)\/(?!\/)/.test(l.clean));
    return {
      title: `Выведено дробное число (${actual}) вместо целого (${expected})`,
      line: slashHit?.line,
      lineCode: slashHit?.raw.trim(),
      why: 'Обычное деление «/» в Python всегда возвращает дробное число (float), даже если делится нацело.',
      howToFix: `Замените обычное деление «/» на целочисленное «//»${slashHit ? ` в строке ${slashHit.line}` : ''}.`,
      severity: 'logic',
    };
  }

  // 13. String concatenation instead of numeric addition (forgot int() around input())
  const rawInputHit = activeLines.find((l) => /=\s*input\s*\(\s*\)/.test(l.clean));
  const testCaseObj = challenge.testCases.find((tc) => tc.id === firstFailedTest.testId);
  if (rawInputHit && testCaseObj?.stdin) {
    const stdinTokens = testCaseObj.stdin.trim().split(/\s+/);
    if (stdinTokens.length >= 2 && actual === stdinTokens.join('')) {
      return {
        title: `Числа склеились как строки («${actual}») — строка ${rawInputHit.line}`,
        line: rawInputHit.line,
        lineCode: rawInputHit.raw.trim(),
        why: 'input() вернул строки, поэтому знак «+» не сложил числа, а просто склеил их текст рядом.',
        howToFix: `Оберните input() в int(): напишите int(input()) там, где считываете числа.`,
        severity: 'logic',
      };
    }
  }

  // 14. Missing input() when challenge tests pass different stdin values
  const challengeUsesStdin = challenge.testCases.some((tc) => Boolean(tc.stdin));
  if (challengeUsesStdin && !/\binput\s*\(/.test(code)) {
    return {
      title: 'В коде нет чтения входных данных через input()',
      line: 1,
      why: 'Эта задача проверяется на нескольких разных тестах. Без input() ваша программа всегда считает одно и то же фиксированное число.',
      howToFix:
        'Считывайте входные значения через input() (или int(input()) для чисел), а не вписывайте конкретные числа из примера вручную.',
      severity: 'logic',
    };
  }

  // 15. Off-by-one in range(a, b) when solution uses + 1
  if (/range\([^)]*\+\s*1\)/.test(sol)) {
    const rangeNoPlusOne = activeLines.find(
      (l) => /\brange\s*\([^)]+\)/.test(l.clean) && !/\+\s*1/.test(l.clean)
    );
    if (rangeNoPlusOne) {
      return {
        title: `Проверьте правую границу range() (строка ${rangeNoPlusOne.line})`,
        line: rangeNoPlusOne.line,
        lineCode: rangeNoPlusOne.raw.trim(),
        why: `В Python range(a, b) останавливается на b - 1 и НЕ включает правую границу. На тесте «${firstFailedTest.label}» получилось «${actual}» вместо «${expected}».`,
        howToFix: `Если правая граница должна входить в перебор включительно, добавьте «+ 1» ко второму аргументу range() в строке ${rangeNoPlusOne.line}.`,
        severity: 'logic',
      };
    }
  }

  // 16. Premature `return True` inside `else:` of a loop (classic is_prime / check bug)
  for (let i = 0; i < lines.length - 1; i++) {
    const cur = stripInlineComment(lines[i]).trim();
    const nxt = stripInlineComment(lines[i + 1]).trim();
    if (cur === 'else:' && /^return\s+True\b/.test(nxt) && getIndent(lines[i]) >= 8) {
      return {
        title: `Ранний «return True» внутри цикла (строка ${i + 2})`,
        line: i + 2,
        lineCode: nxt,
        why: 'Из-за ветки else с return True функция выходит уже на ПЕРВОМ шаге цикла, не проверив остальные значения.',
        howToFix: `Уберите «else:» и вынесите «return True» ПОСЛЕ завершения всего цикла (на один уровень отступа влево).`,
        severity: 'logic',
      };
    }
  }

  // 17. Swapped any() / all()
  if (/\ball\s*\(/.test(sol) && /\bany\s*\(/.test(code) && !/\ball\s*\(/.test(code)) {
    const anyHit = activeLines.find((l) => /\bany\s*\(/.test(l.clean));
    return {
      title: `Использована any() вместо all()${anyHit ? ` (строка ${anyHit.line})` : ''}`,
      line: anyHit?.line,
      lineCode: anyHit?.raw.trim(),
      why: 'Функция any() возвращает True, если подошёл хотя бы один элемент, а по условию нужно, чтобы проверка выполнялась для ВСЕХ значений.',
      howToFix: `Замените any(...) на all(...)${anyHit ? ` в строке ${anyHit.line}` : ''}.`,
      severity: 'logic',
    };
  }

  // 18. Missing loop when solution clearly iterates
  if (/\b(for|while)\b/.test(sol) && !/\b(for|while)\b/.test(code)) {
    return {
      title: 'Не хватает цикла для перебора',
      why: `На тесте «${firstFailedTest.label}» выведено «${actual}» вместо «${expected}». Без цикла программа проверяет только один шаг вместо всей последовательности.`,
      howToFix: `Добавьте цикл (for или while), чтобы обработать все элементы по условию. Подсказка: ${challenge.hint}`,
      severity: 'logic',
    };
  }

  // 19. Case or whitespace mismatch (almost right!)
  if (actual.toLowerCase() === expected.toLowerCase()) {
    const pLine = printLines[printLines.length - 1];
    return {
      title: 'Не совпадает регистр букв в выводе',
      line: pLine?.line,
      lineCode: pLine?.raw.trim(),
      why: `Получено «${actual}», а ожидалось «${expected}» — буквы верные, но отличается регистр (заглавные/строчные).`,
      howToFix: 'Проверьте регистр букв в строках вывода или используйте .lower() / .upper().',
      severity: 'logic',
    };
  }

  // 20. Smart numeric diff / general logic mismatch pointing to calculation line
  const aNum = Number(actual);
  const eNum = Number(expected);
  const pLine = printLines[printLines.length - 1];
  if (!Number.isNaN(aNum) && !Number.isNaN(eNum) && actual !== '' && expected !== '') {
    const diff = aNum - eNum;
    const direction = diff > 0 ? `больше на ${Math.abs(diff)}` : `меньше на ${Math.abs(diff)}`;
    const extraNudge =
      Math.abs(diff) === 1
        ? 'Разница ровно на 1 — чаще всего это строгий/нестрогий знак (< вместо <=), граница range() или лишний/пропущенный шаг счётчика.'
        : challenge.hint;
    return {
      title: `Неверный расчёт на тесте «${firstFailedTest.label}»`,
      line: pLine?.line,
      lineCode: pLine?.raw.trim(),
      why: `Ваш код вывел ${actual}, а правильный ответ — ${expected} (ваш результат ${direction}).`,
      howToFix: `Проверьте формулу, условие if и границы цикла. ${extraNudge}`,
      severity: 'logic',
    };
  }

  return {
    title: `Результат не совпадает на тесте «${firstFailedTest.label}»`,
    line: pLine?.line,
    lineCode: pLine?.raw.trim(),
    why: `Программа вывела «${actual || '(пусто)'}», а по условию ожидалось «${expected}».`,
    howToFix: `Проверьте порядок действий и условие отбора в вашем коде. Ориентир: ${challenge.hint}`,
    severity: 'logic',
  };
}

/**
 * Lightweight standalone error diagnostic for the FIPI Python scratchpad
 * (no test cases, only syntax & runtime analysis of the user's code).
 */
export function analyzeScratchpadError(code: string, errorMsg: string | null): CodeDiagnostic | null {
  if (!errorMsg) return null;
  const syntaxDiag = diagnoseSyntaxAndStructure(code, errorMsg);
  if (syntaxDiag) return syntaxDiag;
  return diagnoseRuntimeError(code, errorMsg);
}
