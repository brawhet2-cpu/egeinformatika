import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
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
import {
  AnimatedNumber,
  EASE_OUT,
  SPRING_SNAPPY,
  SpotlightCard,
} from './MotionPrimitives';
import { PythonCodeView } from './PythonCodeView';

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
            ? `Верно. Задание ФИПИ засчитано (+${earnedXp} XP).`
            : 'Верно. Ответ совпадает с эталоном ФИПИ.',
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
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
        className="space-y-6"
      >
        <SpotlightCard
          as="section"
          className="crt-stage rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6"
        >
          <div className="flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
            <Mascot mood={correctCount >= 4 ? 'celebrate' : 'encourage'} size="md" tone="dark" />
            <div>
              <h2 className="font-display-hero text-2xl sm:text-3xl text-[#EDF2F5]">
                Решено {correctCount} из {graded.length} заданий
              </h2>
              <div className="text-xs font-mono text-[#67D5CF] mt-1">
                Мини-вариант ФИПИ завершён
              </div>
              <p className="text-sm text-[#97A3B0] mt-2">
                {correctCount >= 4
                  ? 'Уверенный экзаменационный темп. Все верные задания сохранены в вашем прогрессе.'
                  : 'Разберите задания, где возникли расхождения, и соберите новый вариант.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 shrink-0 tabular-nums w-full md:w-auto">
            <div className="bg-[#0F151B] border border-white/[0.08] rounded-xl px-4 py-3 text-center">
              <div className="font-mono text-xl font-medium text-[#EDF2F5]">
                <AnimatedNumber value={pct} suffix="%" />
              </div>
              <div className="text-[11px] text-[#97A3B0] mt-0.5">Точность</div>
            </div>
            <div className="bg-[#0F151B] border border-white/[0.08] rounded-xl px-4 py-3 text-center">
              <div className="font-mono text-xl font-medium text-[#67D5CF]">
                {formatTimer(variantElapsedSec)}
              </div>
              <div className="text-[11px] text-[#97A3B0] mt-0.5">Время</div>
            </div>
          </div>
        </SpotlightCard>

        <div className="space-y-3">
          {graded.map(({ task, raw, ok }) => (
            <div
              key={task.id}
              className={`rounded-xl border p-5 space-y-2.5 ${
                ok
                  ? 'bg-[#12241D] border-[#4CC38A]/35'
                  : 'bg-[#261418] border-[#F06469]/35'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-mono text-[#97A3B0] tabular-nums">
                  ЕГЭ №{task.egeNumber} · {task.fipiCode} · {task.title}
                </div>
                <div
                  className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                    ok ? 'text-[#4CC38A]' : 'text-[#F06469]'
                  }`}
                >
                  {ok ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                      <span>Верно</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4" strokeWidth={1.5} />
                      <span>Неверно</span>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-[#090C10] border border-white/[0.08] rounded-lg px-3.5 py-2">
                  <span className="text-[#7A8694]">Ваш ответ: </span>
                  <span className="font-mono text-[#EDF2F5]">
                    {raw || 'не указан'}
                  </span>
                </div>
                <div className="bg-[#090C10] border border-white/[0.08] rounded-lg px-3.5 py-2">
                  <span className="text-[#7A8694]">Ответ ФИПИ: </span>
                  <span className="font-mono text-[#4CC38A]">
                    {task.acceptedAnswers[0]}
                  </span>
                </div>
              </div>

              <div className="text-xs text-[#D8E1E8] leading-relaxed">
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
            className="min-h-[42px] px-5 py-2.5 text-xs sm:text-sm font-medium text-[#EDF2F5] bg-[#1B232C] hover:bg-[#232D39] border border-white/[0.08] rounded-lg transition-colors cursor-pointer"
          >
            Вернуться в банк ФИПИ
          </button>
          <button
            type="button"
            onClick={handleStartMiniVariant}
            className="btn-tactile min-h-[42px] inline-flex items-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-medium text-[#0E1217] bg-[#EDF2F5] hover:bg-white rounded-lg transition-colors cursor-pointer"
          >
            <Shuffle className="w-4 h-4" strokeWidth={1.5} />
            <span>Собрать новый вариант</span>
          </button>
        </div>
      </motion.div>
    );
  }

  const isSolved = solvedSet.has(activeTask.id);
  const lineCount = Math.max(8, code.split('\n').length);

  return (
    <div className="space-y-6">
      {/* Mini-Variant Active Session Bar OR Bank Filter Toolbar */}
      {variantTasks ? (
        <div className="surface-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {variantTasks.map((t, idx) => {
              const active = idx === variantIdx;
              const hasAns = Boolean((variantAnswers[t.id] || '').trim());
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setVariantIdx(idx)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border tabular-nums flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#EDF2F5] text-[#0E1217] border-[#EDF2F5]'
                      : hasAns
                      ? 'bg-[#15282C] text-[#EDF2F5] border-[#67D5CF]/45'
                      : 'bg-[#10151B] text-[#97A3B0] border-white/[0.08] hover:text-[#EDF2F5]'
                  }`}
                >
                  <span>№{t.egeNumber}</span>
                  {hasAns && !active && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#4CC38A]" strokeWidth={1.5} />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#EDF2F5] tabular-nums">
              <Clock className="w-4 h-4 text-[#97A3B0]" strokeWidth={1.5} />
              <span>{formatTimer(variantElapsedSec)}</span>
            </div>
            <button
              type="button"
              onClick={() => setVariantTasks(null)}
              className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-[#97A3B0] hover:text-[#EDF2F5] bg-[#10151B] border border-white/[0.08] rounded-lg cursor-pointer"
            >
              Выйти
            </button>
            <button
              type="button"
              onClick={handleSubmitMiniVariant}
              className="btn-tactile min-h-[36px] px-4 py-1.5 text-xs font-medium text-[#0E1217] bg-[#EDF2F5] hover:bg-white rounded-lg cursor-pointer"
            >
              Проверить вариант
            </button>
          </div>
        </div>
      ) : (
        <div className="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-mono text-[#97A3B0] tabular-nums">
              Открытый банк ФИПИ · Решено{' '}
              <span className="text-[#EDF2F5]">{solvedSet.size}</span> из {FIPI_TASKS.length}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePickRandomUnsolved}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#EDF2F5] bg-[#1B232C] hover:bg-[#232D39] border border-white/[0.08] rounded-lg transition-colors cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#97A3B0]" strokeWidth={1.5} />
                <span>Случайная</span>
              </button>
              <button
                type="button"
                onClick={handleStartMiniVariant}
                className="btn-tactile min-h-[36px] inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-[#0E1217] bg-[#EDF2F5] hover:bg-white rounded-lg transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" strokeWidth={1.5} />
                <span>Тренировка: 5 заданий</span>
              </button>
            </div>
          </div>

          {/* Number Filter Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedNumber('all')}
              className={`min-h-[32px] px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                selectedNumber === 'all'
                  ? 'bg-[#EDF2F5] text-[#0E1217] border-[#EDF2F5]'
                  : 'bg-[#10151B] text-[#97A3B0] hover:text-[#EDF2F5] border-white/[0.08]'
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
                  className={`min-h-[32px] px-3 py-1 text-xs font-mono font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums inline-flex items-center gap-1 border ${
                    active
                      ? 'bg-[#EDF2F5] text-[#0E1217] border-[#EDF2F5]'
                      : 'bg-[#10151B] text-[#D8E1E8] hover:text-[#EDF2F5] border-white/[0.08]'
                  }`}
                >
                  <span>№{num}</span>
                  {allNumSolved && !active && (
                    <CheckCircle2 className="w-3 h-3 text-[#4CC38A]" strokeWidth={1.5} />
                  )}
                </button>
              );
            })}
          </div>

          {/* Secondary Sliding Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-white/[0.08]">
            <div className="flex items-center gap-0.5 bg-[#10151B] p-1 rounded-lg border border-white/[0.08]">
              {(['all', 'Базовый', 'Повышенный', 'Высокий'] as const).map((d) => {
                const active = difficultyFilter === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficultyFilter(d)}
                    className={`relative min-h-[28px] px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      active ? 'text-[#EDF2F5]' : 'text-[#7A8694] hover:text-[#EDF2F5]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="fipi-diff-filter"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-md bg-[#1D2630] border border-white/[0.10]"
                      />
                    )}
                    <span className="relative z-10">
                      {d === 'all' ? 'Любая сложность' : d}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-0.5 bg-[#10151B] p-1 rounded-lg border border-white/[0.08]">
              {(
                [
                  { id: 'all', label: 'Все' },
                  { id: 'unsolved', label: 'Новые' },
                  { id: 'solved', label: 'Решённые' },
                ] as const
              ).map((s) => {
                const active = statusFilter === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStatusFilter(s.id)}
                    className={`relative min-h-[28px] px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      active ? 'text-[#EDF2F5]' : 'text-[#7A8694] hover:text-[#EDF2F5]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="fipi-status-filter"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-md bg-[#1D2630] border border-white/[0.10]"
                      />
                    )}
                    <span className="relative z-10">{s.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Main Solving Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Catalog Sidebar */}
        {!variantTasks && (
          <aside className="lg:col-span-4 surface-card rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs font-mono text-[#7A8694] px-2 pb-3 border-b border-white/[0.08] tabular-nums">
              <span>Задания ФИПИ</span>
              <span>{filteredTasks.length}</span>
            </div>

            {filteredTasks.length === 0 ? (
              <div className="py-10 px-4 text-center space-y-2">
                <p className="text-sm text-[#97A3B0]">
                  По выбранным фильтрам заданий нет
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedNumber('all');
                    setDifficultyFilter('all');
                    setStatusFilter('all');
                  }}
                  className="text-xs font-medium text-[#67D5CF] hover:text-[#EDF2F5] underline cursor-pointer"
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
                      className={`w-full text-left px-3.5 py-3 rounded-xl transition-colors flex items-start justify-between gap-3 cursor-pointer border ${
                        active
                          ? 'bg-[#15282C] border-[#67D5CF]/60 text-[#EDF2F5]'
                          : 'border-transparent hover:bg-[#1B232C] text-[#D8E1E8]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium leading-snug">
                          №{t.egeNumber}. {t.title}
                        </div>
                        <div className="text-xs font-mono text-[#7A8694] mt-0.5 tabular-nums">
                          {t.difficulty} · ~{t.estimatedMin} мин · +{t.xpReward} XP
                        </div>
                      </div>
                      {solved ? (
                        <CheckCircle2
                          className="w-4 h-4 shrink-0 mt-0.5 text-[#4CC38A]"
                          strokeWidth={1.5}
                        />
                      ) : (
                        <BookOpen
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            active ? 'text-[#67D5CF]' : 'text-[#525C68]'
                          }`}
                          strokeWidth={1.5}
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
          <AnimatePresence mode="wait">
            <motion.article
              key={activeTask.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: EASE_OUT }}
              className="surface-card rounded-2xl p-5 sm:p-7 space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
                <div className="space-y-1">
                  <h2 className="text-lg sm:text-xl font-medium text-[#EDF2F5] leading-snug">
                    {activeTask.title}
                  </h2>
                  <div className="text-xs font-mono text-[#F0BC68] tabular-nums">
                    Задание ЕГЭ №{activeTask.egeNumber} · {activeTask.fipiCode} ·{' '}
                    {activeTask.difficulty} · ~{activeTask.estimatedMin} мин
                  </div>
                  <p className="text-xs text-[#97A3B0]">{activeTask.topic}</p>
                </div>
                {!variantTasks && isSolved && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4CC38A] shrink-0">
                    <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                    <span>Решено</span>
                  </div>
                )}
              </div>

              {/* Problem Statement Paragraphs */}
              <div className="space-y-3 text-sm sm:text-[15px] text-[#D8E1E8] leading-relaxed">
                {activeTask.statement.map((paragraph, idx) => (
                  <p key={idx} className="whitespace-pre-line">
                    {paragraph}
                  </p>
                ))}
              </div>

              {/* Authentic FIPI Visual */}
              {activeTask.visual && <FipiVisualBlock visual={activeTask.visual} />}

              {/* Answer Submission Form */}
              <div className="pt-4 border-t border-white/[0.08] space-y-3">
                <p className="text-xs font-medium text-[#97A3B0]">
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
                    className="flex-1 min-h-[44px] bg-[#090C10] border border-white/[0.12] focus:border-[#67D5CF] rounded-lg px-4 py-2.5 font-mono text-sm text-[#EDF2F5] placeholder:text-[#525C68] focus:outline-none"
                  />

                  {variantTasks ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={variantIdx === 0}
                        onClick={() => setVariantIdx((i) => Math.max(0, i - 1))}
                        className="min-h-[44px] px-3.5 py-2 text-xs font-medium text-[#EDF2F5] bg-[#1B232C] hover:bg-[#232D39] disabled:opacity-40 border border-white/[0.08] rounded-lg cursor-pointer inline-flex items-center gap-1"
                      >
                        <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                      {variantIdx < variantTasks.length - 1 ? (
                        <button
                          type="submit"
                          className="btn-tactile min-h-[44px] px-5 py-2 text-xs font-medium text-[#0E1217] bg-[#EDF2F5] hover:bg-white rounded-lg cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <span>Сохранить и далее</span>
                          <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleSubmitMiniVariant}
                          className="btn-tactile min-h-[44px] px-5 py-2 text-xs font-medium text-[#0E1217] bg-[#EDF2F5] hover:bg-white rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          Завершить вариант
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="submit"
                      className="btn-tactile min-h-[44px] px-6 py-2.5 text-xs sm:text-sm font-medium text-[#0E1217] bg-[#EDF2F5] hover:bg-white rounded-lg transition-colors whitespace-nowrap cursor-pointer shrink-0"
                    >
                      Проверить ответ
                    </button>
                  )}
                </form>

                <AnimatePresence>
                  {feedback && !variantTasks && (
                    <motion.div
                      key={`${feedback.ok}-${feedback.text}`}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.22, ease: EASE_OUT }}
                      className={`rounded-xl border px-4 py-3 text-xs sm:text-sm flex items-center gap-2.5 ${
                        feedback.ok
                          ? 'bg-[#12241D] border-[#4CC38A]/35 text-[#D8F3E5]'
                          : 'bg-[#261418] border-[#F06469]/35 text-[#FADAD9]'
                      }`}
                    >
                      {feedback.ok ? (
                        <CheckCircle2 className="w-4 h-4 text-[#4CC38A] shrink-0" strokeWidth={1.5} />
                      ) : (
                        <XCircle className="w-4 h-4 text-[#F06469] shrink-0" strokeWidth={1.5} />
                      )}
                      <span>{feedback.text}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Progressive Disclosure Helpers */}
                {!variantTasks && (
                  <div className="flex flex-wrap items-center gap-5 pt-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setShowHint((v) => !v)}
                      className="inline-flex items-center gap-1.5 font-medium text-[#EDF2F5] hover:text-white cursor-pointer"
                    >
                      <Lightbulb className="w-3.5 h-3.5 text-[#67D5CF]" strokeWidth={1.5} />
                      <span>{showHint ? 'Скрыть подсказку' : 'Подсказка'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowExplanation((v) => !v)}
                      className="inline-flex items-center gap-1.5 font-medium text-[#97A3B0] hover:text-[#EDF2F5] cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>
                        {showExplanation ? 'Скрыть разбор' : 'Пошаговый разбор и ответ'}
                      </span>
                    </button>
                    {activeTask.solutionCode && (
                      <button
                        type="button"
                        onClick={() => setShowSolutionCode((v) => !v)}
                        className="inline-flex items-center gap-1.5 font-medium text-[#97A3B0] hover:text-[#EDF2F5] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>
                          {showSolutionCode ? 'Скрыть код Python' : 'Код решения Python'}
                        </span>
                      </button>
                    )}
                  </div>
                )}

                <AnimatePresence>
                  {showHint && !variantTasks && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22, ease: EASE_OUT }}
                      className="overflow-hidden"
                    >
                      <div className="bg-[#10151B] border border-white/[0.08] rounded-xl px-4 py-3 text-xs text-[#D8E1E8] leading-relaxed">
                        <span className="font-medium text-[#67D5CF]">Подсказка: </span>
                        {activeTask.hint}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {showExplanation && !variantTasks && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22, ease: EASE_OUT }}
                      className="overflow-hidden"
                    >
                      <div className="bg-[#10151B] border border-white/[0.08] rounded-xl p-4 space-y-2 text-xs text-[#D8E1E8] leading-relaxed">
                        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/[0.08]">
                          <span className="font-medium text-[#EDF2F5]">Пошаговый разбор</span>
                          <span className="font-mono font-medium text-[#4CC38A]">
                            Ответ: {activeTask.acceptedAnswers[0]}
                          </span>
                        </div>
                        <ol className="list-decimal list-inside space-y-1.5">
                          {activeTask.explanation.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {showSolutionCode && activeTask.solutionCode && !variantTasks && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22, ease: EASE_OUT }}
                      className="overflow-hidden"
                    >
                      <div className="bg-[#090C10] border border-white/[0.08] rounded-xl overflow-hidden">
                        <div className="px-4 py-2 bg-[#10151B] border-b border-white/[0.08] flex items-center justify-between gap-2">
                          <span className="text-xs font-mono text-[#97A3B0]">
                            solution.py · эталонное решение
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              updateCode(activeTask.solutionCode || '');
                              setScratchOpen(true);
                            }}
                            className="text-xs font-medium text-[#67D5CF] hover:text-[#EDF2F5] cursor-pointer"
                          >
                            Вставить в черновик
                          </button>
                        </div>
                        <PythonCodeView
                          code={activeTask.solutionCode}
                          showLineNumbers
                          className="text-xs"
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.article>
          </AnimatePresence>

          {/* Integrated Live Python Scratchpad */}
          <div className="bg-[#090C10] border border-white/[0.08] rounded-2xl overflow-hidden">
            <div className="px-4 sm:px-5 py-3 bg-[#141A21] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setScratchOpen((v) => !v)}
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#EDF2F5] cursor-pointer"
              >
                <Code2 className="w-4 h-4 text-[#67D5CF]" strokeWidth={1.5} />
                <span>Черновик Python для расчёта</span>
                <span className="text-xs font-normal text-[#7A8694]">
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
                  className="inline-flex items-center gap-1 text-xs text-[#97A3B0] hover:text-[#EDF2F5] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Сбросить шаблон</span>
                </button>
              )}
            </div>

            <AnimatePresence initial={false}>
              {scratchOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.24, ease: EASE_OUT }}
                  className="overflow-hidden"
                >
                  <div className="grid grid-cols-1 md:grid-cols-12">
                    {/* Code Editor */}
                    <div className="md:col-span-7 flex flex-col border-b md:border-b-0 md:border-r border-white/[0.08]">
                      <div className="flex min-h-[200px] max-h-[340px] overflow-auto">
                        <div
                          aria-hidden="true"
                          className="py-3 px-3 text-right select-none font-mono text-xs text-[#525C68] leading-6 bg-[#070A0D] border-r border-white/[0.06] tabular-nums"
                        >
                          {Array.from({ length: lineCount }, (_, i) => {
                            const lineNum = i + 1;
                            const isErrLine = scratchDiag?.line === lineNum;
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
                          onKeyDown={handleScratchKeyDown}
                          spellCheck={false}
                          autoCapitalize="off"
                          autoCorrect="off"
                          aria-label="Черновик Python"
                          className="code-input flex-1 w-full bg-transparent text-[#EDF2F5] p-3 text-xs sm:text-sm leading-6 resize-none focus:outline-none whitespace-pre overflow-x-auto"
                        />
                      </div>

                      {/* Quick Insert Keys */}
                      <div className="flex items-center gap-1.5 px-3 py-2 bg-[#10151B] border-t border-white/[0.08] overflow-x-auto">
                        {SCRATCH_KEYS.map((k) => (
                          <button
                            key={k.label}
                            type="button"
                            onClick={() => insertSnippet(k.insert)}
                            className="kbd-cap cursor-pointer hover:text-[#EDF2F5] hover:border-white/[0.22] shrink-0"
                          >
                            {k.label}
                          </button>
                        ))}
                      </div>

                      <div className="px-4 py-2.5 bg-[#10151B] border-t border-white/[0.08] flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-[#7A8694]">
                          itertools · functools · fnmatch · math
                        </span>
                        <button
                          type="button"
                          onClick={handleRunScratch}
                          className="btn-tactile min-h-[36px] inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-[#0E1217] bg-[#EDF2F5] hover:bg-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Terminal className="w-3.5 h-3.5" strokeWidth={1.5} />
                          <span>Запустить код</span>
                        </button>
                      </div>
                    </div>

                    {/* Live Console Output */}
                    <div className="md:col-span-5 bg-[#10151B] p-4 flex flex-col justify-between gap-3">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[#97A3B0]">Консоль вывода</span>
                          {runMs !== null && (
                            <span className="font-mono text-[#7A8694] tabular-nums">
                              {runMs} мс
                            </span>
                          )}
                        </div>
                        <div className="bg-[#070A0D] border border-white/[0.08] rounded-xl p-3 font-mono text-xs min-h-[120px] max-h-[240px] overflow-auto">
                          {runError ? (
                            <div className="text-[#F06469] whitespace-pre-wrap">{runError}</div>
                          ) : stdout !== null ? (
                            <div className="text-[#EDF2F5] whitespace-pre-wrap">
                              {stdout || '(пустой вывод)'}
                            </div>
                          ) : (
                            <div className="text-[#525C68]">
                              Запустите программу, чтобы вычислить ответ и подставить его в бланк.
                            </div>
                          )}
                        </div>

                        <AnimatePresence>
                          {scratchDiag && (
                            <motion.div
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.22, ease: EASE_OUT }}
                              className="bg-[#261418] border border-[#F06469]/35 rounded-xl p-3 space-y-2 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 font-medium text-[#FADAD9]">
                                  <AlertTriangle
                                    className="w-3.5 h-3.5 text-[#F06469] shrink-0"
                                    strokeWidth={1.5}
                                  />
                                  <span>Разбор ошибки</span>
                                </div>
                                {scratchDiag.line && (
                                  <button
                                    type="button"
                                    onClick={() => focusScratchLine(scratchDiag.line!)}
                                    className="text-[11px] font-mono text-[#FADAD9] hover:text-white underline underline-offset-2 cursor-pointer tabular-nums shrink-0"
                                  >
                                    Строка {scratchDiag.line} →
                                  </button>
                                )}
                              </div>
                              <div className="font-medium text-[#EDF2F5] leading-snug">
                                {scratchDiag.title}
                              </div>
                              <p className="text-[#D8E1E8] leading-relaxed">
                                <span className="font-medium text-[#FADAD9]">Почему: </span>
                                {scratchDiag.why}
                              </p>
                              <div className="text-[#D8E1E8] leading-relaxed bg-[#10151B] border border-white/[0.08] rounded-lg px-2.5 py-1.5">
                                <span className="font-medium text-[#67D5CF]">Как исправить: </span>
                                {scratchDiag.howToFix}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      {stdout && !runError && stdout.trim().length > 0 && (
                        <button
                          type="button"
                          onClick={handleCopyOutputToAnswer}
                          className="min-h-[38px] w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#EDF2F5] bg-[#1B232C] hover:bg-[#232D39] border border-white/[0.08] rounded-lg transition-colors cursor-pointer"
                        >
                          <CornerDownLeft className="w-3.5 h-3.5 text-[#67D5CF]" strokeWidth={1.5} />
                          <span>Подставить вывод в ответ</span>
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>
      </div>
    </div>
  );
}
