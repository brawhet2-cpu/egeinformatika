import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  Bug,
  CheckCircle2,
  Eye,
  GitCompare,
  HelpCircle,
  Layers,
  Lightbulb,
  Link2,
  ListOrdered,
  Play,
  Puzzle,
  RotateCcw,
  Scale,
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
    ? 'Хороший темп. Уверенное владение темой экономит минуты на ЕГЭ.'
    : confidence === 'noted'
    ? 'Приём зафиксирован — в следующей задаче он сработает быстрее.'
    : confidence === 'hard'
    ? 'Ничего страшного. Шпаргалка сверху всегда под рукой.'
    : isCorrect
    ? 'Верно, задача решена.'
    : 'Разбор ошибки помогает запомнить правило. Посмотри пояснение выше.';

  // Render fill_blanks template lines with clickable inline token slots
  const renderFillBlanksCode = (): ReactNode => {
    if (activity.kind !== 'fill_blanks') return null;
    const lines = activity.template.split('\n');
    return (
      <div className="bg-[#0D0E10] border border-white/[0.08] rounded-xl p-4 sm:p-5 font-mono text-xs sm:text-sm leading-8 overflow-x-auto">
        {lines.map((line, lineIdx) => {
          const parts = line.split(/(\{\{\d+\}\})/g);
          return (
            <div key={lineIdx} className="flex items-baseline gap-3 whitespace-pre">
              <span className="w-5 text-right text-[#525760] select-none tabular-nums shrink-0 text-xs">
                {lineIdx + 1}
              </span>
              <div className="flex flex-wrap items-center gap-y-1 text-[#ECEEF0]">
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
                      className={`inline-flex items-center justify-center min-w-[64px] h-7 px-2.5 mx-0.5 rounded-md border font-mono text-xs sm:text-sm font-medium cursor-pointer disabled:cursor-default ${
                        checked
                          ? slotRight
                            ? 'bg-[#13221C] border-[#4CC38A]/60 text-[#D8F3E5]'
                            : 'bg-[#241417] border-[#E5484D]/60 text-[#FADAD9]'
                          : chosenToken
                          ? 'bg-[#202328] border-[#79C2C4]/60 text-[#ECEEF0] hover:bg-[#2A2E35]'
                          : isActive
                          ? 'bg-[#17191C] border-[#79C2C4] text-[#79C2C4]'
                          : 'bg-[#141619] border-dashed border-white/[0.20] text-[#727880] hover:border-white/[0.35]'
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
      <div className="bg-[#17191C] border border-white/[0.08] rounded-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 sm:px-8 py-5 border-b border-white/[0.08] bg-[#1B1E22]">
          <div className="flex items-center gap-2 text-xs text-[#9BA1A8] mb-1.5">
            <Icon className="w-4 h-4 text-[#79C2C4]" strokeWidth={1.5} />
            <span>
              {badgeMeta.label} · {lessonTitle}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-medium tracking-[-0.015em] text-[#ECEEF0] leading-snug">
            {activity.title}
          </h2>
        </div>

        {/* Activity Body */}
        <div className="p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <p className="text-sm sm:text-base text-[#D8DDE2] leading-relaxed">{activity.prompt}</p>
            <div className="flex items-center gap-2 shrink-0">
              {!checked && (
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className={`h-8 inline-flex items-center gap-1.5 px-3 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer ${
                    showHint
                      ? 'bg-[#ECEEF0] border-[#ECEEF0] text-[#111214]'
                      : 'bg-[#141619] border-white/[0.08] text-[#9BA1A8] hover:text-[#ECEEF0] hover:bg-[#202328]'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Подсказка</span>
                </button>
              )}
              {tipPack && (
                <button
                  type="button"
                  onClick={() => setShowLifehack((v) => !v)}
                  className={`h-8 inline-flex items-center gap-1.5 px-3 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer ${
                    showLifehack
                      ? 'bg-[#ECEEF0] border-[#ECEEF0] text-[#111214]'
                      : 'bg-[#141619] border-white/[0.08] text-[#9BA1A8] hover:text-[#ECEEF0] hover:bg-[#202328]'
                  }`}
                >
                  <HelpCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Приём</span>
                </button>
              )}
            </div>
          </div>

          {showHint && !checked && (
            <div className="spring-pop bg-[#141619] border border-white/[0.08] rounded-xl px-4 py-3 text-xs sm:text-sm text-[#D8DDE2] leading-relaxed">
              <span className="font-medium text-[#79C2C4]">Подсказка: </span>
              {contextualHint}
            </div>
          )}

          {showLifehack && tipPack && (
            <div className="spring-pop bg-[#141619] border border-white/[0.08] rounded-xl p-4 space-y-2 text-xs sm:text-sm text-[#ECEEF0]">
              <div className="font-medium text-[#79C2C4]">{tipPack.lifehackTitle}</div>
              <p className="text-[#9BA1A8] leading-relaxed">{tipPack.lifehack}</p>
              <div className="bg-[#0D0E10] border border-white/[0.08] rounded-lg px-3 py-2 font-mono text-xs text-[#ECEEF0] overflow-x-auto">
                {tipPack.quickFormula}
              </div>
            </div>
          )}

          {/* 1. PREDICT THE OUTPUT */}
          {activity.kind === 'predict' && (
            <div className="space-y-4">
              <pre className="bg-[#0D0E10] border border-white/[0.08] rounded-xl p-4 text-sm font-mono text-[#ECEEF0] overflow-x-auto leading-relaxed">
                <code>{activity.code}</code>
              </pre>

              <div>
                <label
                  htmlFor="predict-output-input"
                  className="block text-xs text-[#9BA1A8] mb-1.5"
                >
                  Что выведет программа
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
                  className="w-full h-11 px-4 bg-[#0D0E10] border border-white/[0.12] rounded-lg font-mono text-sm text-[#ECEEF0] placeholder-[#525760] focus:outline-none focus:border-[#79C2C4] disabled:opacity-75"
                />
              </div>

              {checked && actualRunOutput !== null && (
                <div className="bg-[#0D0E10] border border-white/[0.08] rounded-lg px-4 py-3 font-mono text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[#727880]">Вывод Python: </span>
                    <span className="text-[#4CC38A] font-medium">{actualRunOutput}</span>
                  </div>
                  {!isCorrect && (
                    <div>
                      <span className="text-[#727880]">Ваш ответ: </span>
                      <span className="text-[#E5484D] font-medium">{predictInput}</span>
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
                <div className="text-xs text-[#9BA1A8] mb-2">
                  1. Выберите строку с ошибкой
                </div>
                <div className="bg-[#0D0E10] border border-white/[0.08] rounded-xl overflow-hidden divide-y divide-white/[0.06]">
                  {activity.lines.map((line, idx) => {
                    const selected = selectedBugLine === idx;
                    let rowCls = 'hover:bg-[#17191C] text-[#D8DDE2]';
                    if (!checked && selected) {
                      rowCls = 'bg-[#1C2427] text-[#ECEEF0]';
                    } else if (checked && idx === activity.bugLineIndex) {
                      rowCls = 'bg-[#13221C] text-[#D8F3E5]';
                    } else if (checked && selected && idx !== activity.bugLineIndex) {
                      rowCls = 'bg-[#241417] text-[#FADAD9]';
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={checked}
                        onClick={() => setSelectedBugLine(idx)}
                        className={`w-full text-left px-4 py-2.5 font-mono text-xs sm:text-sm flex items-center gap-3 cursor-pointer disabled:cursor-default ${rowCls}`}
                      >
                        <span className="w-5 text-right text-[#525760] select-none tabular-nums shrink-0">
                          {idx + 1}
                        </span>
                        <code className="whitespace-pre overflow-x-auto">{line}</code>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs text-[#9BA1A8] mb-2">
                  2. Выберите исправление
                </div>
                <div className="space-y-2">
                  {activity.fixOptions.map((fix, idx) => {
                    const chosen = selectedFixIdx === idx;
                    let cls =
                      'border-white/[0.08] bg-[#131518] hover:bg-[#1E2126] hover:border-white/[0.16] text-[#ECEEF0]';
                    if (!checked && chosen) {
                      cls = 'border-[#79C2C4] bg-[#1C2427] text-[#ECEEF0]';
                    } else if (checked && idx === activity.correctFixIndex) {
                      cls = 'border-[#4CC38A]/60 bg-[#13221C] text-[#D8F3E5]';
                    } else if (checked && chosen && idx !== activity.correctFixIndex) {
                      cls = 'border-[#E5484D]/60 bg-[#241417] text-[#FADAD9]';
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={checked}
                        onClick={() => setSelectedFixIdx(idx)}
                        className={`w-full text-left px-4 py-3 rounded-xl border font-mono text-xs sm:text-sm cursor-pointer disabled:cursor-default ${cls}`}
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
              <div className="bg-[#0D0E10] border border-white/[0.08] rounded-xl p-4 min-h-[140px]">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs text-[#9BA1A8] font-mono tabular-nums">
                    Собранный код · {pickedIds.length} / {scrambledOrder.length}
                  </span>
                  {!checked && pickedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPickedIds([])}
                      className="inline-flex items-center gap-1 text-xs text-[#9BA1A8] hover:text-[#ECEEF0] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>Очистить</span>
                    </button>
                  )}
                </div>

                {pickedIds.length === 0 ? (
                  <div className="text-xs text-[#525760] py-6 text-center">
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
                          className={`w-full text-left px-3.5 py-2.5 rounded-lg border font-mono text-xs sm:text-sm flex items-center gap-3 cursor-pointer disabled:cursor-default ${
                            !checked
                              ? 'bg-[#1B1E22] border-white/[0.12] text-[#ECEEF0] hover:bg-[#23272D]'
                              : lineRight
                              ? 'bg-[#13221C] border-[#4CC38A]/50 text-[#D8F3E5]'
                              : 'bg-[#241417] border-[#E5484D]/50 text-[#FADAD9]'
                          }`}
                        >
                          <span className="text-[11px] text-[#727880] tabular-nums w-4">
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
                  <div className="text-xs text-[#9BA1A8]">Строки кода</div>
                  <div className="flex flex-col gap-2">
                    {scrambledOrder
                      .filter((item) => !pickedIds.includes(item.id))
                      .map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setPickedIds((prev) => [...prev, item.id])}
                          className="w-full text-left px-4 py-2.5 bg-[#131518] hover:bg-[#1E2126] border border-white/[0.08] hover:border-white/[0.16] rounded-lg font-mono text-xs sm:text-sm text-[#ECEEF0] cursor-pointer"
                        >
                          <code className="whitespace-pre">{item.line}</code>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {checked && !isCorrect && (
                <div className="bg-[#0D0E10] border border-white/[0.08] rounded-xl p-3.5">
                  <div className="text-xs text-[#9BA1A8] mb-1.5 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>Правильный порядок</span>
                  </div>
                  <pre className="font-mono text-xs text-[#4CC38A] leading-relaxed overflow-x-auto">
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
                <div className="text-xs text-[#9BA1A8]">1. Выберите слева</div>
                {activity.pairs.map((p, idx) => {
                  const done = Boolean(matchedMap[idx]);
                  const active = activeLeftIdx === idx;
                  return (
                    <button
                      key={p.left}
                      type="button"
                      disabled={done || checked}
                      onClick={() => setActiveLeftIdx(idx)}
                      className={`w-full text-left px-4 py-3 rounded-xl border text-xs sm:text-sm font-mono cursor-pointer disabled:cursor-default ${
                        done
                          ? 'bg-[#13221C] border-[#4CC38A]/45 text-[#D8F3E5]'
                          : active
                          ? 'bg-[#1C2427] border-[#79C2C4] text-[#ECEEF0]'
                          : 'bg-[#131518] border-white/[0.08] text-[#D8DDE2] hover:bg-[#1E2126]'
                      }`}
                    >
                      {p.left}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                <div className="text-xs text-[#9BA1A8]">2. Выберите пару справа</div>
                {shuffledRights.map((rightVal) => {
                  const used = Object.values(matchedMap).includes(rightVal);
                  const isFlashingWrong = wrongFlash === rightVal;
                  return (
                    <button
                      key={rightVal}
                      type="button"
                      disabled={used || checked || activeLeftIdx === null}
                      onClick={() => handleMatchRightClick(rightVal)}
                      className={`w-full text-left px-4 py-3 rounded-xl border text-xs sm:text-sm cursor-pointer disabled:cursor-default ${
                        used
                          ? 'bg-[#13221C] border-[#4CC38A]/35 text-[#D8F3E5]/75'
                          : isFlashingWrong
                          ? 'bg-[#241417] border-[#E5484D] text-[#FADAD9]'
                          : 'bg-[#131518] border-white/[0.08] hover:bg-[#1E2126] hover:border-white/[0.16] text-[#ECEEF0]'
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
                    <span className="text-xs text-[#9BA1A8]">
                      Выберите фрагменты для пропусков
                    </span>
                    {Object.keys(slotChipIds).length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSlotChipIds({});
                          setActiveSlot(0);
                        }}
                        className="inline-flex items-center gap-1 text-xs text-[#9BA1A8] hover:text-[#ECEEF0] cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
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
                          className={`px-3 py-1.5 rounded-lg border font-mono text-xs sm:text-sm cursor-pointer disabled:cursor-default ${
                            used
                              ? 'bg-[#111214] border-white/[0.04] text-[#525760] opacity-50'
                              : 'bg-[#202328] hover:bg-[#2A2E35] border-white/[0.10] hover:border-[#79C2C4]/60 text-[#ECEEF0]'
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
                <div className="bg-[#0D0E10] border border-white/[0.08] rounded-xl p-3.5">
                  <div className="text-xs text-[#9BA1A8] mb-1.5 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>Верный код</span>
                  </div>
                  <pre className="font-mono text-xs text-[#4CC38A] leading-relaxed overflow-x-auto">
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

          {/* 6. TRACE TABLE */}
          {activity.kind === 'trace' && (
            <div className="space-y-4">
              <pre className="bg-[#0D0E10] border border-white/[0.08] rounded-xl p-4 text-xs sm:text-sm font-mono text-[#ECEEF0] overflow-x-auto leading-relaxed">
                <code>{activity.code}</code>
              </pre>

              <div className="bg-[#0D0E10] border border-white/[0.08] rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse font-mono text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[#141619] border-b border-white/[0.08] text-[#9BA1A8]">
                      <th className="px-4 py-2.5 font-sans text-xs font-medium">Шаг</th>
                      {activity.columns.map((col) => (
                        <th key={col} className="px-4 py-2.5 text-center font-medium text-[#ECEEF0]">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {activity.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-[#141619]">
                        <td className="px-4 py-2.5 font-sans text-xs text-[#9BA1A8] whitespace-nowrap">
                          {row.step}
                        </td>
                        {row.cells.map((cell, cIdx) => {
                          const key = `${rIdx}-${cIdx}`;
                          if (!cell.editable) {
                            return (
                              <td
                                key={cIdx}
                                className="px-4 py-2.5 text-center text-[#D8DDE2] tabular-nums"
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
                                className={`w-20 sm:w-24 px-2 py-1.5 rounded-md border text-center font-mono text-xs sm:text-sm focus:outline-none focus:border-[#79C2C4] ${
                                  checked
                                    ? cellRight
                                      ? 'bg-[#13221C] border-[#4CC38A]/60 text-[#D8F3E5]'
                                      : 'bg-[#241417] border-[#E5484D]/60 text-[#FADAD9]'
                                    : 'bg-[#17191C] border-white/[0.14] text-[#ECEEF0] placeholder-[#525760]'
                                }`}
                              />
                              {checked && !cellRight && (
                                <div className="text-[11px] text-[#4CC38A] mt-1">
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
                    className={`rounded-xl border p-4 ${
                      checked
                        ? right
                          ? 'bg-[#13221C] border-[#4CC38A]/35'
                          : 'bg-[#241417] border-[#E5484D]/35'
                        : 'bg-[#131518] border-white/[0.08]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-sm text-[#ECEEF0] leading-relaxed">
                        <span className="text-[#727880] font-mono text-xs mr-2">{idx + 1}.</span>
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
                            'bg-[#1B1E22] border-white/[0.08] text-[#9BA1A8] hover:bg-[#23272D] hover:text-[#ECEEF0]';
                          if (!checked && active) {
                            btnCls = 'bg-[#ECEEF0] border-[#ECEEF0] text-[#111214]';
                          } else if (checked && st.isTrue === btn.val) {
                            btnCls = 'bg-[#4CC38A] border-[#4CC38A] text-[#111214]';
                          } else if (checked && active && st.isTrue !== btn.val) {
                            btnCls = 'bg-[#E5484D] border-[#E5484D] text-[#111214]';
                          }
                          return (
                            <button
                              key={btn.label}
                              type="button"
                              disabled={checked}
                              onClick={() =>
                                setTfAnswers((prev) => ({ ...prev, [idx]: btn.val }))
                              }
                              className={`h-8 px-3.5 rounded-lg border text-xs font-medium cursor-pointer disabled:cursor-default ${btnCls}`}
                            >
                              {btn.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {checked && (
                      <p className="mt-2.5 pt-2.5 border-t border-white/[0.08] text-xs text-[#D8DDE2] leading-relaxed">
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
                      className="bg-[#121417] border border-white/[0.08] rounded-xl p-3.5 min-h-[116px] flex flex-col gap-2"
                    >
                      <div>
                        <div className="text-xs font-medium text-[#ECEEF0]">{bucket.label}</div>
                        {bucket.hint && (
                          <div className="text-[11px] text-[#727880]">{bucket.hint}</div>
                        )}
                      </div>

                      {assigned.length === 0 ? (
                        <div className="flex-1 flex items-center justify-center text-[11px] text-[#525760] border border-dashed border-white/[0.10] rounded-lg py-3">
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
                                className={`px-2.5 py-1 rounded-md border font-mono text-xs cursor-pointer disabled:cursor-default ${
                                  checked
                                    ? itemRight
                                      ? 'bg-[#13221C] border-[#4CC38A]/55 text-[#D8F3E5]'
                                      : 'bg-[#241417] border-[#E5484D]/55 text-[#FADAD9]'
                                    : 'bg-[#202328] border-white/[0.12] text-[#ECEEF0] hover:bg-[#2A2E35]'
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

              {!checked &&
                shuffledClassifyItems.some((item) => !classifyMap[item.id]) && (
                  <div className="space-y-2">
                    <div className="text-xs text-[#9BA1A8]">
                      Выберите группу для каждого элемента
                    </div>
                    <div className="space-y-2">
                      {shuffledClassifyItems
                        .filter((item) => !classifyMap[item.id])
                        .map((item) => (
                          <div
                            key={item.id}
                            className="bg-[#131518] border border-white/[0.08] rounded-xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                          >
                            <code className="font-mono text-xs sm:text-sm text-[#ECEEF0]">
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
                                  className="px-2.5 py-1 rounded-md bg-[#202328] hover:bg-[#ECEEF0] text-[#ECEEF0] hover:text-[#111214] border border-white/[0.08] text-xs font-medium cursor-pointer"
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
                <div className="bg-[#0D0E10] border border-white/[0.08] rounded-xl p-3.5 text-xs space-y-1.5">
                  <div className="text-[#9BA1A8]">Верное распределение</div>
                  {activity.buckets.map((b) => (
                    <div key={b.id} className="text-[#D8DDE2]">
                      <span className="font-medium text-[#4CC38A]">{b.label}: </span>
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
                    ? 'border-[#4CC38A]/60 bg-[#13221C]/50'
                    : isWrongPick
                    ? 'border-[#E5484D]/60 bg-[#241417]/50'
                    : chosen
                    ? 'border-[#79C2C4] bg-[#161D20]'
                    : 'border-white/[0.08] bg-[#0D0E10] hover:border-white/[0.16]';

                  return (
                    <button
                      key={side}
                      type="button"
                      disabled={checked}
                      onClick={() => setPickedSide(side)}
                      className={`text-left rounded-xl border overflow-hidden flex flex-col cursor-pointer disabled:cursor-default ${borderCls}`}
                    >
                      <div className="px-4 py-2.5 border-b border-white/[0.08] bg-[#141619] flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#ECEEF0]">
                          Вариант {side} · {data.label}
                        </span>
                        {chosen && !checked && (
                          <span className="text-[11px] font-medium text-[#111214] bg-[#ECEEF0] px-2 py-0.5 rounded-md">
                            Выбрано
                          </span>
                        )}
                        {isWinner && (
                          <span className="text-[11px] font-medium text-[#4CC38A]">Верный код</span>
                        )}
                        {isWrongPick && (
                          <span className="text-[11px] font-medium text-[#E5484D]">С ошибкой</span>
                        )}
                      </div>
                      <pre className="p-4 font-mono text-xs sm:text-[13px] text-[#ECEEF0] leading-6 overflow-x-auto flex-1">
                        <code>{data.code}</code>
                      </pre>
                    </button>
                  );
                })}
              </div>

              {diffRunOut && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-xs">
                  <div className="bg-[#0D0E10] border border-white/[0.08] rounded-lg px-3.5 py-2.5">
                    <div className="text-[#727880] mb-1">Вывод A</div>
                    <div className={diffRunOut.a.err ? 'text-[#E5484D]' : 'text-[#ECEEF0]'}>
                      {diffRunOut.a.err || diffRunOut.a.out || '(пусто)'}
                    </div>
                  </div>
                  <div className="bg-[#0D0E10] border border-white/[0.08] rounded-lg px-3.5 py-2.5">
                    <div className="text-[#727880] mb-1">Вывод B</div>
                    <div className={diffRunOut.b.err ? 'text-[#E5484D]' : 'text-[#ECEEF0]'}>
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
                className={`rounded-xl p-4 border ${
                  isCorrect
                    ? 'spring-pop bg-[#13221C] border-[#4CC38A]/35 text-[#D8F3E5]'
                    : 'spring-nudge bg-[#241417] border-[#E5484D]/35 text-[#FADAD9]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 mb-1.5">
                  <div className="flex items-center gap-2 font-medium text-sm">
                    {isCorrect ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-[#4CC38A]" strokeWidth={1.5} />
                        <span>Верно</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-[#E5484D]" strokeWidth={1.5} />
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
                      className="h-7 inline-flex items-center gap-1.5 px-3 rounded-md bg-[#ECEEF0] hover:bg-white text-[#111214] text-xs font-medium cursor-pointer shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" strokeWidth={1.5} />
                      <span>Запустить код</span>
                    </button>
                  )}

                  {activity.kind === 'spot_diff' && (
                    <button
                      type="button"
                      onClick={handleRunSpotDiffComparison}
                      className="h-7 inline-flex items-center gap-1.5 px-3 rounded-md bg-[#ECEEF0] hover:bg-white text-[#111214] text-xs font-medium cursor-pointer shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" strokeWidth={1.5} />
                      <span>Сравнить вывод A и B</span>
                    </button>
                  )}
                </div>
                <p className="text-sm leading-relaxed opacity-90">{activity.explanation}</p>

                {fixedRunOutput && (
                  <div className="mt-3 bg-[#0D0E10] border border-white/[0.08] rounded-lg px-3.5 py-2.5 font-mono text-xs">
                    <span className="text-[#727880]">Результат запуска: </span>
                    <span className={fixedRunOutput.err ? 'text-[#E5484D]' : 'text-[#4CC38A]'}>
                      {fixedRunOutput.err || fixedRunOutput.out || '(код выполнился без вывода)'}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#9BA1A8] mr-1">Как задача?</span>
                {(
                  [
                    { id: 'easy', label: 'Легко', icon: ThumbsUp },
                    { id: 'noted', label: 'Запомнил', icon: BookmarkCheck },
                    { id: 'hard', label: 'Сложновато', icon: HelpCircle },
                  ] as const
                ).map((item) => {
                  const ItemIcon = item.icon;
                  const active = confidence === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setConfidence(item.id)}
                      className={`h-8 inline-flex items-center gap-1.5 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                        active
                          ? 'bg-[#ECEEF0] border-[#ECEEF0] text-[#111214]'
                          : 'bg-[#141619] border-white/[0.08] text-[#9BA1A8] hover:text-[#ECEEF0] hover:bg-[#202328]'
                      }`}
                    >
                      <ItemIcon className="w-3.5 h-3.5" strokeWidth={1.5} />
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
      <div className="bg-[#17191C] border border-white/[0.08] rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
                className="h-11 px-6 bg-[#ECEEF0] hover:bg-white disabled:bg-[#202328] disabled:text-[#525760] text-[#111214] font-medium text-sm rounded-lg cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                Проверить
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={() => onComplete(isCorrect)}
              className="h-11 inline-flex items-center gap-2 px-6 bg-[#ECEEF0] hover:bg-white text-[#111214] font-medium text-sm rounded-lg cursor-pointer whitespace-nowrap"
            >
              <span>Далее</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
