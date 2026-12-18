import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Code2,
  CornerDownLeft,
  Eye,
  Lightbulb,
  Play,
  RotateCcw,
  Shuffle,
  Terminal,
  XCircle,
} from 'lucide-react';
import { FIPI_EGE_NUMBERS, FIPI_TASKS } from '../data/fipiTasks';
import { analyzeScratchpadError } from '../engine/codeDiagnostics';
import { runPython } from '../engine/pythonRunner';
import { FipiDifficulty, FipiTask, StudentAccount } from '../types';
import { FipiVisualBlock } from './FipiVisualBlock';
import { Mascot } from './Mascot';

interface FipiTrainerViewProps {
  account: StudentAccount;
  onSaveCode: (key: string, code: string) => void;
  onRecordAttempt: (
    taskId: string,
    isCorrect: boolean,
    answerText: string,
    xpReward: number
  ) => { earnedXp: number; newlyUnlockedBadges: string[] };
}

const SCRATCH_KEYS = [
  { label: 'Tab', insert: '    ' },
  { label: ':', insert: ':' },
  { label: '()', insert: '()' },
  { label: '[]', insert: '[]' },
  { label: '==', insert: ' == ' },
  { label: '<=', insert: ' <= ' },
  { label: '//', insert: ' // ' },
  { label: '%', insert: ' % ' },
];

