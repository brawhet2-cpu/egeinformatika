import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Lightbulb,
  Play,
  RotateCcw,
  Terminal,
  XCircle,
} from 'lucide-react';
import { CodeChallenge, TestCaseRunResult } from '../types';
import { evaluateCodeTests, runPython } from '../engine/pythonRunner';
import { analyzeStudentCode, CodeDiagnostic } from '../engine/codeDiagnostics';

interface CodeEditorPanelProps {
  challenge: CodeChallenge;
  initialCode?: string;
  onCodeChange?: (code: string) => void;
  onAllTestsPassed?: () => void;
  compact?: boolean;
}

const MOBILE_KEYS = [
  { label: 'Tab', insert: '    ' },
  { label: ':', insert: ':' },
  { label: '()', insert: '()' },
  { label: '[]', insert: '[]' },
  { label: '==', insert: ' == ' },
  { label: '//', insert: ' // ' },
  { label: '%', insert: ' % ' },
  { label: '<=', insert: ' <= ' },
];

export function CodeEditorPanel({
  challenge,
  initialCode,
  onCodeChange,
  onAllTestsPassed,
  compact = false,
}: CodeEditorPanelProps) {
  const [code, setCode] = useState(initialCode || challenge.starterCode);
  const [customStdin, setCustomStdin] = useState(challenge.testCases[0]?.stdin || '');
  const [consoleOutput, setConsoleOutput] = useState<string | null>(null);
  const [consoleError, setConsoleError] = useState<string | null>(null);
  const [runTimeMs, setRunTimeMs] = useState<number | null>(null);
  const [testResults, setTestResults] = useState<TestCaseRunResult[] | null>(null);
  const [allPassed, setAllPassed] = useState(false);
  const [diagnostic, setDiagnostic] = useState<CodeDiagnostic | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [mobileTab, setMobileTab] = useState<'code' | 'result'>('code');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setCode(initialCode || challenge.starterCode);
    setCustomStdin(challenge.testCases[0]?.stdin || '');
    setConsoleOutput(null);
    setConsoleError(null);
    setRunTimeMs(null);
    setTestResults(null);
    setAllPassed(false);
    setDiagnostic(null);
    setShowHint(false);
    setShowSolution(false);
    setMobileTab('code');
  }, [challenge.id, challenge.starterCode, challenge.testCases, initialCode]);

  const updateCode = (next: string) => {
    setCode(next);
    onCodeChange?.(next);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const updated = code.slice(0, start) + '    ' + code.slice(end);
      updateCode(updated);
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 4;
      });
    } else if (e.key === 'Enter') {
      const el = e.currentTarget;
      const start = el.selectionStart;
      const lineStart = code.lastIndexOf('\n', start - 1) + 1;
      const currentLine = code.slice(lineStart, start);
      const indentMatch = currentLine.match(/^(\s*)/);
      let indent = indentMatch ? indentMatch[1] : '';
      if (currentLine.trimEnd().endsWith(':')) {
        indent += '    ';
      }
      if (indent.length > 0) {
        e.preventDefault();
        const updated = code.slice(0, start) + '\n' + indent + code.slice(el.selectionEnd);
        updateCode(updated);
        requestAnimationFrame(() => {
          el.selectionStart = el.selectionEnd = start + 1 + indent.length;
        });
      }
    }
  };

  const insertSnippet = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      updateCode(code + snippet);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const updated = code.slice(0, start) + snippet + code.slice(end);
    updateCode(updated);
    const cursorPos = snippet === '()' || snippet === '[]' ? start + 1 : start + snippet.length;
    requestAnimationFrame(() => {
      el.focus();
      el.selectionStart = el.selectionEnd = cursorPos;
    });
  };

  const focusLine = (lineNum: number) => {
    setMobileTab('code');
    const lines = code.split('\n');
    const clamped = Math.max(1, Math.min(lineNum, lines.length));
    let offset = 0;
    for (let i = 0; i < clamped - 1; i++) {
      offset += lines[i].length + 1;
    }
    const lineEnd = offset + (lines[clamped - 1]?.length ?? 0);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.selectionStart = offset;
      el.selectionEnd = lineEnd;
    });
  };

  const handleRunOnly = () => {
    const res = runPython(code, customStdin);
    setConsoleOutput(res.stdout);
    setConsoleError(res.error);
    setRunTimeMs(res.durationMs);
    setDiagnostic(res.error ? analyzeStudentCode(code, challenge, null, res.error) : null);
    setMobileTab('result');
  };

  const handleCheckTests = () => {
    const firstRun = runPython(code, challenge.testCases[0]?.stdin || '');
    setConsoleOutput(firstRun.stdout);
    setConsoleError(firstRun.error);
    setRunTimeMs(firstRun.durationMs);

    const evaluated = evaluateCodeTests(code, challenge.testCases);
    setTestResults(evaluated.results);
    setAllPassed(evaluated.allPassed);
    if (evaluated.allPassed) {
      setDiagnostic(null);
      onAllTestsPassed?.();
    } else {
      setDiagnostic(analyzeStudentCode(code, challenge, evaluated.results, firstRun.error));
    }
    setMobileTab('result');
  };

  const handleReset = () => {
    updateCode(challenge.starterCode);
    setTestResults(null);
    setConsoleOutput(null);
    setConsoleError(null);
    setAllPassed(false);
    setDiagnostic(null);
  };

  const lineCount = Math.max(8, code.split('\n').length);

  return (
    <div className="space-y-4">
      {/* Task Statement */}
      <div className="bg-[#1B2529]/95 border border-[#789FA7]/35 rounded-2xl p-5 shadow-lg shadow-black/25">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <div className="text-xs text-[#BDD9DC] font-semibold tabular-nums">
            {challenge.egeNumber ? `Задание ЕГЭ №${challenge.egeNumber}` : 'Практика Python'} · {challenge.difficulty} · +{challenge.xpReward} XP
          </div>
          {allPassed && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="w-4 h-4" />
              <span>Все тесты пройдены</span>
            </div>
          )}
        </div>
        <h3 className="font-display text-lg font-bold text-white mb-2">{challenge.title}</h3>
        <p className="text-sm text-[#C4DFE2] leading-relaxed">{challenge.description}</p>

        {/* Hint & Solution Toggles */}
        <div className="flex flex-wrap items-center gap-4 mt-4 pt-3 border-t border-[#789FA7]/20 text-xs">
          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            className="inline-flex items-center gap-1.5 font-semibold text-[#DCEEEF] hover:text-white cursor-pointer transition-colors"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>{showHint ? 'Скрыть подсказку' : 'Показать подсказку'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSolution((v) => !v)}
            className="inline-flex items-center gap-1.5 font-semibold text-[#9AC0C6] hover:text-white cursor-pointer transition-colors"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{showSolution ? 'Скрыть эталонный код' : 'Посмотреть решение'}</span>
          </button>
        </div>

        {showHint && (
          <div className="spring-pop mt-3 bg-[#24343A] border border-[#9AC0C6]/35 rounded-xl px-4 py-3 text-xs text-[#EEF7F7] leading-relaxed">
            <span className="font-semibold text-[#BDD9DC]">Подсказка Пайтика: </span>
            {challenge.hint}
          </div>
        )}

        {showSolution && (
          <div className="spring-pop mt-3 bg-[#0F1619] border border-[#5B8088]/40 rounded-xl p-4 overflow-x-auto">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-[#9AC0C6]">Эталонное решение Python</span>
              <button
                type="button"
                onClick={() => updateCode(challenge.solution)}
                className="text-xs font-semibold text-[#DCEEEF] hover:text-white cursor-pointer"
              >
                Вставить в редактор
              </button>
            </div>
            <pre className="text-xs font-mono text-[#EEF7F7] leading-relaxed">
              <code>{challenge.solution}</code>
            </pre>
          </div>
        )}
      </div>

      {/* Mobile Tab Switcher */}
      <div className="flex md:hidden items-center gap-1 p-1 bg-[#151F23] border border-[#789FA7]/25 rounded-xl">
        <button
          type="button"
          onClick={() => setMobileTab('code')}
          className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
            mobileTab === 'code' ? 'bg-[#DCEEEF] text-[#131A1D] shadow-sm' : 'text-[#9AC0C6]'
          }`}
        >
          Редактор кода
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('result')}
          className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
            mobileTab === 'result' ? 'bg-[#DCEEEF] text-[#131A1D] shadow-sm' : 'text-[#9AC0C6]'
          }`}
        >
          Результат
        </button>
      </div>

      {/* Split Workspace: Editor + Output/Tests */}
      <div className={`grid grid-cols-1 ${compact ? 'lg:grid-cols-12' : 'md:grid-cols-12'} gap-4 items-stretch`}>
        {/* Code Editor Column */}
        <div
          className={`${compact ? 'lg:col-span-7' : 'md:col-span-7'} ${
            mobileTab === 'code' ? 'flex' : 'hidden md:flex'
          } flex-col bg-[#0F1619] rounded-2xl overflow-hidden border border-[#5B8088]/45 shadow-xl shadow-black/30`}
        >
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#5B8088]/25 bg-[#151F23] text-xs text-[#9AC0C6]">
            <span className="font-mono">main.py</span>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-[#9AC0C6] hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Сбросить</span>
            </button>
          </div>

          <div className="flex flex-1 min-h-[230px] max-h-[380px] overflow-auto">
            <div
              aria-hidden="true"
              className="py-3.5 px-3 text-right select-none font-mono text-xs text-[#46646C] leading-6 bg-[#0B1114] border-r border-[#5B8088]/20 tabular-nums"
            >
              {Array.from({ length: lineCount }, (_, i) => {
                const lineNum = i + 1;
                const isErrLine = !allPassed && diagnostic?.line === lineNum;
                return (
                  <div
                    key={i}
                    className={
                      isErrLine
                        ? 'bg-rose-500/30 text-rose-200 font-bold rounded px-1 -mx-1'
                        : undefined
                    }
                  >
                    {lineNum}
                  </div>
                );
              })}
            </div>
            <textarea
              ref={textareaRef}
              value={code}
              onChange={(e) => updateCode(e.target.value)}
              onKeyDown={handleKeyDown}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              aria-label="Редактор кода Python"
              className="code-input flex-1 w-full bg-transparent text-[#EEF7F7] p-3.5 text-sm leading-6 resize-none focus:outline-none whitespace-pre overflow-x-auto"
            />
          </div>

          {/* Mobile/Touch Quick Python Keys */}
          <div className="flex items-center gap-1.5 px-3 py-2 bg-[#131C20] border-t border-[#5B8088]/20 overflow-x-auto">
            {MOBILE_KEYS.map((k) => (
              <button
                key={k.label}
                type="button"
                onClick={() => insertSnippet(k.insert)}
                className="min-h-[34px] px-2.5 py-1 bg-[#1E2C31] hover:bg-[#2B3E45] border border-[#789FA7]/25 text-[#DCEEEF] font-mono text-xs rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                {k.label}
              </button>
            ))}
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#151F23] border-t border-[#5B8088]/25">
            <button
              type="button"
              onClick={handleRunOnly}
              className="min-h-[40px] flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#DCEEEF] bg-[#233339] hover:bg-[#30454C] border border-[#789FA7]/30 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <Terminal className="w-3.5 h-3.5 text-[#9AC0C6]" />
              <span>Запустить</span>
            </button>
            <button
              type="button"
              onClick={handleCheckTests}
              className="min-h-[40px] flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#131A1D] bg-[#DCEEEF] hover:bg-white rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Проверить решение</span>
            </button>
          </div>
        </div>

        {/* Console & Test Results Column */}
        <div
          className={`${compact ? 'lg:col-span-5' : 'md:col-span-5'} ${
            mobileTab === 'result' ? 'flex' : 'hidden md:flex'
          } flex-col bg-[#1B2529]/95 border border-[#789FA7]/35 rounded-2xl p-4 space-y-4 shadow-xl shadow-black/25`}
        >
          {challenge.testCases.some((t) => t.stdin) && (
            <div>
              <label className="block text-xs font-semibold text-[#9AC0C6] mb-1">
                Входные данные
              </label>
              <textarea
                rows={2}
                value={customStdin}
                onChange={(e) => setCustomStdin(e.target.value)}
                className="w-full font-mono text-xs bg-[#12191C] text-[#EEF7F7] border border-[#5B8088]/40 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-[#9AC0C6]"
              />
            </div>
          )}

          {/* Code Mentor Diagnostic Panel */}
          {diagnostic && !allPassed && (
            <div
              key={`${diagnostic.title}-${diagnostic.line ?? 'x'}`}
              className="spring-pop bg-[#22191C] border border-rose-400/40 rounded-xl p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-rose-200">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                  <span>Разбор вашего кода</span>
                </div>
                {diagnostic.line && (
                  <button
                    type="button"
                    onClick={() => focusLine(diagnostic.line!)}
                    className="text-[11px] font-mono font-semibold text-rose-200 hover:text-white underline underline-offset-2 cursor-pointer tabular-nums shrink-0"
                  >
                    Строка {diagnostic.line} →
                  </button>
                )}
              </div>

              <div className="text-xs font-bold text-white leading-snug">{diagnostic.title}</div>

              {diagnostic.lineCode && (
                <div className="bg-[#120D0F] border border-rose-400/25 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-rose-100 overflow-x-auto whitespace-pre">
                  {diagnostic.line && (
                    <span className="text-rose-300/75 select-none mr-2 tabular-nums">
                      {diagnostic.line}:
                    </span>
                  )}
                  {diagnostic.lineCode}
                </div>
              )}

              <p className="text-xs text-[#EEF7F7]/90 leading-relaxed">
                <span className="font-semibold text-rose-200">Почему: </span>
                {diagnostic.why}
              </p>

              <div className="text-xs text-[#DCEEEF] leading-relaxed bg-[#182226] border border-[#789FA7]/25 rounded-lg px-2.5 py-2">
                <span className="font-semibold text-[#BDD9DC]">Как исправить: </span>
                {diagnostic.howToFix}
              </div>
            </div>
          )}

          {/* Console Output */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-[#9AC0C6]">Вывод программы</span>
              {runTimeMs !== null && (
                <span className="font-mono text-[#789FA7] tabular-nums">{runTimeMs} мс</span>
              )}
            </div>
            <div className="bg-[#0F1619] border border-[#5B8088]/35 rounded-xl p-3 font-mono text-xs min-h-[68px] max-h-[140px] overflow-auto">
              {consoleError ? (
                <div className="text-rose-300 whitespace-pre-wrap">{consoleError}</div>
              ) : consoleOutput !== null ? (
                <div className="text-[#EEF7F7] whitespace-pre-wrap">
                  {consoleOutput || '(пустой вывод)'}
                </div>
              ) : (
                <div className="text-[#5B8088]">Нажмите «Запустить» или «Проверить решение»</div>
              )}
            </div>
          </div>

          {/* Automated Test Cases */}
          <div className="flex-1">
            <div className="text-xs font-semibold text-[#9AC0C6] mb-2">
              Проверка решения
            </div>
            <div className="space-y-2">
              {challenge.testCases.map((tc) => {
                const res = testResults?.find((r) => r.testId === tc.id);
                return (
                  <div
                    key={tc.id}
                    className={`rounded-xl border px-3 py-2.5 text-xs ${
                      !res
                        ? 'border-[#789FA7]/25 bg-[#141D20] text-[#C4DFE2]'
                        : res.passed
                        ? 'border-emerald-400/45 bg-emerald-950/60 text-emerald-100'
                        : 'border-rose-400/45 bg-rose-950/60 text-rose-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-semibold">
                      <span className="truncate">{tc.label}</span>
                      {res ? (
                        res.passed ? (
                          <span className="inline-flex items-center gap-1 text-emerald-300 shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Верно</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-300 shrink-0">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Ошибка</span>
                          </span>
                        )
                      ) : (
                        <span className="text-[#5B8088] font-normal shrink-0">Ожидает</span>
                      )}
                    </div>
                    {res && !res.passed && (
                      <div className="mt-1.5 font-mono text-[11px] space-y-0.5 text-rose-200">
                        <div>Ожидалось: {res.expected}</div>
                        <div>Получено: {res.error ? res.error : res.actual || '(пусто)'}</div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
