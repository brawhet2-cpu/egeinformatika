import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  Bug,
  CheckCircle2,
  Eye,
  Lightbulb,
  Link2,
  ListOrdered,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
  ThumbsUp,
  XCircle,
} from 'lucide-react';
import { LessonTipPack } from '../data/lessonTips';
import { runPython } from '../engine/pythonRunner';
import { InteractiveActivity } from '../types';
import { Mascot } from './Mascot';
import { BannerVectorArt } from './VectorShapes';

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

  const [predictInput, setPredictInput] = useState('');
  const [actualRunOutput, setActualRunOutput] = useState<string | null>(null);
  const [fixedRunOutput, setFixedRunOutput] = useState<{ out: string; err: string | null } | null>(
    null
  );

  const [selectedBugLine, setSelectedBugLine] = useState<number | null>(null);
  const [selectedFixIdx, setSelectedFixIdx] = useState<number | null>(null);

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

  const badgeMeta =
    activity.kind === 'predict'
      ? { icon: Terminal, label: 'Предскажи вывод', vector: 'waves' as const }
      : activity.kind === 'bugfix'
      ? { icon: Bug, label: 'Найди ошибку', vector: 'triangles' as const }
      : activity.kind === 'order'
      ? { icon: ListOrdered, label: 'Собери код', vector: 'hexagons' as const }
      : { icon: Link2, label: 'Соедини пары', vector: 'diamonds' as const };

  const Icon = badgeMeta.icon;

  const contextualHint =
    activity.kind === 'predict'
      ? activity.hint
      : activity.kind === 'bugfix'
      ? `Присмотрись к строке ${activity.bugLineIndex + 1} — именно там нарушается логика или синтаксис.`
      : activity.kind === 'order'
      ? `Первой строкой должна идти: ${activity.correctLines[0]}`
      : 'Начни с самых очевидных выражений — методом исключения оставшиеся пары сразу станут понятны.';

  const handleCheckPredict = () => {
    if (activity.kind !== 'predict') return;
    const norm = (s: string) => s.trim().replace(/\r\n/g, '\n').replace(/\s+/g, ' ');
    const runRes = runPython(activity.code);
    setActualRunOutput(runRes.stdout.trim());
    const ok = norm(predictInput) === norm(activity.expectedOutput);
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

  const handleRunCorrectCode = () => {
    let codeToRun = '';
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
    }
    if (!codeToRun) return;
    const res = runPython(codeToRun, '7\n10\n');
    setFixedRunOutput({ out: res.stdout, err: res.error });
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

  const canCheck =
    activity.kind === 'predict'
      ? predictInput.trim().length > 0
      : activity.kind === 'bugfix'
      ? selectedBugLine !== null && selectedFixIdx !== null
      : activity.kind === 'order'
      ? pickedIds.length === scrambledOrder.length
      : false;

  const mascotSpeech = !checked
    ? activity.kind === 'match'
      ? 'Соедини все пары: сначала кликни слева, потом справа.'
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

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="bg-[#172226] border border-[#789FA7]/30 rounded-3xl overflow-hidden glass-panel">
        {/* Clean Sculptural Editorial Header */}
        <div className="relative overflow-hidden px-6 sm:px-8 pt-6 pb-5 border-b border-[#789FA7]/20 bg-[#1B282E]/75">
          <BannerVectorArt
            variant={badgeMeta.vector}
            className="absolute -right-8 -bottom-4 w-52 opacity-35"
          />
          <div className="relative z-10">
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
                      : 'bg-[#151E22] border-[#789FA7]/35 text-[#BDD9DC] hover:bg-[#233339] hover:text-white'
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
                      : 'bg-[#151E22] border-[#789FA7]/35 text-[#9AC0C6] hover:bg-[#233339] hover:text-white'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Лайфхак</span>
                </button>
              )}
            </div>
          </div>

          {showHint && !checked && (
            <div className="bg-[#223238] border border-[#9AC0C6]/35 rounded-2xl px-4 py-3 text-xs sm:text-sm text-[#EEF7F7] leading-relaxed">
              <span className="font-bold text-[#BDD9DC]">Подсказка: </span>
              {contextualHint}
            </div>
          )}

          {showLifehack && tipPack && (
            <div className="bg-[#1C2C32] border border-[#9AC0C6]/40 rounded-2xl p-4 space-y-2 text-xs sm:text-sm text-[#EEF7F7]">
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
              <pre className="bg-[#0F1619] border border-[#5B8088]/40 rounded-2xl p-4 text-sm font-mono text-[#EEF7F7] overflow-x-auto leading-relaxed">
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
                  className="w-full px-4 py-3 bg-[#131A1D] border border-[#789FA7]/45 rounded-xl font-mono text-sm text-white placeholder-[#5B8088] focus:outline-none focus:ring-2 focus:ring-[#BDD9DC] disabled:opacity-75"
                />
              </div>

              {checked && actualRunOutput !== null && (
                <div className="bg-[#0F1619] border border-[#5B8088]/35 rounded-xl px-4 py-3 font-mono text-xs flex flex-wrap items-center justify-between gap-2">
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
                <div className="bg-[#0F1619] border border-[#5B8088]/40 rounded-2xl overflow-hidden divide-y divide-[#25343A]">
                  {activity.lines.map((line, idx) => {
                    const selected = selectedBugLine === idx;
                    let rowCls = 'hover:bg-[#1B282D] text-[#DCEEEF]';
                    if (!checked && selected) {
                      rowCls = 'bg-[#334950] text-white';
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
                      'border-[#789FA7]/25 bg-[#151E22] hover:bg-[#233339] hover:border-[#BDD9DC]/50 text-[#EEF7F7]';
                    if (!checked && chosen) {
                      cls = 'border-[#DCEEEF] bg-[#2D454C] text-white ring-2 ring-[#BDD9DC]/30';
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
              <div className="bg-[#0F1619] border border-[#5B8088]/40 rounded-2xl p-4 min-h-[140px]">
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
                              ? 'bg-[#233339] border-[#9AC0C6]/40 text-white hover:bg-[#2E424A]'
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
                          className="w-full text-left px-4 py-2.5 bg-[#151E22] hover:bg-[#24343B] border border-[#789FA7]/30 hover:border-[#BDD9DC]/60 rounded-xl font-mono text-xs sm:text-sm text-[#EEF7F7] transition-colors cursor-pointer"
                        >
                          <code className="whitespace-pre">{item.line}</code>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {checked && !isCorrect && (
                <div className="bg-[#0F1619] border border-[#5B8088]/35 rounded-xl p-3.5">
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
                          ? 'bg-[#334950] border-[#DCEEEF] text-white ring-2 ring-[#BDD9DC]/35'
                          : 'bg-[#151E22] border-[#789FA7]/25 text-[#DCEEEF] hover:bg-[#233339]'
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
                          : 'bg-[#151E22] border-[#789FA7]/30 hover:bg-[#25363C] hover:border-[#BDD9DC]/60 text-[#EEF7F7]'
                      }`}
                    >
                      {rightVal}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Feedback Banner + Live Run for Bugfix/Order + Confidence Reactions */}
          {checked && (
            <div className="space-y-3">
              <div
                className={`rounded-2xl p-4 border ${
                  isCorrect
                    ? 'bg-emerald-950/65 border-emerald-400/45 text-emerald-100'
                    : 'bg-rose-950/65 border-rose-400/45 text-rose-100'
                }`}
              >
                <div className="flex items-center justify-between gap-3 mb-1">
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

                  {(activity.kind === 'bugfix' || activity.kind === 'order') && (
                    <button
                      type="button"
                      onClick={handleRunCorrectCode}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#DCEEEF] hover:bg-white text-[#131A1D] text-xs font-bold transition-colors cursor-pointer shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Запустить код</span>
                    </button>
                  )}
                </div>
                <p className="text-sm leading-relaxed opacity-95">{activity.explanation}</p>

                {fixedRunOutput && (
                  <div className="mt-3 bg-[#0F1619] border border-[#5B8088]/35 rounded-xl px-3.5 py-2.5 font-mono text-xs">
                    <span className="text-[#789FA7]">Результат запуска: </span>
                    <span className={fixedRunOutput.err ? 'text-rose-300' : 'text-emerald-300'}>
                      {fixedRunOutput.err || fixedRunOutput.out || '(код выполнился без вывода)'}
                    </span>
                  </div>
                )}
              </div>

              {/* Confidence reaction pills -> functional buttons */}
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
                          : 'bg-[#151E22] border-[#789FA7]/30 text-[#BDD9DC] hover:bg-[#233339] hover:text-white'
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
      <div className="bg-[#162024]/90 border border-[#789FA7]/25 rounded-3xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <Mascot
          mood={
            !checked
              ? 'thinking'
              : confidence === 'hard'
              ? 'encourage'
              : confidence === 'easy' || confidence === 'noted'
              ? 'react'
              : isCorrect
              ? 'celebrate'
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
                onClick={
                  activity.kind === 'predict'
                    ? handleCheckPredict
                    : activity.kind === 'bugfix'
                    ? handleCheckBugfix
                    : handleCheckOrder
                }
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
