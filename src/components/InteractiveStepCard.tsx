import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  Bug,
  CheckCircle2,
  Eye,
  GitCompare,
  Layers,
  Lightbulb,
  Link2,
  ListOrdered,
  Play,
  Puzzle,
  RotateCcw,
  Scale,
  Sparkles,
  Table2,
  Terminal,
  ThumbsUp,
  XCircle,
} from 'lucide-react';
import { LessonTipPack } from '../data/lessonTips';
import { runPython } from '../engine/pythonRunner';
import { InteractiveActivity } from '../types';
import { Mascot } from './Mascot';

interface InteractiveStepCardProps {
  activity: InteractiveActivity;
  lessonTitle: string;
  tipPack?: LessonTipPack;
  onComplete: (passedFirstTry: boolean) => void;
}

function deterministicShuffle<T>(arr: T[], seedStr: string): T[] {
  const copy = [...arr];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) % 100000;
  }
  for (let i = copy.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    const j = seed % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  if (copy.length > 1 && copy.every((item, idx) => item === arr[idx])) {
    [copy[0], copy[1]] = [copy[1], copy[0]];
  }
  return copy;
}

function normalizeAnswer(s: string): string {
  return s.trim().replace(/\r\n/g, '\n').replace(/\s+/g, ' ');
}