function normalizeAnswer(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

function isFipiAnswerCorrect(task: FipiTask, raw: string): boolean {
  const norm = normalizeAnswer(raw);
  if (!norm) return false;
  return task.acceptedAnswers.some((acc) => normalizeAnswer(acc) === norm);
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function FipiTrainerView({
  account,
  onSaveCode,
  onRecordAttempt,
}: FipiTrainerViewProps) {
  const [selectedNumber, setSelectedNumber] = useState<number | 'all'>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<FipiDifficulty | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unsolved' | 'solved'>('all');
  const [selectedTaskId, setSelectedTaskId] = useState<string>(FIPI_TASKS[0].id);

  // Active task interactive state
  const [answerInput, setAnswerInput] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [showSolutionCode, setShowSolutionCode] = useState(false);

  // Built-in Python scratchpad state
  const [scratchOpen, setScratchOpen] = useState(true);
  const [code, setCode] = useState('');
  const [stdout, setStdout] = useState<string | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [runMs, setRunMs] = useState<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Timed 5-task Mini-Variant mode
  const [variantTasks, setVariantTasks] = useState<FipiTask[] | null>(null);
  const [variantIdx, setVariantIdx] = useState(0);
  const [variantAnswers, setVariantAnswers] = useState<Record<string, string>>({});
  const [variantElapsedSec, setVariantElapsedSec] = useState(0);
  const [variantSubmitted, setVariantSubmitted] = useState(false);

  const solvedSet = useMemo(
    () => new Set(account.solvedFipiIds || []),
    [account.solvedFipiIds]
  );

  const filteredTasks = useMemo(() => {
    return FIPI_TASKS.filter((t) => {
      if (selectedNumber !== 'all' && t.egeNumber !== selectedNumber) return false;
      if (difficultyFilter !== 'all' && t.difficulty !== difficultyFilter) return false;
      if (statusFilter === 'solved' && !solvedSet.has(t.id)) return false;
      if (statusFilter === 'unsolved' && solvedSet.has(t.id)) return false;
      return true;
    });
  }, [selectedNumber, difficultyFilter, statusFilter, solvedSet]);

  const activeTask: FipiTask = useMemo(() => {
    if (variantTasks && variantTasks[variantIdx]) {
      return variantTasks[variantIdx];
    }
    return (
      filteredTasks.find((t) => t.id === selectedTaskId) ||
      filteredTasks[0] ||
      FIPI_TASKS.find((t) => t.id === selectedTaskId) ||
      FIPI_TASKS[0]
    );
  }, [variantTasks, variantIdx, filteredTasks, selectedTaskId]);

  const codeKey = `fipi_${activeTask.id}`;

  // Sync editor & answer field when switching task
  useEffect(() => {
    const saved = account.savedCode[codeKey];
    setCode(saved || activeTask.starterCode);
    setStdout(null);
    setRunError(null);
    setRunMs(null);
    setFeedback(null);
    setShowHint(false);
    setShowExplanation(false);
    setShowSolutionCode(false);

    if (variantTasks) {
      setAnswerInput(variantAnswers[activeTask.id] || '');
    } else {
      const prev = account.fipiAttempts?.[activeTask.id];
      setAnswerInput(prev?.solved && prev.lastAnswer ? prev.lastAnswer : '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTask.id, variantTasks]);

  // Mini-variant timer
  useEffect(() => {
    if (!variantTasks || variantSubmitted) return;
    const id = window.setInterval(() => {
      setVariantElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [variantTasks, variantSubmitted]);

  const updateCode = (next: string) => {
    setCode(next);
    onSaveCode(codeKey, next);
  };

  const scratchDiag = useMemo(
    () => analyzeScratchpadError(code, runError),
    [code, runError]
  );

  const focusScratchLine = (lineNum: number) => {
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

  const handleRunScratch = () => {
    const res = runPython(code, '');
    setStdout(res.stdout);
    setRunError(res.error);
    setRunMs(res.durationMs);
  };

  const handleCopyOutputToAnswer = () => {
    if (!stdout) return;
    const lines = stdout
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const last = lines[lines.length - 1];
    if (!last) return;
    setAnswerInput(last);
    if (variantTasks) {
      setVariantAnswers((prev) => ({ ...prev, [activeTask.id]: last }));
    }
  };

  const handleScratchKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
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
      if (currentLine.trimEnd().endsWith(':')) indent += '    ';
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

  const handleCheckSingleAnswer = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = answerInput.trim();
    if (!trimmed) {
      setFeedback({ ok: false, text: 'Введите ответ в поле перед проверкой.' });
      return;
    }
    const ok = isFipiAnswerCorrect(activeTask, trimmed);
    const { earnedXp } = onRecordAttempt(activeTask.id, ok, trimmed, activeTask.xpReward);
    if (ok) {
      setFeedback({
        ok: true,
        text:
          earnedXp > 0
            ? `Верно! Задание ФИПИ засчитано (+${earnedXp} XP).`
            : 'Верно! Отличный результат.',
      });
    } else {
      setFeedback({
        ok: false,
        text: 'Ответ пока не совпал с эталоном ФИПИ. Проверьте вычисления в черновике Python или откройте подсказку.',
      });
    }
  };

  const handleStartMiniVariant = () => {
    const unsolved = FIPI_TASKS.filter((t) => !solvedSet.has(t.id));
    const solved = FIPI_TASKS.filter((t) => solvedSet.has(t.id));
    const shuffle = <T,>(arr: T[]) => [...arr].sort(() => Math.random() - 0.5);

    // Pick 5 tasks with distinct ЕГЭ numbers when possible
    const pool = [...shuffle(unsolved), ...shuffle(solved)];
    const picked: FipiTask[] = [];
    const seenNums = new Set<number>();
    for (const item of pool) {
      if (picked.length >= 5) break;
      if (!seenNums.has(item.egeNumber)) {
        picked.push(item);
        seenNums.add(item.egeNumber);
      }
    }
    for (const item of pool) {
      if (picked.length >= 5) break;
      if (!picked.some((p) => p.id === item.id)) picked.push(item);
    }
    picked.sort((a, b) => a.egeNumber - b.egeNumber);

    setVariantTasks(picked);
    setVariantIdx(0);
    setVariantAnswers({});
    setVariantElapsedSec(0);
    setVariantSubmitted(false);
    setFeedback(null);
  };

  const handleSubmitMiniVariant = () => {
    if (!variantTasks) return;
    for (const task of variantTasks) {
      const ans = (variantAnswers[task.id] || '').trim();
      if (ans) {
        const ok = isFipiAnswerCorrect(task, ans);
        onRecordAttempt(task.id, ok, ans, task.xpReward);
      }
    }
    setVariantSubmitted(true);
  };

  const handlePickRandomUnsolved = () => {
    const pool = filteredTasks.filter((t) => t.id !== activeTask.id);
    if (pool.length === 0) return;
    const next = pool[Math.floor(Math.random() * pool.length)];
    setSelectedTaskId(next.id);
  };

  // Mini-Variant Results Screen
  if (variantTasks && variantSubmitted) {
    const graded = variantTasks.map((task) => {
      const raw = (variantAnswers[task.id] || '').trim();
      const ok = isFipiAnswerCorrect(task, raw);
      return { task, raw, ok };
    });
    const correctCount = graded.filter((g) => g.ok).length;
    const pct = Math.round((correctCount / graded.length) * 100);

    return (
      <div className="space-y-6">
        <section className="bg-[#1B2529] border border-[#8BB0B6]/40 rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 glass-panel">
          <div className="flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
            <Mascot mood={correctCount >= 4 ? 'celebrate' : 'encourage'} size="md" tone="dark" />
            <div>
              <div className="text-xs font-bold text-[#BDD9DC] mb-1">
                Мини-вариант ФИПИ завершён
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Решено {correctCount} из {graded.length} заданий
              </h2>
              <p className="text-sm text-[#C4DFE2] mt-1">
                {correctCount >= 4
                  ? 'Уверенный экзаменационный темп! Все верные задания сохранены в вашем прогрессе.'
                  : 'Отличная тренировка! Разберите задания, где возникли расхождения, и соберите новый вариант.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 shrink-0 tabular-nums w-full md:w-auto">
            <div className="bg-[#12191C] border border-[#789FA7]/25 rounded-2xl px-4 py-3 text-center">
              <div className="font-display text-xl font-bold text-white">{pct}%</div>
              <div className="text-[11px] text-[#9AC0C6]">Точность</div>
            </div>
            <div className="bg-[#12191C] border border-[#789FA7]/25 rounded-2xl px-4 py-3 text-center">
              <div className="font-mono text-xl font-bold text-[#BDD9DC]">
                {formatTimer(variantElapsedSec)}
              </div>
              <div className="text-[11px] text-[#9AC0C6]">Время</div>
            </div>
          </div>
        </section>

        <div className="space-y-3">
          {graded.map(({ task, raw, ok }) => (
            <div
              key={task.id}
              className={`rounded-2xl border p-5 space-y-2.5 ${
                ok
                  ? 'bg-[#172528] border-emerald-400/35'
                  : 'bg-[#221A1D] border-rose-400/40'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#9AC0C6] tabular-nums">
                  ЕГЭ №{task.egeNumber} · {task.fipiCode} · {task.title}
                </div>
                <div
                  className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                    ok ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {ok ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Верно</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4" />
                      <span>Неверно</span>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-[#12191C]/80 border border-[#789FA7]/20 rounded-xl px-3.5 py-2">
                  <span className="text-[#8BB0B6]">Ваш ответ: </span>
                  <span className="font-mono text-white font-semibold">
                    {raw || 'не указан'}
                  </span>
                </div>
                <div className="bg-[#12191C]/80 border border-[#789FA7]/20 rounded-xl px-3.5 py-2">
                  <span className="text-[#8BB0B6]">Ответ ФИПИ: </span>
                  <span className="font-mono text-emerald-200 font-semibold">
                    {task.acceptedAnswers[0]}
                  </span>
                </div>
              </div>

              <div className="text-xs text-[#C4DFE2] leading-relaxed">
                {task.explanation.join(' ')}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => {
              setVariantTasks(null);
              setVariantSubmitted(false);
            }}
            className="min-h-[44px] px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#EEF7F7] bg-[#223035] hover:bg-[#30454C] border border-[#789FA7]/35 rounded-2xl transition-colors cursor-pointer"
          >
            Вернуться в банк ФИПИ
          </button>
          <button
            type="button"
            onClick={handleStartMiniVariant}
            className="min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-bold text-[#131A1D] bg-[#DCEEEF] hover:bg-white rounded-2xl transition-colors cursor-pointer"
          >
            <Shuffle className="w-4 h-4" />
            <span>Собрать новый вариант</span>
          </button>
        </div>
      </div>
    );
  }

  const isSolved = solvedSet.has(activeTask.id);
  const lineCount = Math.max(8, code.split('\n').length);

  return (
    <div className="space-y-6">
      {/* Mini-Variant Active Session Bar OR Bank Filter Toolbar */}
      {variantTasks ? (
        <div className="bg-[#1B2529] border border-[#8BB0B6]/40 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 overflow-x-auto">
            {variantTasks.map((t, idx) => {
              const active = idx === variantIdx;
              const hasAns = Boolean((variantAnswers[t.id] || '').trim());
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setVariantIdx(idx)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer border tabular-nums flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#DCEEEF] text-[#131A1D] border-[#DCEEEF]'
                      : hasAns
                      ? 'bg-[#23363C] text-white border-[#8BB0B6]/45'
                      : 'bg-[#12191C] text-[#9AC0C6] border-[#789FA7]/25 hover:text-white'
                  }`}
                >
                  <span>№{t.egeNumber}</span>
                  {hasAns && !active && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#DCEEEF] tabular-nums">
              <Clock className="w-4 h-4 text-[#9AC0C6]" />
              <span>{formatTimer(variantElapsedSec)}</span>
            </div>
            <button
              type="button"
              onClick={() => setVariantTasks(null)}
              className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-[#9AC0C6] hover:text-white bg-[#141E22] border border-[#789FA7]/25 rounded-xl cursor-pointer"
            >
              Выйти
            </button>
            <button
              type="button"
              onClick={handleSubmitMiniVariant}
              className="min-h-[36px] px-4 py-1.5 text-xs font-bold text-[#131A1D] bg-[#DCEEEF] hover:bg-white rounded-xl cursor-pointer"
            >
              Проверить вариант
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-[#1B2529]/95 border border-[#789FA7]/35 rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#BDD9DC] font-semibold tabular-nums">
              Открытый банк ФИПИ · Решено {solvedSet.size} из {FIPI_TASKS.length} заданий
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePickRandomUnsolved}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#DCEEEF] bg-[#223035] hover:bg-[#30454C] border border-[#789FA7]/30 rounded-xl transition-colors cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#9AC0C6]" />
                <span>Случайная</span>
              </button>
              <button
                type="button"
                onClick={handleStartMiniVariant}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-[#131A1D] bg-[#DCEEEF] hover:bg-white rounded-xl transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Тренировка: 5 заданий</span>
              </button>
            </div>
          </div>

          {/* Number Filter Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedNumber('all')}
              className={`min-h-[34px] px-3 py-1 text-xs font-bold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedNumber === 'all'
                  ? 'bg-[#DCEEEF] text-[#131A1D]'
                  : 'bg-[#131D21] text-[#9AC0C6] hover:text-white border border-[#789FA7]/20'
              }`}
            >
              Все номера
            </button>
            {FIPI_EGE_NUMBERS.map((num) => {
              const tasksForNum = FIPI_TASKS.filter((t) => t.egeNumber === num);
              const allNumSolved = tasksForNum.every((t) => solvedSet.has(t.id));
              const active = selectedNumber === num;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => setSelectedNumber(num)}
                  className={`min-h-[34px] px-3 py-1 text-xs font-bold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums inline-flex items-center gap-1 ${
                    active
                      ? 'bg-[#DCEEEF] text-[#131A1D]'
                      : 'bg-[#131D21] text-[#C4DFE2] hover:text-white border border-[#789FA7]/20'
                  }`}
                >
                  <span>№{num}</span>
                  {allNumSolved && !active && (
                    <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Secondary Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#789FA7]/15">
            <div className="flex items-center gap-1 bg-[#12191C] p-1 rounded-xl border border-[#789FA7]/20">
              {(['all', 'Базовый', 'Повышенный', 'Высокий'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficultyFilter(d)}
                  className={`min-h-[30px] px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    difficultyFilter === d
                      ? 'bg-[#2B4047] text-white'
                      : 'text-[#8BB0B6] hover:text-[#DCEEEF]'
                  }`}
                >
                  {d === 'all' ? 'Любая сложность' : d}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-[#12191C] p-1 rounded-xl border border-[#789FA7]/20">
              {(
                [
                  { id: 'all', label: 'Все' },
                  { id: 'unsolved', label: 'Новые' },
                  { id: 'solved', label: 'Решённые' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStatusFilter(s.id)}
                  className={`min-h-[30px] px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === s.id
                      ? 'bg-[#2B4047] text-white'
                      : 'text-[#8BB0B6] hover:text-[#DCEEEF]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Solving Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Catalog Sidebar (hidden during Mini-Variant to keep exam focus) */}
        {!variantTasks && (
          <aside className="lg:col-span-4 bg-[#1B2529]/95 border border-[#789FA7]/35 rounded-3xl p-4 shadow-xl shadow-black/25">
            <div className="flex items-center justify-between text-xs font-bold text-[#8BB0B6] px-2 pb-3 border-b border-[#789FA7]/20 tabular-nums">
              <span>Задания ФИПИ</span>
              <span>{filteredTasks.length}</span>
            </div>

            {filteredTasks.length === 0 ? (
              <div className="py-10 px-4 text-center space-y-2">
                <p className="text-sm text-[#C4DFE2] font-semibold">
                  По выбранным фильтрам заданий нет
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedNumber('all');
                    setDifficultyFilter('all');
                    setStatusFilter('all');
                  }}
                  className="text-xs font-bold text-[#DCEEEF] hover:text-white underline cursor-pointer"
                >
                  Сбросить фильтры
                </button>
              </div>
            ) : (
              <div className="mt-2 space-y-1 max-h-[320px] lg:max-h-[680px] overflow-y-auto pr-1">
                {filteredTasks.map((t) => {
                  const solved = solvedSet.has(t.id);
                  const active = t.id === activeTask.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTaskId(t.id)}
                      className={`w-full text-left px-3.5 py-3 rounded-2xl transition-colors flex items-start justify-between gap-3 cursor-pointer border ${
                        active
                          ? 'bg-gradient-to-r from-[#314A52] to-[#466770] border-[#BDD9DC]/50 text-white shadow-md'
                          : 'border-transparent hover:bg-[#233238] text-[#DCEEEF]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold leading-snug">
                          №{t.egeNumber}. {t.title}
                        </div>
                        <div
                          className={`text-xs mt-0.5 tabular-nums ${
                            active ? 'text-[#DCEEEF]' : 'text-[#8BB0B6]'
                          }`}
                        >
                          {t.difficulty} · ~{t.estimatedMin} мин · +{t.xpReward} XP
                        </div>
                      </div>
                      {solved ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
                      ) : (
                        <BookOpen
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            active ? 'text-[#DCEEEF]' : 'text-[#46646C]'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </aside>
        )}

        {/* Active FIPI Task Card + Built-in Python Scratchpad */}
        <section
          className={`${variantTasks ? 'lg:col-span-12' : 'lg:col-span-8'} space-y-5`}
        >
          {/* Official-Style FIPI Task Statement Card */}
          <article
            key={activeTask.id}
            className="spring-enter bg-[#1B2529]/95 border border-[#789FA7]/35 rounded-3xl p-5 sm:p-7 space-y-5 shadow-xl shadow-black/25"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#789FA7]/20">
              <div className="text-xs font-semibold text-[#BDD9DC] tabular-nums">
                Задание ЕГЭ №{activeTask.egeNumber} · {activeTask.fipiCode} ·{' '}
                {activeTask.difficulty} · ~{activeTask.estimatedMin} мин
              </div>
              {!variantTasks && isSolved && (
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Решено</span>
                </div>
              )}
            </div>

            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">
                {activeTask.title}
              </h2>
              <p className="text-xs text-[#9AC0C6] mt-0.5">{activeTask.topic}</p>
            </div>

            {/* Problem Statement Paragraphs */}
            <div className="space-y-3 text-sm sm:text-[15px] text-[#DCEEEF] leading-relaxed">
              {activeTask.statement.map((paragraph, idx) => (
                <p key={idx} className="whitespace-pre-line">
                  {paragraph}
                </p>
              ))}
            </div>

            {/* Authentic FIPI Visual (Graph / Truth Table / Algorithm / Dataset) */}
            {activeTask.visual && <FipiVisualBlock visual={activeTask.visual} />}

            {/* Answer Submission Form (КИМ бланк ответа) */}
            <div className="pt-4 border-t border-[#789FA7]/20 space-y-3">
              <p className="text-xs font-semibold text-[#BDD9DC]">
                {activeTask.answerPrompt}
              </p>

              <form
                onSubmit={
                  variantTasks
                    ? (e) => {
                        e.preventDefault();
                        if (variantIdx < variantTasks.length - 1) {
                          setVariantIdx((i) => i + 1);
                        }
                      }
                    : handleCheckSingleAnswer
                }
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
              >
                <input
                  type="text"
                  value={answerInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setAnswerInput(val);
                    if (variantTasks) {
                      setVariantAnswers((prev) => ({
                        ...prev,
                        [activeTask.id]: val,
                      }));
                    }
                  }}
                  placeholder={activeTask.answerPlaceholder}
                  autoComplete="off"
                  aria-label="Поле ответа ФИПИ"
                  className="flex-1 min-h-[46px] bg-[#0F1619] border border-[#789FA7]/45 focus:border-[#DCEEEF] rounded-xl px-4 py-2.5 font-mono text-sm text-white placeholder:text-[#5B8088] focus:outline-none focus:ring-2 focus:ring-[#9AC0C6]/40"
                />

                {variantTasks ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={variantIdx === 0}
                      onClick={() => setVariantIdx((i) => Math.max(0, i - 1))}
                      className="min-h-[46px] px-3.5 py-2 text-xs font-semibold text-[#DCEEEF] bg-[#223035] hover:bg-[#30454C] disabled:opacity-40 border border-[#789FA7]/30 rounded-xl cursor-pointer inline-flex items-center gap-1"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    {variantIdx < variantTasks.length - 1 ? (
                      <button
                        type="submit"
                        className="min-h-[46px] px-5 py-2 text-xs font-bold text-[#131A1D] bg-[#DCEEEF] hover:bg-white rounded-xl cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <span>Сохранить и далее</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSubmitMiniVariant}
                        className="min-h-[46px] px-5 py-2 text-xs font-bold text-[#131A1D] bg-[#DCEEEF] hover:bg-white rounded-xl cursor-pointer whitespace-nowrap"
                      >
                        Завершить вариант
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="submit"
                    className="min-h-[46px] px-6 py-2.5 text-xs sm:text-sm font-bold text-[#131A1D] bg-[#DCEEEF] hover:bg-white rounded-xl transition-colors whitespace-nowrap cursor-pointer shrink-0"
                  >
                    Проверить ответ
                  </button>
                )}
              </form>

              {feedback && !variantTasks && (
                <div
                  key={`${feedback.ok}-${feedback.text}`}
                  className={`rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium flex items-center gap-2.5 ${
                    feedback.ok
                      ? 'spring-pop bg-emerald-950/65 border-emerald-400/45 text-emerald-100'
                      : 'spring-nudge bg-rose-950/65 border-rose-400/45 text-rose-100'
                  }`}
                >
                  {feedback.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-300 shrink-0" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}

              {/* Progressive Disclosure Helpers (hidden during active exam mini-variant) */}
              {!variantTasks && (
                <div className="flex flex-wrap items-center gap-5 pt-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setShowHint((v) => !v)}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#DCEEEF] hover:text-white cursor-pointer"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>{showHint ? 'Скрыть подсказку' : 'Подсказка'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowExplanation((v) => !v)}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#9AC0C6] hover:text-white cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>
                      {showExplanation ? 'Скрыть разбор' : 'Пошаговый разбор и ответ'}
                    </span>
                  </button>
                  {activeTask.solutionCode && (
                    <button
                      type="button"
                      onClick={() => setShowSolutionCode((v) => !v)}
                      className="inline-flex items-center gap-1.5 font-semibold text-[#9AC0C6] hover:text-white cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>
                        {showSolutionCode ? 'Скрыть код Python' : 'Код решения Python'}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {showHint && !variantTasks && (
                <div className="spring-pop bg-[#24343A] border border-[#9AC0C6]/35 rounded-xl px-4 py-3 text-xs text-[#EEF7F7] leading-relaxed">
                  <span className="font-semibold text-[#BDD9DC]">Подсказка: </span>
                  {activeTask.hint}
                </div>
              )}

              {showExplanation && !variantTasks && (
                <div className="spring-pop bg-[#141E22] border border-[#789FA7]/30 rounded-2xl p-4 space-y-2 text-xs text-[#DCEEEF] leading-relaxed">
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#789FA7]/15">
                    <span className="font-bold text-white">Пошаговый разбор</span>
                    <span className="font-mono font-bold text-emerald-300">
                      Ответ: {activeTask.acceptedAnswers[0]}
                    </span>
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5">
                    {activeTask.explanation.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
              )}

              {showSolutionCode && activeTask.solutionCode && !variantTasks && (
                <div className="spring-pop bg-[#0F1619] border border-[#5B8088]/40 rounded-2xl p-4 space-y-2.5 overflow-x-auto">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#9AC0C6]">
                      Эталонное решение Python
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        updateCode(activeTask.solutionCode || '');
                        setScratchOpen(true);
                      }}
                      className="text-xs font-semibold text-[#DCEEEF] hover:text-white cursor-pointer"
                    >
                      Вставить в черновик
                    </button>
                  </div>
                  <pre className="text-xs font-mono text-[#EEF7F7] leading-relaxed">
                    <code>{activeTask.solutionCode}</code>
                  </pre>
                </div>
              )}
            </div>
          </article>

          {/* Integrated Live Python Scratchpad */}
          <div className="bg-[#0F1619] border border-[#5B8088]/45 rounded-3xl overflow-hidden shadow-xl shadow-black/30">
            <div className="px-4 sm:px-5 py-3 bg-[#151F23] border-b border-[#5B8088]/25 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setScratchOpen((v) => !v)}
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#EEF7F7] cursor-pointer"
              >
                <Code2 className="w-4 h-4 text-[#9AC0C6]" />
                <span>Черновик Python для расчёта</span>
                <span className="text-xs font-normal text-[#789FA7]">
                  ({scratchOpen ? 'свернуть' : 'развернуть'})
                </span>
              </button>

              {scratchOpen && (
                <button
                  type="button"
                  onClick={() => {
                    updateCode(activeTask.starterCode);
                    setStdout(null);
                    setRunError(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-[#9AC0C6] hover:text-white transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Сбросить шаблон</span>
                </button>
              )}
            </div>

            {scratchOpen && (
              <div className="grid grid-cols-1 md:grid-cols-12">
                {/* Code Editor */}
                <div className="md:col-span-7 flex flex-col border-b md:border-b-0 md:border-r border-[#5B8088]/25">
                  <div className="flex min-h-[200px] max-h-[340px] overflow-auto">
                    <div
                      aria-hidden="true"
                      className="py-3 px-3 text-right select-none font-mono text-xs text-[#46646C] leading-6 bg-[#0B1114] border-r border-[#5B8088]/20 tabular-nums"
                    >
                      {Array.from({ length: lineCount }, (_, i) => {
                        const lineNum = i + 1;
                        const isErrLine = scratchDiag?.line === lineNum;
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
                      onKeyDown={handleScratchKeyDown}
                      spellCheck={false}
                      autoCapitalize="off"
                      autoCorrect="off"
                      aria-label="Черновик Python"
                      className="code-input flex-1 w-full bg-transparent text-[#EEF7F7] p-3 text-xs sm:text-sm leading-6 resize-none focus:outline-none whitespace-pre overflow-x-auto"
                    />
                  </div>

                  {/* Quick Insert Keys */}
                  <div className="flex items-center gap-1.5 px-3 py-2 bg-[#131C20] border-t border-[#5B8088]/20 overflow-x-auto">
                    {SCRATCH_KEYS.map((k) => (
                      <button
                        key={k.label}
                        type="button"
                        onClick={() => insertSnippet(k.insert)}
                        className="min-h-[32px] px-2.5 py-1 bg-[#1E2C31] hover:bg-[#2B3E45] border border-[#789FA7]/25 text-[#DCEEEF] font-mono text-xs rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {k.label}
                      </button>
                    ))}
                  </div>

                  <div className="px-4 py-2.5 bg-[#151F23] border-t border-[#5B8088]/25 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-[#789FA7]">
                      itertools · functools · fnmatch · math
                    </span>
                    <button
                      type="button"
                      onClick={handleRunScratch}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-[#131A1D] bg-[#DCEEEF] hover:bg-white rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Terminal className="w-3.5 h-3.5" />
                      <span>Запустить код</span>
                    </button>
                  </div>
                </div>

                {/* Live Console Output */}
                <div className="md:col-span-5 bg-[#131D21] p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#9AC0C6]">Консоль вывода</span>
                      {runMs !== null && (
                        <span className="font-mono text-[#789FA7] tabular-nums">
                          {runMs} мс
                        </span>
                      )}
                    </div>
                    <div className="bg-[#0B1114] border border-[#5B8088]/30 rounded-xl p-3 font-mono text-xs min-h-[120px] max-h-[240px] overflow-auto">
                      {runError ? (
                        <div className="text-rose-300 whitespace-pre-wrap">{runError}</div>
                      ) : stdout !== null ? (
                        <div className="text-[#EEF7F7] whitespace-pre-wrap">
                          {stdout || '(пустой вывод)'}
                        </div>
                      ) : (
                        <div className="text-[#5B8088]">
                          Запустите программу, чтобы вычислить ответ и подставить его в бланк.
                        </div>
                      )}
                    </div>

                    {scratchDiag && (
                      <div className="spring-pop bg-[#22191C] border border-rose-400/40 rounded-xl p-3 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 font-bold text-rose-200">
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                            <span>Разбор ошибки</span>
                          </div>
                          {scratchDiag.line && (
                            <button
                              type="button"
                              onClick={() => focusScratchLine(scratchDiag.line!)}
                              className="text-[11px] font-mono font-semibold text-rose-200 hover:text-white underline underline-offset-2 cursor-pointer tabular-nums shrink-0"
                            >
                              Строка {scratchDiag.line} →
                            </button>
                          )}
                        </div>
                        <div className="font-bold text-white leading-snug">{scratchDiag.title}</div>
                        <p className="text-[#EEF7F7]/90 leading-relaxed">
                          <span className="font-semibold text-rose-200">Почему: </span>
                          {scratchDiag.why}
                        </p>
                        <div className="text-[#DCEEEF] leading-relaxed bg-[#182226] border border-[#789FA7]/25 rounded-lg px-2.5 py-1.5">
                          <span className="font-semibold text-[#BDD9DC]">Как исправить: </span>
                          {scratchDiag.howToFix}
                        </div>
                      </div>
                    )}
                  </div>

                  {stdout && !runError && stdout.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={handleCopyOutputToAnswer}
                      className="min-h-[38px] w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#EEF7F7] bg-[#223339] hover:bg-[#2F464E] border border-[#8BB0B6]/35 rounded-xl transition-colors cursor-pointer"
                    >
                      <CornerDownLeft className="w-3.5 h-3.5 text-[#BDD9DC]" />
                      <span>Подставить вывод в ответ</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
