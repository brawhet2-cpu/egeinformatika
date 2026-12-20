import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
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
import { analyzeStudentCode, CodeDiagnostic } from '../engine/codeDiagnostics';
import { evaluateCodeTests, runPython } from '../engine/pythonRunner';
import { CodeChallenge, TestCaseRunResult } from '../types';
import { EASE_OUT } from './MotionPrimitives';
import { PythonCodeView } from './PythonCodeView';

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
      <div className="surface-card rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-2 mb-1.5">
          <div>
            <h3 className="text-lg font-medium text-[#EDF2F5]">{challenge.title}</h3>
            <div className="text-xs text-[#97A3B0] font-mono tabular-nums mt-0.5">
              <span className={challenge.egeNumber ? 'text-[#F0BC68]' : 'text-[#67D5CF]'}>
                {challenge.egeNumber ? `Задание ЕГЭ №${challenge.egeNumber}` : 'Практика Python'}
              </span>{' '}
              · {challenge.difficulty} · +{challenge.xpReward} XP
            </div>
          </div>
          {allPassed && (
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#4CC38A] shrink-0">
              <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
              <span>Все тесты пройдены</span>
            </div>
          )}
        </div>
        <p className="text-sm text-[#97A3B0] leading-relaxed mt-2">{challenge.description}</p>

        {/* Hint & Solution Toggles */}
        <div className="flex flex-wrap items-center gap-4 mt-4 pt-3 border-t border-white/[0.08] text-xs">
          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            className="inline-flex items-center gap-1.5 font-medium text-[#EDF2F5] hover:text-white cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5 text-[#67D5CF]" strokeWidth={1.5} />
            <span>{showHint ? 'Скрыть подсказку' : 'Показать подсказку'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSolution((v) => !v)}
            className="inline-flex items-center gap-1.5 font-medium text-[#97A3B0] hover:text-[#EDF2F5] cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>{showSolution ? 'Скрыть эталонный код' : 'Посмотреть решение'}</span>
          </button>
        </div>

        <AnimatePresence>
          {showHint && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
              className="overflow-hidden"
            >
              <div className="mt-3 bg-[#0F151B] border border-white/[0.08] rounded-xl px-4 py-3 text-xs text-[#D8E1E8] leading-relaxed">
                <span className="font-medium text-[#67D5CF]">Подсказка: </span>
                {challenge.hint}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showSolution && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
              className="overflow-hidden"
            >
              <div className="mt-3 bg-[#090C10] border border-white/[0.08] rounded-xl overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2 bg-[#10151B] border-b border-white/[0.08]">
                  <span className="text-xs font-mono text-[#97A3B0]">Эталонное решение Python</span>
                  <button
                    type="button"
                    onClick={() => updateCode(challenge.solution)}
                    className="text-xs font-medium text-[#67D5CF] hover:text-[#EDF2F5] cursor-pointer"
                  >
                    Вставить в редактор
                  </button>
                </div>
                <PythonCodeView code={challenge.solution} showLineNumbers className="text-xs" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="flex md:hidden items-center gap-1 p-1 bg-[#10151B] border border-white/[0.08] rounded-xl">
        <button
          type="button"
          onClick={() => setMobileTab('code')}
          className={`flex-1 h-8 text-xs font-medium rounded-lg cursor-pointer ${
            mobileTab === 'code' ? 'bg-[#EDF2F5] text-[#0E1217]' : 'text-[#97A3B0]'
          }`}
        >
          Редактор кода
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('result')}
          className={`flex-1 h-8 text-xs font-medium rounded-lg cursor-pointer ${
            mobileTab === 'result' ? 'bg-[#EDF2F5] text-[#0E1217]' : 'text-[#97A3B0]'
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
          } flex-col bg-[#090C10] rounded-2xl overflow-hidden border border-white/[0.08]`}
        >
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/[0.08] bg-[#10151B] text-xs text-[#97A3B0]">
            <span className="font-mono">main.py</span>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-[#97A3B0] hover:text-[#EDF2F5] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Сбросить</span>
            </button>
          </div>

          <div className="flex flex-1 min-h-[230px] max-h-[380px] overflow-auto">
            <div
              aria-hidden="true"
              className="py-3.5 px-3 text-right select-none font-mono text-xs text-[#525C68] leading-6 bg-[#070A0D] border-r border-white/[0.06] tabular-nums"
            >
              {Array.from({ length: lineCount }, (_, i) => {
                const lineNum = i + 1;
                const isErrLine = !allPassed && diagnostic?.line === lineNum;
                return (
                  <div
                    key={i}
                    className={
                      isErrLine
                        ? 'bg-[#F06469]/25 text-[#FADAD9] font-medium rounded px-1 -mx-1'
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
              className="code-input flex-1 w-full bg-transparent text-[#EDF2F5] p-3.5 text-sm leading-6 resize-none focus:outline-none whitespace-pre overflow-x-auto"
            />
          </div>

          {/* Quick Python Keycaps */}
          <div className="flex items-center gap-1.5 px-3 py-2 bg-[#10151B] border-t border-white/[0.06] overflow-x-auto">
            {MOBILE_KEYS.map((k) => (
              <button
                key={k.label}
                type="button"
                onClick={() => insertSnippet(k.insert)}
                className="kbd-cap h-7 px-2 hover:bg-[#232D39] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {k.label}
              </button>
            ))}
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#10151B] border-t border-white/[0.08]">
            <button
              type="button"
              onClick={handleRunOnly}
              className="h-9 flex items-center gap-1.5 px-3.5 text-xs font-medium text-[#EDF2F5] bg-[#1B232C] hover:bg-[#232D39] border border-white/[0.08] rounded-lg whitespace-nowrap cursor-pointer"
            >
              <Terminal className="w-3.5 h-3.5 text-[#97A3B0]" strokeWidth={1.5} />
              <span>Запустить</span>
            </button>
            <button
              type="button"
              onClick={handleCheckTests}
              className="btn-tactile h-9 flex items-center gap-1.5 px-4 text-xs font-medium text-[#0E1217] bg-[#EDF2F5] hover:bg-white rounded-lg whitespace-nowrap cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" strokeWidth={1.5} />
              <span>Проверить решение</span>
            </button>
          </div>
        </div>

        {/* Console & Test Results Column */}
        <div
          className={`${compact ? 'lg:col-span-5' : 'md:col-span-5'} ${
            mobileTab === 'result' ? 'flex' : 'hidden md:flex'
          } flex-col surface-card rounded-2xl p-4 space-y-4`}
        >
          {challenge.testCases.some((t) => t.stdin) && (
            <div>
              <label className="block text-xs text-[#97A3B0] mb-1">
                Входные данные
              </label>
              <textarea
                rows={2}
                value={customStdin}
                onChange={(e) => setCustomStdin(e.target.value)}
                className="w-full font-mono text-xs bg-[#090C10] text-[#EDF2F5] border border-white/[0.08] rounded-lg p-2.5 focus:outline-none focus:border-[#67D5CF]"
              />
            </div>
          )}

          {/* Code Mentor Diagnostic Panel */}
          <AnimatePresence>
            {diagnostic && !allPassed && (
              <motion.div
                key={`${diagnostic.title}-${diagnostic.line ?? 'x'}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                className="bg-[#261418] border border-[#F06469]/35 rounded-xl p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#FADAD9]">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#F06469] shrink-0" strokeWidth={1.5} />
                    <span>Разбор вашего кода</span>
                  </div>
                  {diagnostic.line && (
                    <button
                      type="button"
                      onClick={() => focusLine(diagnostic.line!)}
                      className="text-[11px] font-mono text-[#FADAD9] hover:text-white underline underline-offset-2 cursor-pointer tabular-nums shrink-0"
                    >
                      Строка {diagnostic.line} →
                    </button>
                  )}
                </div>

                <div className="text-xs font-medium text-[#EDF2F5] leading-snug">{diagnostic.title}</div>

                {diagnostic.lineCode && (
                  <div className="bg-[#120B0D] border border-[#F06469]/25 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-[#FADAD9] overflow-x-auto whitespace-pre">
                    {diagnostic.line && (
                      <span className="text-[#F06469]/80 select-none mr-2 tabular-nums">
                        {diagnostic.line}:
                      </span>
                    )}
                    {diagnostic.lineCode}
                  </div>
                )}

                <p className="text-xs text-[#EDF2F5]/90 leading-relaxed">
                  <span className="font-medium text-[#FADAD9]">Почему: </span>
                  {diagnostic.why}
                </p>

                <div className="text-xs text-[#D8E1E8] leading-relaxed bg-[#10151B] border border-white/[0.08] rounded-lg px-2.5 py-2">
                  <span className="font-medium text-[#67D5CF]">Как исправить: </span>
                  {diagnostic.howToFix}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Console Output */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[#97A3B0]">Вывод программы</span>
              {runTimeMs !== null && (
                <span className="font-mono text-[#7A8694] tabular-nums">{runTimeMs} мс</span>
              )}
            </div>
            <div className="bg-[#090C10] border border-white/[0.08] rounded-xl p-3 font-mono text-xs min-h-[68px] max-h-[140px] overflow-auto">
              {consoleError ? (
                <div className="text-[#F06469] whitespace-pre-wrap">{consoleError}</div>
              ) : consoleOutput !== null ? (
                <div className="text-[#EDF2F5] whitespace-pre-wrap">
                  {consoleOutput || '(пустой вывод)'}
                </div>
              ) : (
                <div className="text-[#525C68]">Нажмите «Запустить» или «Проверить решение»</div>
              )}
            </div>
          </div>

          {/* Automated Test Cases */}
          <div className="flex-1">
            <div className="text-xs text-[#97A3B0] mb-2">Проверка решения</div>
            <div className="space-y-2">
              {challenge.testCases.map((tc) => {
                const res = testResults?.find((r) => r.testId === tc.id);
                return (
                  <div
                    key={tc.id}
                    className={`rounded-xl border px-3 py-2.5 text-xs transition-colors ${
                      !res
                        ? 'border-white/[0.08] bg-[#10151B] text-[#D8E1E8]'
                        : res.passed
                        ? 'border-[#4CC38A]/35 bg-[#12241D] text-[#D8F3E5]'
                        : 'border-[#F06469]/35 bg-[#261418] text-[#FADAD9]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-medium">
                      <span className="truncate">{tc.label}</span>
                      {res ? (
                        res.passed ? (
                          <span className="inline-flex items-center gap-1 text-[#4CC38A] shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                            <span>Верно</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#F06469] shrink-0">
                            <XCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                            <span>Ошибка</span>
                          </span>
                        )
                      ) : (
                        <span className="text-[#525C68] font-normal shrink-0">Ожидает</span>
                      )}
                    </div>
                    {res && !res.passed && (
                      <div className="mt-1.5 font-mono text-[11px] space-y-0.5 text-[#FADAD9]">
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