export function InteractiveStepCard({
  activity,
  lessonTitle,
  tipPack,
  onComplete,
}: InteractiveStepCardProps) {
  const [checked, setChecked] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showLifehack, setShowLifehack] = useState(false);
  const [confidence, setConfidence] = useState<'easy' | 'noted' | 'hard' | null>(null);

  // 1. Predict
  const [predictInput, setPredictInput] = useState('');
  const [actualRunOutput, setActualRunOutput] = useState<string | null>(null);
  const [fixedRunOutput, setFixedRunOutput] = useState<{ out: string; err: string | null } | null>(
    null
  );

  // 2. Bugfix
  const [selectedBugLine, setSelectedBugLine] = useState<number | null>(null);
  const [selectedFixIdx, setSelectedFixIdx] = useState<number | null>(null);

  // 3. Order
  const scrambledOrder = useMemo(
    () =>
      activity.kind === 'order'
        ? deterministicShuffle(
            activity.correctLines.map((line, idx) => ({ id: `${idx}`, line })),
            activity.id
          )
        : [],
    [activity]
  );
  const [pickedIds, setPickedIds] = useState<string[]>([]);

  // 4. Match
  const shuffledRights = useMemo(
    () =>
      activity.kind === 'match'
        ? deterministicShuffle(
            activity.pairs.map((p) => p.right),
            activity.id
          )
        : [],
    [activity]
  );
  const [activeLeftIdx, setActiveLeftIdx] = useState<number | null>(0);
  const [matchedMap, setMatchedMap] = useState<Record<number, string>>({});
  const [wrongFlash, setWrongFlash] = useState<string | null>(null);
  const [matchMistakes, setMatchMistakes] = useState(0);

  // 5. Fill Blanks
  const blankChips = useMemo(
    () =>
      activity.kind === 'fill_blanks'
        ? deterministicShuffle(
            [...activity.answers, ...activity.distractors].map((token, idx) => ({
              id: `chip-${idx}`,
              token,
            })),
            activity.id
          )
        : [],
    [activity]
  );
  const [slotChipIds, setSlotChipIds] = useState<Record<number, string>>({});
  const [activeSlot, setActiveSlot] = useState<number>(0);

  // 6. Trace Table
  const [traceInputs, setTraceInputs] = useState<Record<string, string>>({});
  const editableTraceKeys = useMemo(() => {
    if (activity.kind !== 'trace') return [];
    const keys: string[] = [];
    activity.rows.forEach((row, rIdx) => {
      row.cells.forEach((cell, cIdx) => {
        if (cell.editable) keys.push(`${rIdx}-${cIdx}`);
      });
    });
    return keys;
  }, [activity]);

  // 7. True / False Blitz
  const [tfAnswers, setTfAnswers] = useState<Record<number, boolean>>({});

  // 8. Classify into Buckets
  const shuffledClassifyItems = useMemo(
    () =>
      activity.kind === 'classify'
        ? deterministicShuffle(activity.items, activity.id)
        : [],
    [activity]
  );
  const [classifyMap, setClassifyMap] = useState<Record<string, string>>({});

  // 9. Spot Diff (A vs B Code Review)
  const [pickedSide, setPickedSide] = useState<'A' | 'B' | null>(null);
  const [diffRunOut, setDiffRunOut] = useState<{
    a: { out: string; err: string | null };
    b: { out: string; err: string | null };
  } | null>(null);

  const badgeMeta =
    activity.kind === 'predict'
      ? { icon: Terminal, label: 'Предскажи вывод' }
      : activity.kind === 'bugfix'
      ? { icon: Bug, label: 'Найди ошибку' }
      : activity.kind === 'order'
      ? { icon: ListOrdered, label: 'Собери код' }
      : activity.kind === 'match'
      ? { icon: Link2, label: 'Соедини пары' }
      : activity.kind === 'fill_blanks'
      ? { icon: Puzzle, label: 'Заполни пропуски' }
      : activity.kind === 'trace'
      ? { icon: Table2, label: 'Трассировка шагов' }
      : activity.kind === 'true_false'
      ? { icon: Scale, label: 'Блиц: Правда или ложь' }
      : activity.kind === 'classify'
      ? { icon: Layers, label: 'Разложи по группам' }
      : { icon: GitCompare, label: 'Битва решений: A или B' };

  const Icon = badgeMeta.icon;

  const contextualHint =
    activity.kind === 'predict' ||
    activity.kind === 'fill_blanks' ||
    activity.kind === 'trace' ||
    activity.kind === 'spot_diff'
      ? activity.hint
      : activity.kind === 'bugfix'
      ? `Присмотрись к строке ${activity.bugLineIndex + 1} — именно там нарушается логика или синтаксис.`
      : activity.kind === 'order'
      ? `Первой строкой должна идти: ${activity.correctLines[0]}`
      : activity.kind === 'true_false'
      ? 'Проверяй каждое утверждение на маленьком примере в уме — ловушка часто прячется в одном слове или границе.'
      : activity.kind === 'classify'
      ? 'Определи, к какой группе относится каждый элемент — сначала разложи самые очевидные.'
      : 'Начни с самых очевидных выражений — методом исключения оставшиеся пары сразу станут понятны.';

  // === CHECK HANDLERS ===
  const handleCheckPredict = () => {
    if (activity.kind !== 'predict') return;
    const runRes = runPython(activity.code);
    setActualRunOutput(runRes.stdout.trim());
    const ok = normalizeAnswer(predictInput) === normalizeAnswer(activity.expectedOutput);
    setIsCorrect(ok);
    setChecked(true);
  };

  const handleCheckBugfix = () => {
    if (activity.kind !== 'bugfix' || selectedBugLine === null || selectedFixIdx === null) return;
    const ok =
      selectedBugLine === activity.bugLineIndex &&
      selectedFixIdx === activity.correctFixIndex;
    setIsCorrect(ok);
    setChecked(true);
  };

  const handleCheckOrder = () => {
    if (activity.kind !== 'order') return;
    const assembled = pickedIds
      .map((id) => scrambledOrder.find((x) => x.id === id)?.line || '')
      .join('\n');
    const expected = activity.correctLines.join('\n');
    setIsCorrect(assembled === expected);
    setChecked(true);
  };

  const handleCheckFillBlanks = () => {
    if (activity.kind !== 'fill_blanks') return;
    const allRight = activity.answers.every((ans, idx) => {
      const chipId = slotChipIds[idx];
      const chip = blankChips.find((c) => c.id === chipId);
      return chip?.token === ans;
    });
    setIsCorrect(allRight);
    setChecked(true);
  };

  const handleCheckTrace = () => {
    if (activity.kind !== 'trace') return;
    let allRight = true;
    activity.rows.forEach((row, rIdx) => {
      row.cells.forEach((cell, cIdx) => {
        if (cell.editable) {
          const val = traceInputs[`${rIdx}-${cIdx}`] || '';
          if (normalizeAnswer(val) !== normalizeAnswer(cell.value)) {
            allRight = false;
          }
        }
      });
    });
    setIsCorrect(allRight);
    setChecked(true);
  };

  const handleCheckTrueFalse = () => {
    if (activity.kind !== 'true_false') return;
    const allRight = activity.statements.every((st, idx) => tfAnswers[idx] === st.isTrue);
    setIsCorrect(allRight);
    setChecked(true);
  };

  const handleCheckClassify = () => {
    if (activity.kind !== 'classify') return;
    const allRight = activity.items.every((item) => classifyMap[item.id] === item.bucketId);
    setIsCorrect(allRight);
    setChecked(true);
  };

  const handleCheckSpotDiff = () => {
    if (activity.kind !== 'spot_diff' || !pickedSide) return;
    setIsCorrect(pickedSide === activity.correctSide);
    setChecked(true);
  };

  const handleRunCorrectCode = () => {
    let codeToRun = '';
    let stdin = '7\n10\n';
    if (activity.kind === 'bugfix') {
      const fixedLines = activity.lines.map((line, idx) => {
        if (idx !== activity.bugLineIndex) return line;
        const indent = line.match(/^(\s*)/)?.[1] || '';
        const replacement = activity.fixOptions[activity.correctFixIndex];
        return replacement.startsWith(' ') ? replacement : `${indent}${replacement}`;
      });
      codeToRun = fixedLines.join('\n');
    } else if (activity.kind === 'order') {
      codeToRun = activity.correctLines.join('\n');
    } else if (activity.kind === 'fill_blanks') {
      codeToRun = activity.template.replace(/\{\{(\d+)\}\}/g, (_, n) => activity.answers[Number(n)] ?? '');
      if (activity.runStdin) stdin = activity.runStdin;
    }
    if (!codeToRun) return;
    const res = runPython(codeToRun, stdin);
    setFixedRunOutput({ out: res.stdout, err: res.error });
  };

  const handleRunSpotDiffComparison = () => {
    if (activity.kind !== 'spot_diff') return;
    const stdin = activity.runStdin ?? '7\n10\n';
    const resA = runPython(activity.optionA.code, stdin);
    const resB = runPython(activity.optionB.code, stdin);
    setDiffRunOut({
      a: { out: resA.stdout.trim(), err: resA.error },
      b: { out: resB.stdout.trim(), err: resB.error },
    });
  };

  const handleMatchRightClick = (rightVal: string) => {
    if (activity.kind !== 'match' || activeLeftIdx === null || checked) return;
    const pair = activity.pairs[activeLeftIdx];
    if (pair.right === rightVal) {
      const next = { ...matchedMap, [activeLeftIdx]: rightVal };
      setMatchedMap(next);
      setWrongFlash(null);
      const nextOpen = activity.pairs.findIndex((_, i) => !next[i]);
      if (nextOpen === -1) {
        setActiveLeftIdx(null);
        setIsCorrect(matchMistakes === 0);
        setChecked(true);
      } else {
        setActiveLeftIdx(nextOpen);
      }
    } else {
      setMatchMistakes((m) => m + 1);
      setWrongFlash(rightVal);
      window.setTimeout(() => setWrongFlash(null), 550);
    }
  };

  const handlePickBlankChip = (chipId: string) => {
    if (activity.kind !== 'fill_blanks' || checked) return;
    const totalSlots = activity.answers.length;
    // Choose active slot if empty, otherwise first empty slot
    let targetSlot = activeSlot;
    if (slotChipIds[targetSlot] !== undefined) {
      const firstEmpty = Array.from({ length: totalSlots }, (_, i) => i).find(
        (i) => slotChipIds[i] === undefined
      );
      if (firstEmpty === undefined) return;
      targetSlot = firstEmpty;
    }
    const next = { ...slotChipIds, [targetSlot]: chipId };
    setSlotChipIds(next);
    const nextEmpty = Array.from({ length: totalSlots }, (_, i) => i).find(
      (i) => next[i] === undefined
    );
    if (nextEmpty !== undefined) setActiveSlot(nextEmpty);
  };

  const handleClearBlankSlot = (slotIdx: number) => {
    if (checked) return;
    setSlotChipIds((prev) => {
      const copy = { ...prev };
      delete copy[slotIdx];
      return copy;
    });
    setActiveSlot(slotIdx);
  };

  const canCheck =
    activity.kind === 'predict'
      ? predictInput.trim().length > 0
      : activity.kind === 'bugfix'
      ? selectedBugLine !== null && selectedFixIdx !== null
      : activity.kind === 'order'
      ? pickedIds.length === scrambledOrder.length
      : activity.kind === 'fill_blanks'
      ? Object.keys(slotChipIds).length === activity.answers.length
      : activity.kind === 'trace'
      ? editableTraceKeys.every((k) => (traceInputs[k] || '').trim().length > 0)
      : activity.kind === 'true_false'
      ? Object.keys(tfAnswers).length === activity.statements.length
      : activity.kind === 'classify'
      ? Object.keys(classifyMap).length === activity.items.length
      : activity.kind === 'spot_diff'
      ? pickedSide !== null
      : false;

  const handleCheckCurrent = () => {
    if (activity.kind === 'predict') handleCheckPredict();
    else if (activity.kind === 'bugfix') handleCheckBugfix();
    else if (activity.kind === 'order') handleCheckOrder();
    else if (activity.kind === 'fill_blanks') handleCheckFillBlanks();
    else if (activity.kind === 'trace') handleCheckTrace();
    else if (activity.kind === 'true_false') handleCheckTrueFalse();
    else if (activity.kind === 'classify') handleCheckClassify();
    else if (activity.kind === 'spot_diff') handleCheckSpotDiff();
  };

  const mascotSpeech = !checked
    ? activity.kind === 'match'
      ? 'Соедини все пары: сначала кликни слева, потом справа.'
      : activity.kind === 'fill_blanks'
      ? 'Нажимай на фрагменты снизу, чтобы заполнить пропуски прямо в коде.'
      : activity.kind === 'trace'
      ? 'Проследи шаг за шагом, как меняются переменные, и заполни пустые ячейки.'
      : activity.kind === 'true_false'
      ? 'Быстрый блиц: отметь для каждого утверждения, правда это или ловушка.'
      : activity.kind === 'classify'
      ? 'Распредели все карточки по подходящим группам.'
      : activity.kind === 'spot_diff'
      ? 'Внимательно сравни варианты A и B — в одном из них скрыт подвох.'
      : 'Если сомневаешься — загляни в подсказку или лайфхак выше.'
    : confidence === 'easy'
    ? 'Отличный темп! Уверенное владение темой экономит минуты на ЕГЭ.'
    : confidence === 'noted'
    ? 'Супер, что зафиксировал приём — в следующей задаче он уже сработает на автомате.'
    : confidence === 'hard'
    ? 'Ничего страшного! Ты всегда можешь открыть «Шпаргалку» сверху в любой момент урока.'
    : isCorrect
    ? 'Точно! Отлично справился с заданием.'
    : 'Разбор ошибки — лучший способ запомнить правило. Посмотри пояснение выше.';

  // Render fill_blanks template lines with clickable inline token slots
  const renderFillBlanksCode = (): ReactNode => {
    if (activity.kind !== 'fill_blanks') return null;
    const lines = activity.template.split('\n');
    return (
      <div className="bg-[#0C1215] border border-[#5B8088]/40 rounded-2xl p-4 sm:p-5 font-mono text-xs sm:text-sm leading-8 overflow-x-auto">
        {lines.map((line, lineIdx) => {
          const parts = line.split(/(\{\{\d+\}\})/g);
          return (
            <div key={lineIdx} className="flex items-baseline gap-3 whitespace-pre">
              <span className="w-5 text-right text-[#46646C] select-none tabular-nums shrink-0 text-xs">
                {lineIdx + 1}
              </span>
              <div className="flex flex-wrap items-center gap-y-1 text-[#EEF7F7]">
                {parts.map((part, pIdx) => {
                  const match = part.match(/^\{\{(\d+)\}\}$/);
                  if (!match) return <span key={pIdx}>{part}</span>;
                  const slotIdx = Number(match[1]);
                  const chipId = slotChipIds[slotIdx];
                  const chosenToken = blankChips.find((c) => c.id === chipId)?.token;
                  const isActive = !checked && activeSlot === slotIdx;
                  const slotRight = checked && chosenToken === activity.answers[slotIdx];
                  return (
                    <button
                      key={pIdx}
                      type="button"
                      disabled={checked}
                      onClick={() =>
                        chosenToken ? handleClearBlankSlot(slotIdx) : setActiveSlot(slotIdx)
                      }
                      className={`inline-flex items-center justify-center min-w-[64px] h-7 px-2.5 mx-0.5 rounded-lg border font-mono text-xs sm:text-sm font-bold transition-all cursor-pointer disabled:cursor-default ${
                        checked
                          ? slotRight
                            ? 'bg-emerald-950/80 border-emerald-400 text-emerald-200'
                            : 'bg-rose-950/80 border-rose-400 text-rose-200'
                          : chosenToken
                          ? 'bg-[#2B464F] border-[#BDD9DC] text-white hover:bg-[#355660]'
                          : isActive
                          ? 'bg-[#1B2D34] border-[#EEF7F7] text-[#BDD9DC] ring-2 ring-[#BDD9DC]/35'
                          : 'bg-[#141F24] border-dashed border-[#789FA7]/60 text-[#789FA7] hover:border-[#BDD9DC]'
                      }`}
                    >
                      {chosenToken ?? '___'}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="spring-enter max-w-4xl mx-auto space-y-5">
      <div className="bg-[#152024] border border-[#789FA7]/28 rounded-3xl overflow-hidden glass-panel">
        {/* Clean Sculptural Editorial Header */}
        <div className="px-6 sm:px-8 py-5 border-b border-[#789FA7]/20 bg-[#19262B]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#BDD9DC] mb-1.5">
            <Icon className="w-4 h-4 text-[#9AC0C6]" />
            <span>
              {badgeMeta.label} · {lessonTitle}
            </span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white leading-snug">
            {activity.title}
          </h2>
        </div>

        {/* Activity Body */}
        <div className="p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <p className="text-sm sm:text-base text-[#DCEEEF] leading-relaxed">{activity.prompt}</p>
            <div className="flex items-center gap-2 shrink-0">
              {!checked && (
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className={`min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    showHint
                      ? 'bg-[#DCEEEF] border-[#EEF7F7] text-[#131A1D]'
                      : 'bg-[#141E22] border-[#789FA7]/35 text-[#BDD9DC] hover:bg-[#233339] hover:text-white'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>Подсказка</span>
                </button>
              )}
              {tipPack && (
                <button
                  type="button"
                  onClick={() => setShowLifehack((v) => !v)}
                  className={`min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    showLifehack
                      ? 'bg-[#DCEEEF] border-[#EEF7F7] text-[#131A1D]'
                      : 'bg-[#141E22] border-[#789FA7]/35 text-[#9AC0C6] hover:bg-[#233339] hover:text-white'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Лайфхак</span>
                </button>
              )}
            </div>
          </div>

          {showHint && !checked && (
            <div className="bg-[#1F2F35] border border-[#9AC0C6]/35 rounded-2xl px-4 py-3 text-xs sm:text-sm text-[#EEF7F7] leading-relaxed">
              <span className="font-bold text-[#BDD9DC]">Подсказка: </span>
              {contextualHint}
            </div>
          )}

          {showLifehack && tipPack && (
            <div className="bg-[#1B2B31] border border-[#9AC0C6]/40 rounded-2xl p-4 space-y-2 text-xs sm:text-sm text-[#EEF7F7]">
              <div className="font-bold text-[#DCEEEF]">{tipPack.lifehackTitle}</div>
              <p className="text-[#C4DFE2] leading-relaxed">{tipPack.lifehack}</p>
              <div className="bg-[#0F1619] border border-[#5B8088]/35 rounded-xl px-3 py-2 font-mono text-xs text-[#EEF7F7] overflow-x-auto">
                {tipPack.quickFormula}
              </div>
            </div>
          )}

          {/* 1. PREDICT THE OUTPUT */}
          {activity.kind === 'predict' && (
            <div className="space-y-4">
              <pre className="bg-[#0C1215] border border-[#5B8088]/40 rounded-2xl p-4 text-sm font-mono text-[#EEF7F7] overflow-x-auto leading-relaxed">
                <code>{activity.code}</code>
              </pre>

              <div>
                <label
                  htmlFor="predict-output-input"
                  className="block text-xs font-semibold text-[#9AC0C6] mb-1.5"
                >
                  Что выведет программа:
                </label>
                <input
                  id="predict-output-input"
                  type="text"
                  disabled={checked}
                  value={predictInput}
                  onChange={(e) => setPredictInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && canCheck && !checked) handleCheckPredict();
                  }}
                  placeholder="Введите ответ"
                  className="w-full px-4 py-3 bg-[#111A1E] border border-[#789FA7]/45 rounded-xl font-mono text-sm text-white placeholder-[#5B8088] focus:outline-none focus:ring-2 focus:ring-[#BDD9DC] disabled:opacity-75"
                />
              </div>

              {checked && actualRunOutput !== null && (
                <div className="bg-[#0C1215] border border-[#5B8088]/35 rounded-xl px-4 py-3 font-mono text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[#789FA7]">Вывод Python: </span>
                    <span className="text-emerald-300 font-semibold">{actualRunOutput}</span>
                  </div>
                  {!isCorrect && (
                    <div>
                      <span className="text-[#789FA7]">Ваш ответ: </span>
                      <span className="text-rose-300 font-semibold">{predictInput}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 2. BUGFIX */}
          {activity.kind === 'bugfix' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-[#9AC0C6] mb-2">
                  1. Выберите строку с ошибкой:
                </div>
                <div className="bg-[#0C1215] border border-[#5B8088]/40 rounded-2xl overflow-hidden divide-y divide-[#202F35]">
                  {activity.lines.map((line, idx) => {
                    const selected = selectedBugLine === idx;
                    let rowCls = 'hover:bg-[#1B282D] text-[#DCEEEF]';
                    if (!checked && selected) {
                      rowCls = 'bg-[#2E464F] text-white';
                    } else if (checked && idx === activity.bugLineIndex) {
                      rowCls = 'bg-emerald-950/70 text-emerald-200';
                    } else if (checked && selected && idx !== activity.bugLineIndex) {
                      rowCls = 'bg-rose-950/70 text-rose-200';
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={checked}
                        onClick={() => setSelectedBugLine(idx)}
                        className={`w-full text-left px-4 py-2.5 font-mono text-xs sm:text-sm flex items-center gap-3 transition-colors cursor-pointer disabled:cursor-default ${rowCls}`}
                      >
                        <span className="w-5 text-right text-[#5B8088] select-none tabular-nums shrink-0">
                          {idx + 1}
                        </span>
                        <code className="whitespace-pre overflow-x-auto">{line}</code>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#9AC0C6] mb-2">
                  2. Выберите исправление:
                </div>
                <div className="space-y-2">
                  {activity.fixOptions.map((fix, idx) => {
                    const chosen = selectedFixIdx === idx;
                    let cls =
                      'border-[#789FA7]/25 bg-[#121B1F] hover:bg-[#1E2E34] hover:border-[#BDD9DC]/50 text-[#EEF7F7]';
                    if (!checked && chosen) {
                      cls = 'border-[#DCEEEF] bg-[#294149] text-white ring-2 ring-[#BDD9DC]/30';
                    } else if (checked && idx === activity.correctFixIndex) {
                      cls = 'border-emerald-400 bg-emerald-950/65 text-emerald-100';
                    } else if (checked && chosen && idx !== activity.correctFixIndex) {
                      cls = 'border-rose-400 bg-rose-950/65 text-rose-100';
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={checked}
                        onClick={() => setSelectedFixIdx(idx)}
                        className={`w-full text-left px-4 py-3 rounded-xl border font-mono text-xs sm:text-sm transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                      >
                        {fix}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 3. ASSEMBLE CODE IN ORDER */}
          {activity.kind === 'order' && (
            <div className="space-y-4">
              <div className="bg-[#0C1215] border border-[#5B8088]/40 rounded-2xl p-4 min-h-[140px]">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-semibold text-[#9AC0C6] tabular-nums">
                    Собранный код · {pickedIds.length} из {scrambledOrder.length}
                  </span>
                  {!checked && pickedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPickedIds([])}
                      className="inline-flex items-center gap-1 text-xs text-[#9AC0C6] hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Очистить</span>
                    </button>
                  )}
                </div>

                {pickedIds.length === 0 ? (
                  <div className="text-xs text-[#5B8088] py-6 text-center">
                    Нажимайте на строки ниже в нужном порядке
                  </div>
                ) : (
                  <div className="space-y-2">
                    {pickedIds.map((id, pos) => {
                      const item = scrambledOrder.find((x) => x.id === id);
                      if (!item) return null;
                      const lineRight = checked && item.line === activity.correctLines[pos];
                      return (
                        <button
                          key={id}
                          type="button"
                          disabled={checked}
                          onClick={() => setPickedIds((prev) => prev.filter((x) => x !== id))}
                          className={`w-full text-left px-3.5 py-2.5 rounded-xl border font-mono text-xs sm:text-sm flex items-center gap-3 transition-colors cursor-pointer disabled:cursor-default ${
                            !checked
                              ? 'bg-[#213238] border-[#9AC0C6]/40 text-white hover:bg-[#2B4048]'
                              : lineRight
                              ? 'bg-emerald-950/65 border-emerald-400/50 text-emerald-100'
                              : 'bg-rose-950/65 border-rose-400/50 text-rose-100'
                          }`}
                        >
                          <span className="text-[11px] text-[#8BB0B6] tabular-nums w-4">
                            {pos + 1}.
                          </span>
                          <code className="whitespace-pre">{item.line}</code>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {!checked && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#9AC0C6]">Строки кода:</div>
                  <div className="flex flex-col gap-2">
                    {scrambledOrder
                      .filter((item) => !pickedIds.includes(item.id))
                      .map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setPickedIds((prev) => [...prev, item.id])}
                          className="w-full text-left px-4 py-2.5 bg-[#121B1F] hover:bg-[#213138] border border-[#789FA7]/30 hover:border-[#BDD9DC]/60 rounded-xl font-mono text-xs sm:text-sm text-[#EEF7F7] transition-colors cursor-pointer"
                        >
                          <code className="whitespace-pre">{item.line}</code>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {checked && !isCorrect && (
                <div className="bg-[#0C1215] border border-[#5B8088]/35 rounded-xl p-3.5">
                  <div className="text-xs text-[#9AC0C6] mb-1.5 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" />
                    <span>Правильный порядок:</span>
                  </div>
                  <pre className="font-mono text-xs text-emerald-300 leading-relaxed overflow-x-auto">
                    <code>{activity.correctLines.join('\n')}</code>
                  </pre>
                </div>
              )}
            </div>
          )}

          {/* 4. MATCH PAIRS */}
          {activity.kind === 'match' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#9AC0C6]">1. Выберите слева:</div>
                {activity.pairs.map((p, idx) => {
                  const done = Boolean(matchedMap[idx]);
                  const active = activeLeftIdx === idx;
                  return (
                    <button
                      key={p.left}
                      type="button"
                      disabled={done || checked}
                      onClick={() => setActiveLeftIdx(idx)}
                      className={`w-full text-left px-4 py-3 rounded-xl border text-xs sm:text-sm font-mono font-semibold transition-colors cursor-pointer disabled:cursor-default ${
                        done
                          ? 'bg-emerald-950/60 border-emerald-400/50 text-emerald-200'
                          : active
                          ? 'bg-[#2E464F] border-[#DCEEEF] text-white ring-2 ring-[#BDD9DC]/35'
                          : 'bg-[#121B1F] border-[#789FA7]/25 text-[#DCEEEF] hover:bg-[#213138]'
                      }`}
                    >
                      {p.left}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#9AC0C6]">2. Выберите пару справа:</div>
                {shuffledRights.map((rightVal) => {
                  const used = Object.values(matchedMap).includes(rightVal);
                  const isFlashingWrong = wrongFlash === rightVal;
                  return (
                    <button
                      key={rightVal}
                      type="button"
                      disabled={used || checked || activeLeftIdx === null}
                      onClick={() => handleMatchRightClick(rightVal)}
                      className={`w-full text-left px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${
                        used
                          ? 'bg-emerald-950/50 border-emerald-400/40 text-emerald-200/80'
                          : isFlashingWrong
                          ? 'bg-rose-950/75 border-rose-400 text-rose-100'
                          : 'bg-[#121B1F] border-[#789FA7]/30 hover:bg-[#23343B] hover:border-[#BDD9DC]/60 text-[#EEF7F7]'
                      }`}
                    >
                      {rightVal}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. FILL BLANKS IN CODE */}
          {activity.kind === 'fill_blanks' && (
            <div className="space-y-4">
              {renderFillBlanksCode()}

              {!checked && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#9AC0C6]">
                      Выберите фрагменты для пропусков:
                    </span>
                    {Object.keys(slotChipIds).length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSlotChipIds({});
                          setActiveSlot(0);
                        }}
                        className="inline-flex items-center gap-1 text-xs text-[#9AC0C6] hover:text-white cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Сбросить</span>
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {blankChips.map((chip) => {
                      const used = Object.values(slotChipIds).includes(chip.id);
                      return (
                        <button
                          key={chip.id}
                          type="button"
                          disabled={used}
                          onClick={() => handlePickBlankChip(chip.id)}
                          className={`px-3.5 py-2 rounded-xl border font-mono text-xs sm:text-sm font-semibold transition-all cursor-pointer disabled:cursor-default ${
                            used
                              ? 'bg-[#10181C] border-[#46646C]/30 text-[#46646C] opacity-50'
                              : 'bg-[#19282E] hover:bg-[#294149] border-[#789FA7]/40 hover:border-[#DCEEEF] text-[#EEF7F7]'
                          }`}
                        >
                          {chip.token}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {checked && !isCorrect && (
                <div className="bg-[#0C1215] border border-[#5B8088]/35 rounded-xl p-3.5">
                  <div className="text-xs text-[#9AC0C6] mb-1.5 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" />
                    <span>Верный код:</span>
                  </div>
                  <pre className="font-mono text-xs text-emerald-300 leading-relaxed overflow-x-auto">
                    <code>
                      {activity.template.replace(
                        /\{\{(\d+)\}\}/g,
                        (_, n) => activity.answers[Number(n)] ?? ''
                      )}
                    </code>
                  </pre>
                </div>
              )}
            </div>
          )}

          {/* 6. TRACE TABLE (STEP-BY-STEP DEBUGGER) */}
          {activity.kind === 'trace' && (
            <div className="space-y-4">
              <pre className="bg-[#0C1215] border border-[#5B8088]/40 rounded-2xl p-4 text-xs sm:text-sm font-mono text-[#EEF7F7] overflow-x-auto leading-relaxed">
                <code>{activity.code}</code>
              </pre>

              <div className="bg-[#0C1215] border border-[#5B8088]/40 rounded-2xl overflow-x-auto">
                <table className="w-full text-left border-collapse font-mono text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[#141F24] border-b border-[#5B8088]/30 text-[#9AC0C6]">
                      <th className="px-4 py-2.5 font-sans text-xs font-semibold">Шаг</th>
                      {activity.columns.map((col) => (
                        <th key={col} className="px-4 py-2.5 text-center font-bold text-[#DCEEEF]">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1D2B31]">
                    {activity.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-[#131E23]/60">
                        <td className="px-4 py-2.5 font-sans text-xs text-[#9AC0C6] whitespace-nowrap">
                          {row.step}
                        </td>
                        {row.cells.map((cell, cIdx) => {
                          const key = `${rIdx}-${cIdx}`;
                          if (!cell.editable) {
                            return (
                              <td
                                key={cIdx}
                                className="px-4 py-2.5 text-center text-[#BDD9DC] tabular-nums"
                              >
                                {cell.value}
                              </td>
                            );
                          }
                          const val = traceInputs[key] || '';
                          const cellRight =
                            checked && normalizeAnswer(val) === normalizeAnswer(cell.value);
                          return (
                            <td key={cIdx} className="px-3 py-2 text-center">
                              <input
                                type="text"
                                disabled={checked}
                                value={val}
                                onChange={(e) =>
                                  setTraceInputs((prev) => ({ ...prev, [key]: e.target.value }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && canCheck && !checked) handleCheckTrace();
                                }}
                                placeholder="?"
                                aria-label={`${row.step}, ${activity.columns[cIdx]}`}
                                className={`w-20 sm:w-24 px-2 py-1.5 rounded-lg border text-center font-mono text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#BDD9DC] transition-colors ${
                                  checked
                                    ? cellRight
                                      ? 'bg-emerald-950/75 border-emerald-400 text-emerald-200'
                                      : 'bg-rose-950/75 border-rose-400 text-rose-200'
                                    : 'bg-[#17242A] border-[#789FA7]/55 text-white placeholder-[#5B8088]'
                                }`}
                              />
                              {checked && !cellRight && (
                                <div className="text-[11px] text-emerald-300 mt-1 font-semibold">
                                  → {cell.value}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 7. TRUE / FALSE BLITZ */}
          {activity.kind === 'true_false' && (
            <div className="space-y-3">
              {activity.statements.map((st, idx) => {
                const picked = tfAnswers[idx];
                const right = checked && picked === st.isTrue;
                return (
                  <div
                    key={idx}
                    className={`rounded-2xl border p-4 transition-colors ${
                      checked
                        ? right
                          ? 'bg-emerald-950/45 border-emerald-400/45'
                          : 'bg-rose-950/45 border-rose-400/45'
                        : 'bg-[#111A1E] border-[#789FA7]/25'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-sm text-[#EEF7F7] leading-relaxed font-medium">
                        <span className="text-[#8BB0B6] font-mono text-xs mr-2">{idx + 1}.</span>
                        {st.text}
                      </p>
                      <div className="flex items-center gap-2 shrink-0">
                        {(
                          [
                            { val: true, label: 'Верно' },
                            { val: false, label: 'Ложь' },
                          ] as const
                        ).map((btn) => {
                          const active = picked === btn.val;
                          let btnCls =
                            'bg-[#19262B] border-[#789FA7]/30 text-[#BDD9DC] hover:bg-[#23353C] hover:text-white';
                          if (!checked && active) {
                            btnCls = 'bg-[#DCEEEF] border-[#EEF7F7] text-[#131A1D]';
                          } else if (checked && st.isTrue === btn.val) {
                            btnCls = 'bg-emerald-400 border-emerald-300 text-[#0F1619]';
                          } else if (checked && active && st.isTrue !== btn.val) {
                            btnCls = 'bg-rose-400 border-rose-300 text-[#0F1619]';
                          }
                          return (
                            <button
                              key={btn.label}
                              type="button"
                              disabled={checked}
                              onClick={() =>
                                setTfAnswers((prev) => ({ ...prev, [idx]: btn.val }))
                              }
                              className={`min-h-[36px] px-4 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer disabled:cursor-default ${btnCls}`}
                            >
                              {btn.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {checked && (
                      <p className="mt-2.5 pt-2.5 border-t border-white/10 text-xs text-[#DCEEEF] leading-relaxed">
                        {st.reason}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* 8. CLASSIFY INTO BUCKETS */}
          {activity.kind === 'classify' && (
            <div className="space-y-4">
              {/* Target category buckets */}
              <div
                className={`grid grid-cols-1 gap-3 ${
                  activity.buckets.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                }`}
              >
                {activity.buckets.map((bucket) => {
                  const assigned = shuffledClassifyItems.filter(
                    (it) => classifyMap[it.id] === bucket.id
                  );
                  return (
                    <div
                      key={bucket.id}
                      className="bg-[#0E171B] border border-[#789FA7]/30 rounded-2xl p-3.5 min-h-[116px] flex flex-col gap-2"
                    >
                      <div>
                        <div className="text-xs font-bold text-[#EEF7F7]">{bucket.label}</div>
                        {bucket.hint && (
                          <div className="text-[11px] text-[#789FA7]">{bucket.hint}</div>
                        )}
                      </div>

                      {assigned.length === 0 ? (
                        <div className="flex-1 flex items-center justify-center text-[11px] text-[#4F6E76] border border-dashed border-[#46646C]/40 rounded-xl py-3">
                          Пока пусто
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {assigned.map((item) => {
                            const itemRight = checked && item.bucketId === bucket.id;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                disabled={checked}
                                onClick={() =>
                                  setClassifyMap((prev) => {
                                    const copy = { ...prev };
                                    delete copy[item.id];
                                    return copy;
                                  })
                                }
                                title={checked ? undefined : 'Нажмите, чтобы вернуть назад'}
                                className={`px-2.5 py-1.5 rounded-lg border font-mono text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default ${
                                  checked
                                    ? itemRight
                                      ? 'bg-emerald-950/75 border-emerald-400 text-emerald-200'
                                      : 'bg-rose-950/75 border-rose-400 text-rose-200'
                                    : 'bg-[#22353D] border-[#9AC0C6]/45 text-white hover:bg-[#2C454F]'
                                }`}
                              >
                                {item.label}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Unassigned items with instant 1-click bucket buttons */}
              {!checked &&
                shuffledClassifyItems.some((item) => !classifyMap[item.id]) && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#9AC0C6]">
                      Выберите группу для каждого элемента:
                    </div>
                    <div className="space-y-2">
                      {shuffledClassifyItems
                        .filter((item) => !classifyMap[item.id])
                        .map((item) => (
                          <div
                            key={item.id}
                            className="bg-[#121C20] border border-[#789FA7]/25 rounded-xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                          >
                            <code className="font-mono text-xs sm:text-sm font-semibold text-[#EEF7F7]">
                              {item.label}
                            </code>
                            <div className="flex flex-wrap gap-1.5">
                              {activity.buckets.map((bucket) => (
                                <button
                                  key={bucket.id}
                                  type="button"
                                  onClick={() =>
                                    setClassifyMap((prev) => ({
                                      ...prev,
                                      [item.id]: bucket.id,
                                    }))
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-[#1D2E35] hover:bg-[#DCEEEF] text-[#DCEEEF] hover:text-[#131A1D] border border-[#789FA7]/35 text-xs font-semibold transition-colors cursor-pointer"
                                >
                                  → {bucket.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

              {checked && !isCorrect && (
                <div className="bg-[#0C1215] border border-[#5B8088]/35 rounded-xl p-3.5 text-xs space-y-1.5">
                  <div className="text-[#9AC0C6] font-semibold">Верное распределение:</div>
                  {activity.buckets.map((b) => (
                    <div key={b.id} className="text-[#DCEEEF]">
                      <span className="font-bold text-emerald-300">{b.label}: </span>
                      <span className="font-mono">
                        {activity.items
                          .filter((it) => it.bucketId === b.id)
                          .map((it) => it.label)
                          .join(', ')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 9. SPOT DIFF: SIDE-BY-SIDE CODE REVIEW (A vs B) */}
          {activity.kind === 'spot_diff' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(
                  [
                    { side: 'A' as const, data: activity.optionA },
                    { side: 'B' as const, data: activity.optionB },
                  ] as const
                ).map(({ side, data }) => {
                  const chosen = pickedSide === side;
                  const isWinner = checked && activity.correctSide === side;
                  const isWrongPick = checked && chosen && activity.correctSide !== side;
                  const borderCls = isWinner
                    ? 'border-emerald-400 bg-emerald-950/35'
                    : isWrongPick
                    ? 'border-rose-400 bg-rose-950/35'
                    : chosen
                    ? 'border-[#DCEEEF] bg-[#1E3138] ring-2 ring-[#BDD9DC]/30'
                    : 'border-[#789FA7]/30 bg-[#0E161A] hover:border-[#BDD9DC]/60';

                  return (
                    <button
                      key={side}
                      type="button"
                      disabled={checked}
                      onClick={() => setPickedSide(side)}
                      className={`text-left rounded-2xl border overflow-hidden transition-all flex flex-col cursor-pointer disabled:cursor-default ${borderCls}`}
                    >
                      <div className="px-4 py-2.5 border-b border-[#5B8088]/25 bg-[#152227] flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#EEF7F7]">
                          Вариант {side} · {data.label}
                        </span>
                        {chosen && !checked && (
                          <span className="text-[11px] font-bold text-[#131A1D] bg-[#DCEEEF] px-2 py-0.5 rounded-md">
                            Выбрано
                          </span>
                        )}
                        {isWinner && (
                          <span className="text-[11px] font-bold text-emerald-300">Верный код</span>
                        )}
                        {isWrongPick && (
                          <span className="text-[11px] font-bold text-rose-300">С ошибкой</span>
                        )}
                      </div>
                      <pre className="p-4 font-mono text-xs sm:text-[13px] text-[#EEF7F7] leading-6 overflow-x-auto flex-1">
                        <code>{data.code}</code>
                      </pre>
                    </button>
                  );
                })}
              </div>

              {diffRunOut && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-xs">
                  <div className="bg-[#0C1215] border border-[#5B8088]/35 rounded-xl px-3.5 py-2.5">
                    <div className="text-[#8BB0B6] mb-1">Вывод A:</div>
                    <div className={diffRunOut.a.err ? 'text-rose-300' : 'text-[#EEF7F7]'}>
                      {diffRunOut.a.err || diffRunOut.a.out || '(пусто)'}
                    </div>
                  </div>
                  <div className="bg-[#0C1215] border border-[#5B8088]/35 rounded-xl px-3.5 py-2.5">
                    <div className="text-[#8BB0B6] mb-1">Вывод B:</div>
                    <div className={diffRunOut.b.err ? 'text-rose-300' : 'text-[#EEF7F7]'}>
                      {diffRunOut.b.err || diffRunOut.b.out || '(пусто)'}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Feedback Banner + Live Code Execution + Confidence Feedback */}
          {checked && (
            <div className="space-y-3">
              <div
                className={`rounded-2xl p-4 border ${
                  isCorrect
                    ? 'spring-pop bg-emerald-950/60 border-emerald-400/45 text-emerald-100'
                    : 'spring-nudge bg-rose-950/60 border-rose-400/45 text-rose-100'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 mb-1.5">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    {isCorrect ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                        <span>Верно!</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-300" />
                        <span>Есть ошибка — разберёмся</span>
                      </>
                    )}
                  </div>

                  {(activity.kind === 'bugfix' ||
                    activity.kind === 'order' ||
                    activity.kind === 'fill_blanks') && (
                    <button
                      type="button"
                      onClick={handleRunCorrectCode}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#DCEEEF] hover:bg-white text-[#131A1D] text-xs font-bold transition-colors cursor-pointer shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Запустить код</span>
                    </button>
                  )}

                  {activity.kind === 'spot_diff' && (
                    <button
                      type="button"
                      onClick={handleRunSpotDiffComparison}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#DCEEEF] hover:bg-white text-[#131A1D] text-xs font-bold transition-colors cursor-pointer shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Сравнить вывод A и B</span>
                    </button>
                  )}
                </div>
                <p className="text-sm leading-relaxed opacity-95">{activity.explanation}</p>

                {fixedRunOutput && (
                  <div className="mt-3 bg-[#0C1215] border border-[#5B8088]/35 rounded-xl px-3.5 py-2.5 font-mono text-xs">
                    <span className="text-[#789FA7]">Результат запуска: </span>
                    <span className={fixedRunOutput.err ? 'text-rose-300' : 'text-emerald-300'}>
                      {fixedRunOutput.err || fixedRunOutput.out || '(код выполнился без вывода)'}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#8BB0B6] mr-1">Как задача?</span>
                {(
                  [
                    { id: 'easy', label: 'Легко', icon: ThumbsUp },
                    { id: 'noted', label: 'Запомнил', icon: BookmarkCheck },
                    { id: 'hard', label: 'Сложновато', icon: Sparkles },
                  ] as const
                ).map((item) => {
                  const ItemIcon = item.icon;
                  const active = confidence === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setConfidence(item.id)}
                      className={`min-h-[32px] inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#DCEEEF] border-[#EEF7F7] text-[#131A1D]'
                          : 'bg-[#141E22] border-[#789FA7]/30 text-[#BDD9DC] hover:bg-[#233339] hover:text-white'
                      }`}
                    >
                      <ItemIcon className="w-3.5 h-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Companion & Action Dock */}
      <div className="bg-[#152024]/95 border border-[#789FA7]/25 rounded-3xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <Mascot
          mood={
            !checked
              ? 'thinking'
              : confidence === 'hard'
              ? 'encourage'
              : isCorrect
              ? 'react'
              : 'encourage'
          }
          size="sm"
          tone="dark"
          speech={mascotSpeech}
        />

        <div className="flex justify-end shrink-0">
          {!checked ? (
            activity.kind !== 'match' && (
              <button
                type="button"
                disabled={!canCheck}
                onClick={handleCheckCurrent}
                className="min-h-[48px] px-7 py-3 bg-[#DCEEEF] hover:bg-white disabled:bg-[#25343A] disabled:text-[#5B8088] text-[#131A1D] font-bold text-sm rounded-2xl transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                Проверить
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={() => onComplete(isCorrect)}
              className="min-h-[48px] flex items-center gap-2 px-7 py-3 bg-[#DCEEEF] hover:bg-white text-[#131A1D] font-bold text-sm rounded-2xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Далее</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
