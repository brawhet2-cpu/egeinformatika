import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Bug,
  CheckCircle2,
  Eye,
  Lightbulb,
  Link2,
  ListOrdered,
  RotateCcw,
  Terminal,
  XCircle,
} from 'lucide-react';
import { runPython } from '../engine/pythonRunner';
import { InteractiveActivity } from '../types';
import { Mascot } from './Mascot';
import { BannerVectorArt } from './VectorShapes';

interface InteractiveStepCardProps {
  activity: InteractiveActivity;
  lessonTitle: string;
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
  // Ensure order differs from original when length > 1
  if (copy.length > 1 && copy.every((item, idx) => item === arr[idx])) {
    [copy[0], copy[1]] = [copy[1], copy[0]];
  }
  return copy;
}

export function InteractiveStepCard({
  activity,
  lessonTitle,
  onComplete,
}: InteractiveStepCardProps) {
  // Shared completion state
  const [checked, setChecked] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [showHint, setShowHint] = useState(false);

  // Predict state
  const [predictInput, setPredictInput] = useState('');
  const [actualRunOutput, setActualRunOutput] = useState<string | null>(null);

  // Bugfix state
  const [selectedBugLine, setSelectedBugLine] = useState<number | null>(null);
  const [selectedFixIdx, setSelectedFixIdx] = useState<number | null>(null);

  // Order state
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

  // Match state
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
      ? { icon: Terminal, label: 'Предскажи вывод Python', vector: 'waves' as const }
      : activity.kind === 'bugfix'
      ? { icon: Bug, label: 'Охота на баг', vector: 'triangles' as const }
      : activity.kind === 'order'
      ? { icon: ListOrdered, label: 'Собери алгоритм по порядку', vector: 'hexagons' as const }
      : { icon: Link2, label: 'Соедини пары', vector: 'diamonds' as const };

  const Icon = badgeMeta.icon;

  // --- Handlers per mechanic ---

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

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="bg-[#1B2529]/95 border border-[#789FA7]/35 rounded-3xl overflow-hidden shadow-2xl shadow-black/35">
        {/* Header */}
        <div className="relative overflow-hidden bg-gradient-to-r from-[#213339] via-[#324C54] to-[#44646D] px-6 sm:px-8 py-5 text-white border-b border-[#9AC0C6]/25">
          <BannerVectorArt
            variant={badgeMeta.vector}
            className="absolute -right-6 -bottom-4 w-56 opacity-65"
          />
          <div className="relative z-10">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#BDD9DC] mb-1">
              <Icon className="w-4 h-4" />
              <span>
                {badgeMeta.label} · {lessonTitle}
              </span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold leading-snug">
              {activity.title}
            </h2>
          </div>
        </div>

        {/* Activity Body */}
        <div className="p-6 sm:p-8 space-y-5">
          <p className="text-sm sm:text-base text-[#DCEEEF] leading-relaxed">{activity.prompt}</p>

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
                  Что напечатает Python? Введите точный результат:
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
                  placeholder="Например: 42"
                  className="w-full px-4 py-3 bg-[#131A1D] border border-[#789FA7]/45 rounded-xl font-mono text-sm text-white placeholder-[#5B8088] focus:outline-none focus:ring-2 focus:ring-[#BDD9DC] disabled:opacity-75"
                />
              </div>

              {!checked && (
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9AC0C6] hover:text-white cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>{showHint ? 'Скрыть подсказку' : 'Нужна подсказка?'}</span>
                </button>
              )}

              {showHint && !checked && (
                <div className="bg-[#233339] border border-[#789FA7]/35 rounded-xl px-4 py-3 text-xs text-[#DCEEEF]">
                  {activity.hint}
                </div>
              )}

              {checked && actualRunOutput !== null && (
                <div className="bg-[#0F1619] border border-[#5B8088]/35 rounded-xl px-4 py-3 font-mono text-xs">
                  <span className="text-[#789FA7]">Фактический вывод Python: </span>
                  <span className="text-emerald-300 font-semibold">{actualRunOutput}</span>
                </div>
              )}
            </div>
          )}

          {/* 2. BUGFIX (CLICK BROKEN LINE + CHOOSE FIX) */}
          {activity.kind === 'bugfix' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-[#9AC0C6] mb-2">
                  Шаг 1. Нажмите на строку, в которой допущена ошибка:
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
                  Шаг 2. Выберите правильную замену для этой строки:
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
                        className={`w-full text-left px-4 py-3 rounded-xl border font-mono text-xs sm:text-sm transition-all cursor-pointer disabled:cursor-default ${cls}`}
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
              {/* Target assembly zone */}
              <div className="bg-[#0F1619] border border-[#5B8088]/40 rounded-2xl p-4 min-h-[140px]">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-semibold text-[#9AC0C6]">
                    Ваш собранный скрипт ({pickedIds.length} / {scrambledOrder.length})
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
                    Нажимайте на блоки кода ниже в правильной последовательности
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

              {/* Available scrambled pool */}
              {!checked && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#9AC0C6]">Доступные строки:</div>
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
                    <span>Правильный порядок строк:</span>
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
                      className={`w-full text-left px-4 py-3 rounded-xl border text-xs sm:text-sm font-mono font-semibold transition-all cursor-pointer disabled:cursor-default ${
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
                <div className="text-xs font-semibold text-[#9AC0C6]">2. Соедините со значением:</div>
                {shuffledRights.map((rightVal) => {
                  const used = Object.values(matchedMap).includes(rightVal);
                  const isFlashingWrong = wrongFlash === rightVal;
                  return (
                    <button
                      key={rightVal}
                      type="button"
                      disabled={used || checked || activeLeftIdx === null}
                      onClick={() => handleMatchRightClick(rightVal)}
                      className={`w-full text-left px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium transition-all cursor-pointer disabled:cursor-default ${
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

          {/* Feedback Banner (STRICTLY emerald for correct, rose for incorrect) */}
          {checked && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className={`rounded-2xl p-4 border ${
                isCorrect
                  ? 'bg-emerald-950/65 border-emerald-400/45 text-emerald-100'
                  : 'bg-rose-950/65 border-rose-400/45 text-rose-100'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-sm mb-1">
                {isCorrect ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                    <span>Верно! Отличная работа</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-rose-300" />
                    <span>Есть неточность — посмотрим разбор</span>
                  </>
                )}
              </div>
              <p className="text-sm leading-relaxed opacity-95">{activity.explanation}</p>
            </motion.div>
          )}
        </div>
      </div>

      {/* Bottom Mascot Reaction + Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <Mascot
          mood={!checked ? 'thinking' : isCorrect ? 'celebrate' : 'idle'}
          size="sm"
          tone="dark"
          speech={
            !checked
              ? activity.kind === 'match'
                ? 'Соедини все пары без ошибок — кликай сначала слева, потом справа!'
                : 'Не торопись, проверь логику и жми «Проверить».'
              : isCorrect
              ? 'Блестяще! Ты не просто запомнил теорию, а применил её в деле.'
              : 'Ничего страшного — теперь эта деталь точно не поймает тебя на экзамене!'
          }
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
              <span>Дальше</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
