import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Clock,
  Download,
  FileUp,
  Flame,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Star,
  Terminal,
  Trophy,
} from 'lucide-react';
import { ALL_LESSONS, CURRICULUM_MODULES, LEVEL_LABELS } from '../data/curriculum';
import { DAILY_PYTHON_TRICKS } from '../data/lessonTips';
import { MODULE_EXAMS } from '../data/moduleExams';
import { getNextRecommendedLessonId, isLessonUnlocked } from '../data/storage';
import { runPython } from '../engine/pythonRunner';
import { CurriculumModule, Lesson, StudentAccount } from '../types';
import { Mascot } from './Mascot';
import {
  AnimatedNumber,
  EASE_OUT,
  FadeRise,
  SPRING_SNAPPY,
  ScrollReveal,
  SpotlightCard,
} from './MotionPrimitives';
import { PythonCodeView } from './PythonCodeView';

interface LearningPathProps {
  account: StudentAccount;
  onStartLesson: (lesson: Lesson) => void;
  onStartModuleExam: (mod: CurriculumModule) => void;
  onRetakePlacement: () => void;
  onExportSave: () => void;
  onImportSave: (raw: string) => { ok: boolean; message: string };
}

type PathPartFilter = 'all' | 'python' | 'ege';

const NODE_OFFSETS = [0, -56, 56, -46, 56, 0];

function ProgressRing({
  percent,
  size = 56,
  stroke = 4,
  color = '#67D5CF',
}: {
  percent: number;
  size?: number;
  stroke?: number;
  color?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(237, 242, 245, 0.08)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.72, ease: EASE_OUT }}
        />
      </svg>
      <span className="absolute font-mono text-[11px] font-medium text-[#EDF2F5] tabular-nums">
        <AnimatedNumber value={clamped} suffix="%" />
      </span>
    </div>
  );
}

export function LearningPath({
  account,
  onStartLesson,
  onStartModuleExam,
  onRetakePlacement,
  onExportSave,
  onImportSave,
}: LearningPathProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [partFilter, setPartFilter] = useState<PathPartFilter>('all');
  const [trickIdx, setTrickIdx] = useState(
    () => new Date().getDate() % DAILY_PYTHON_TRICKS.length
  );
  const [trickOutput, setTrickOutput] = useState<string | null>(null);

  const lessonIndexMap = useMemo(() => {
    const map: Record<string, number> = {};
    ALL_LESSONS.forEach((l, idx) => {
      map[l.id] = idx;
    });
    return map;
  }, []);

  const completedCount = Object.keys(account.lessonResults).length;
  const totalLessons = ALL_LESSONS.length;
  const overallPct = Math.round((completedCount / totalLessons) * 100);
  const dailyPct = Math.min(100, Math.round((account.dailyXp / account.dailyGoal) * 100));
  const nextLessonId = getNextRecommendedLessonId(account);
  const nextLesson = ALL_LESSONS.find((l) => l.id === nextLessonId) || ALL_LESSONS[0];

  const pythonModules = CURRICULUM_MODULES.filter((m) => m.part === 'python');
  const egeModules = CURRICULUM_MODULES.filter((m) => m.part === 'ege');

  const pythonLessons = pythonModules.flatMap((m) => m.lessons);
  const egeLessons = egeModules.flatMap((m) => m.lessons);
  const pythonDone = pythonLessons.filter((l) => Boolean(account.lessonResults[l.id])).length;
  const egeDone = egeLessons.filter((l) => Boolean(account.lessonResults[l.id])).length;
  const passedExamsCount = CURRICULUM_MODULES.filter(
    (m) => account.examResults?.[m.id]?.passed
  ).length;
  const totalStars = Object.values(account.lessonResults).reduce((s, r) => s + r.stars, 0);

  const dailyTrick = DAILY_PYTHON_TRICKS[trickIdx];
  const nextPreviewCode = nextLesson.theory[0]?.code
    .split('\n')
    .slice(0, 2)
    .join('\n');

  const mascotSpeech =
    completedCount === totalLessons
      ? 'Весь курс пройден. Нажми на меня, чтобы получить совет по ЕГЭ.'
      : nextLesson.part === 'python'
      ? `Следующий урок — «${nextLesson.title}». Нажми на меня для короткой подсказки.`
      : `Переходим к заданиям экзамена. Следующий урок — «${nextLesson.title}».`;

  const handleNextTrick = () => {
    setTrickIdx((i) => (i + 1) % DAILY_PYTHON_TRICKS.length);
    setTrickOutput(null);
  };

  const handleRunTrick = () => {
    const res = runPython(dailyTrick.code);
    setTrickOutput(res.error ? `Ошибка: ${res.error}` : res.stdout || '(выполнено без вывода)');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      onImportSave(text);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const weekDays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const todayJsDay = new Date().getDay();
  const todayIdx = todayJsDay === 0 ? 6 : todayJsDay - 1;
  const activeStreak = Math.min(7, account.streakDays);

  const renderModuleCard = (mod: CurriculumModule) => {
    const modCompleted = mod.lessons.filter((l) => Boolean(account.lessonResults[l.id])).length;
    const modAllDone = modCompleted === mod.lessons.length;
    const isEgePart = mod.part === 'ege';
    const accentHex = isEgePart ? '#F0BC68' : '#67D5CF';

    return (
      <ScrollReveal key={mod.id}>
        <section className="surface-card rounded-2xl overflow-hidden">
          {/* Machined Module Header with Index Stamp & Per-Lesson Progress Ticks */}
          <div className="px-5 sm:px-6 py-4 border-b border-white/[0.08] bg-[#181F28]">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div
                  className="w-10 h-10 rounded-xl bg-[#0F151B] border border-white/[0.09] flex items-center justify-center font-mono text-sm font-medium shrink-0 tabular-nums"
                  style={{ color: accentHex }}
                >
                  {String(mod.order).padStart(2, '0')}
                </div>
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-medium tracking-[-0.015em] text-[#EDF2F5] leading-snug">
                    {mod.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#97A3B0] mt-0.5">
                    <span>{mod.stageLabel}</span>
                    <span aria-hidden="true" className="text-[#525C68]">·</span>
                    <span className="font-mono tabular-nums" style={{ color: accentHex }}>
                      {modCompleted} / {mod.lessons.length}
                    </span>
                    <span aria-hidden="true" className="hidden sm:inline text-[#525C68]">·</span>
                    <span className="hidden sm:inline text-[#7A8694] truncate max-w-md">
                      {mod.subtitle}
                    </span>
                  </div>
                </div>
              </div>

              {modAllDone && (
                <span className="hidden sm:inline-flex items-center gap-1 text-xs font-mono text-[#4CC38A] shrink-0 pt-0.5">
                  <Check className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>Пройден</span>
                </span>
              )}
            </div>

            {/* Per-lesson completion segments */}
            <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
              {mod.lessons.map((l) => {
                const done = Boolean(account.lessonResults[l.id]);
                const current = l.id === nextLessonId;
                return (
                  <div
                    key={l.id}
                    className="h-1 flex-1 rounded-full transition-colors"
                    style={{
                      backgroundColor: done
                        ? '#4CC38A'
                        : current
                        ? accentHex
                        : 'rgba(237, 242, 245, 0.08)',
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* Drafting Dot-Grid Winding Lesson Trail */}
          <div className="trail-stage px-4 sm:px-8 py-8">
            <div className="flex flex-col items-center">
              {mod.lessons.map((lesson, localIdx) => {
                const lessonIdx = lessonIndexMap[lesson.id] ?? localIdx;
                const result = account.lessonResults[lesson.id];
                const unlocked = isLessonUnlocked(account, lessonIdx);
                const isCurrent = lesson.id === nextLessonId;
                const offsetPx = NODE_OFFSETS[lessonIdx % NODE_OFFSETS.length];
                const nextLessonInMod = mod.lessons[localIdx + 1];
                const nextLessonIdx = nextLessonInMod
                  ? lessonIndexMap[nextLessonInMod.id] ?? lessonIdx + 1
                  : 0;
                const nextOffsetPx =
                  localIdx < mod.lessons.length - 1
                    ? NODE_OFFSETS[nextLessonIdx % NODE_OFFSETS.length]
                    : 0;

                return (
                  <div key={lesson.id} className="w-full flex flex-col items-center">
                    <div
                      style={{ transform: `translateX(${offsetPx}px)` }}
                      className="relative z-10 flex flex-col items-center max-w-[260px] group"
                    >
                      {isCurrent && (
                        <div
                          className="mb-2.5 inline-flex items-center gap-1.5 text-[11px] font-mono bg-[#141A21] border rounded-md px-2.5 py-0.5 whitespace-nowrap shadow-sm"
                          style={{
                            color: accentHex,
                            borderColor: `${accentHex}55`,
                          }}
                        >
                          <span>Следующий урок</span>
                          <span className="text-[#7A8694]">· +{lesson.xpReward} XP</span>
                        </div>
                      )}

                      <div className="relative flex items-center justify-center">
                        {isCurrent && (
                          <svg
                            width="84"
                            height="84"
                            viewBox="0 0 84 84"
                            className="absolute pointer-events-none"
                            aria-hidden="true"
                          >
                            <rect
                              x="3"
                              y="3"
                              width="78"
                              height="78"
                              rx="20"
                              fill="none"
                              stroke={accentHex}
                              strokeOpacity="0.5"
                              strokeWidth="1.25"
                              strokeDasharray="4 4"
                            />
                          </svg>
                        )}

                        <motion.button
                          type="button"
                          disabled={!unlocked}
                          onClick={() => onStartLesson(lesson)}
                          whileHover={unlocked ? { y: -3, scale: 1.03 } : undefined}
                          whileTap={unlocked ? { scale: 0.96 } : undefined}
                          transition={SPRING_SNAPPY}
                          aria-label={`Урок ${lesson.order}: ${lesson.title}`}
                          className={`relative w-16 h-16 rounded-2xl flex flex-col items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67D5CF]/60 ${
                            result
                              ? 'node-station bg-[#12241D] hover:bg-[#173026] border border-[#4CC38A]/45 text-[#4CC38A] cursor-pointer'
                              : isCurrent
                              ? 'node-station-current bg-[#EDF2F5] hover:bg-white text-[#0E1217] cursor-pointer'
                              : unlocked
                              ? 'node-station bg-[#1B232C] hover:bg-[#232D39] border border-white/[0.14] text-[#EDF2F5] cursor-pointer'
                              : 'bg-[#12171D] border border-white/[0.06] text-[#4C5561] cursor-not-allowed'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`absolute top-1.5 left-2 font-mono text-[9px] tabular-nums ${
                              isCurrent
                                ? 'text-[#0E1217]/55'
                                : result
                                ? 'text-[#4CC38A]/70'
                                : unlocked
                                ? 'text-[#7A8694]'
                                : 'text-[#3F4853]'
                            }`}
                          >
                            {String(lesson.order).padStart(2, '0')}
                          </span>

                          {result ? (
                            <Check className="w-5 h-5 mt-1" strokeWidth={2} />
                          ) : unlocked ? (
                            <Play className="w-5 h-5 fill-current ml-0.5 mt-0.5" strokeWidth={1.5} />
                          ) : (
                            <Lock className="w-4 h-4 mt-0.5" strokeWidth={1.5} />
                          )}

                          {result && (
                            <div className="flex items-center gap-0.5 mt-1">
                              {[1, 2, 3].map((s) => (
                                <Star
                                  key={s}
                                  className={`w-2.5 h-2.5 ${
                                    s <= result.stars
                                      ? 'text-[#4CC38A] fill-[#4CC38A]'
                                      : 'text-white/15'
                                  }`}
                                />
                              ))}
                            </div>
                          )}
                        </motion.button>
                      </div>

                      <div className="mt-2.5 text-center">
                        <div
                          className={`text-sm font-medium leading-snug transition-colors ${
                            unlocked
                              ? 'text-[#EDF2F5] group-hover:text-white'
                              : 'text-[#6D7784]'
                          }`}
                        >
                          {lesson.title}
                        </div>
                        <div className="text-xs text-[#7A8694] mt-0.5 font-mono tabular-nums">
                          {lesson.egeTag ? (
                            <span style={{ color: accentHex }}>{lesson.egeTag}</span>
                          ) : (
                            <span>Урок {lesson.order}</span>
                          )}
                          <span> · {lesson.durationMin} мин</span>
                          {result?.viaPlacement ? (
                            <span> · зачтён</span>
                          ) : result ? (
                            <span className="text-[#4CC38A]"> · {result.bestAccuracy}%</span>
                          ) : (
                            <span> · +{lesson.xpReward} XP</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {localIdx < mod.lessons.length - 1 && (
                      <svg
                        width="220"
                        height="52"
                        viewBox="-110 0 220 52"
                        className="overflow-visible -my-0.5 pointer-events-none"
                        aria-hidden="true"
                      >
                        <path
                          d={`M ${offsetPx} 4 C ${offsetPx} 26, ${nextOffsetPx} 26, ${nextOffsetPx} 48`}
                          fill="none"
                          stroke="#090C10"
                          strokeWidth="6"
                          strokeLinecap="round"
                        />
                        <path
                          d={`M ${offsetPx} 4 C ${offsetPx} 26, ${nextOffsetPx} 26, ${nextOffsetPx} 48`}
                          fill="none"
                          stroke={result ? accentHex : '#28323E'}
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeDasharray={result ? undefined : '4 6'}
                        />
                        <circle
                          cx={(offsetPx + nextOffsetPx) / 2}
                          cy={26}
                          r={result ? 2.8 : 2}
                          fill={result ? accentHex : '#28323E'}
                        />
                      </svg>
                    )}
                  </div>
                );
              })}

              {/* Module Control Exam Station */}
              {(() => {
                const exam = MODULE_EXAMS[mod.id];
                const examRes = account.examResults?.[mod.id];
                const examPassed = Boolean(examRes?.passed);
                return (
                  <div className="mt-7 pt-5 border-t border-white/[0.08] w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                          examPassed
                            ? 'bg-[#12241D] border-[#4CC38A]/40 text-[#4CC38A]'
                            : modAllDone
                            ? 'bg-[#15282C] border-[#67D5CF]/45 text-[#67D5CF]'
                            : 'bg-[#141A21] border-white/[0.09] text-[#7A8694]'
                        }`}
                      >
                        {examPassed ? (
                          <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
                        ) : (
                          <Trophy className="w-4 h-4" strokeWidth={1.5} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#EDF2F5]">
                          Контрольный зачёт блока {mod.order}
                        </div>
                        <div className="text-xs text-[#97A3B0] font-mono tabular-nums mt-0.5">
                          {examPassed && examRes ? (
                            <span className="text-[#4CC38A]">
                              Сдан · {examRes.score}/{examRes.total} ({examRes.bestPercent}%)
                            </span>
                          ) : examRes ? (
                            <span>
                              Лучшая попытка: {examRes.score}/{examRes.total} ({examRes.bestPercent}%) · порог {exam?.passPercent ?? 80}%
                            </span>
                          ) : modAllDone ? (
                            <span>Все уроки пройдены · 5 заданий · +{exam?.xpReward ?? 120} XP</span>
                          ) : (
                            <span>5 заданий по блоку · порог {exam?.passPercent ?? 80}%</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {exam && (
                      <motion.button
                        type="button"
                        onClick={() => onStartModuleExam(mod)}
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.98 }}
                        transition={SPRING_SNAPPY}
                        className={`h-9 px-3.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                          modAllDone && !examPassed
                            ? 'btn-tactile bg-[#EDF2F5] hover:bg-white text-[#0E1217]'
                            : 'bg-[#1B232C] hover:bg-[#232D39] border border-white/[0.10] text-[#EDF2F5]'
                        }`}
                      >
                        <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
                        <span>
                          {examPassed
                            ? 'Пересдать'
                            : modAllDone
                            ? 'Сдать зачёт'
                            : 'Пройти зачёт'}
                        </span>
                      </motion.button>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </section>
      </ScrollReveal>
    );
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Winding Lesson Path */}
        <div className="lg:col-span-8 space-y-7">
          {/* Continue Cockpit Card — starts directly with Display H1 */}
          <FadeRise offset={12} duration={0.4}>
            <SpotlightCard as="section" className="rounded-2xl overflow-hidden">
              <div className="p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="min-w-0 space-y-2.5">
                  <h1 className="font-display-hero text-xl sm:text-2xl text-[#EDF2F5] leading-snug">
                    {completedCount === totalLessons ? 'Курс завершён' : nextLesson.title}
                  </h1>
                  <p className="text-sm text-[#97A3B0] max-w-lg leading-relaxed">
                    {nextLesson.subtitle}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#97A3B0] font-mono tabular-nums pt-0.5">
                    <span className="text-[#67D5CF]">
                      {LEVEL_LABELS[account.placementLevel].title}
                    </span>
                    <span aria-hidden="true" className="text-[#525C68]">·</span>
                    <span>
                      {completedCount} из {totalLessons} уроков
                    </span>
                    <span aria-hidden="true" className="text-[#525C68]">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-[#7A8694]" strokeWidth={1.5} />
                      <span>{nextLesson.durationMin} мин</span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <ProgressRing percent={overallPct} size={58} stroke={4} color="#67D5CF" />
                  <motion.button
                    type="button"
                    onClick={() => onStartLesson(nextLesson)}
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.98 }}
                    transition={SPRING_SNAPPY}
                    className="btn-tactile h-11 inline-flex items-center justify-center gap-2 bg-[#EDF2F5] hover:bg-white text-[#0E1217] font-medium text-sm rounded-lg px-5 whitespace-nowrap cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" strokeWidth={1.5} />
                    <span>{completedCount === 0 ? 'Начать' : 'Продолжить'}</span>
                  </motion.button>
                </div>
              </div>

              {/* Live Syntax Preview Strip of Next Lesson + Module Milestone Bar */}
              <div className="px-6 sm:px-7 py-3.5 bg-[#0F151B] border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                {nextPreviewCode && (
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Terminal className="w-3.5 h-3.5 text-[#67D5CF] shrink-0 mt-1" strokeWidth={1.5} />
                    <PythonCodeView
                      code={nextPreviewCode}
                      className="text-xs leading-5 truncate"
                    />
                  </div>
                )}

                <div className="flex items-center gap-1 shrink-0" title="Прогресс по 7 модулям">
                  {CURRICULUM_MODULES.map((m) => {
                    const mDone = m.lessons.filter((l) => Boolean(account.lessonResults[l.id])).length;
                    const ratio = mDone / m.lessons.length;
                    const barColor =
                      ratio === 1
                        ? '#4CC38A'
                        : ratio > 0
                        ? m.part === 'ege'
                          ? '#F0BC68'
                          : '#67D5CF'
                        : 'rgba(237, 242, 245, 0.1)';
                    return (
                      <div
                        key={m.id}
                        className="w-5 h-1.5 rounded-full transition-colors"
                        style={{ backgroundColor: barColor }}
                      />
                    );
                  })}
                </div>
              </div>
            </SpotlightCard>
          </FadeRise>

          {/* Connected Segmented Course-Part Filter (with layoutId spring indicator) */}
          <FadeRise delay={0.08} offset={10}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Раздел программы"
                className="inline-flex items-center p-1 rounded-xl bg-[#10151B] border border-white/[0.08]"
              >
                {(
                  [
                    { id: 'all', label: 'Весь маршрут', count: totalLessons },
                    { id: 'python', label: 'Основы Python', count: pythonLessons.length },
                    { id: 'ege', label: 'Задания ЕГЭ', count: egeLessons.length },
                  ] as const
                ).map((item) => {
                  const active = partFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setPartFilter(item.id)}
                      className={`relative h-8 px-3.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                        active ? 'text-[#EDF2F5]' : 'text-[#8C98A6] hover:text-[#EDF2F5]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="path-part-filter"
                          transition={SPRING_SNAPPY}
                          className="absolute inset-0 rounded-lg bg-[#1D2630] border border-white/[0.11] shadow-sm"
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1.5">
                        <span>{item.label}</span>
                        <span className="font-mono text-[10px] text-[#7A8694] tabular-nums">
                          {item.count}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="text-xs font-mono text-[#7A8694] tabular-nums">
                Зачётов сдано:{' '}
                <span className="text-[#EDF2F5]">
                  {passedExamsCount} / {CURRICULUM_MODULES.length}
                </span>
              </div>
            </div>
          </FadeRise>

          {/* Compact Mobile Stats + Save/Load Bar */}
          <div className="lg:hidden surface-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-3 text-sm tabular-nums">
              <div className="flex items-center gap-3 font-mono text-xs text-[#EDF2F5]">
                <span className="inline-flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-[#F0BC68]" strokeWidth={1.5} />
                  <span>{account.streakDays} дн.</span>
                </span>
                <span className="text-[#525C68]">·</span>
                <span className="text-[#67D5CF]">
                  <AnimatedNumber value={account.xp} suffix=" XP" />
                </span>
              </div>
              <div className="text-[#97A3B0] text-xs font-mono">Цель {dailyPct}%</div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-3 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={onExportSave}
                className="btn-tactile h-9 flex items-center justify-center gap-1.5 bg-[#EDF2F5] hover:bg-white text-[#0E1217] text-xs font-medium rounded-lg px-3 cursor-pointer"
              >
                <Download className="w-4 h-4" strokeWidth={1.5} />
                <span>Сохранить</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-9 flex items-center justify-center gap-1.5 bg-[#1B232C] hover:bg-[#232D39] border border-white/[0.08] text-[#EDF2F5] text-xs font-medium rounded-lg px-3 cursor-pointer"
              >
                <FileUp className="w-4 h-4 text-[#97A3B0]" strokeWidth={1.5} />
                <span>Загрузить</span>
              </button>
            </div>
          </div>

          {/* Filtered Curriculum Acts with smooth AnimatePresence transition */}
          <AnimatePresence mode="wait">
            <motion.div
              key={partFilter}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: EASE_OUT }}
              className="space-y-8"
            >
              {(partFilter === 'all' || partFilter === 'python') && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-end justify-between gap-3 pb-3 border-b border-white/[0.08]">
                    <div>
                      <h2 className="text-xl font-medium tracking-[-0.015em] text-[#EDF2F5]">
                        Основы Python
                      </h2>
                      <p className="text-sm text-[#97A3B0] mt-0.5">
                        Часть 1 · Модули 1–4 · Переменные, условия, циклы, строки, списки и функции
                      </p>
                    </div>
                    <div className="font-mono text-sm text-[#97A3B0] whitespace-nowrap tabular-nums">
                      <span className="text-[#67D5CF]">{pythonDone}</span> / {pythonLessons.length}
                    </div>
                  </div>

                  <div className="space-y-6">{pythonModules.map(renderModuleCard)}</div>
                </div>
              )}

              {(partFilter === 'all' || partFilter === 'ege') && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-end justify-between gap-3 pb-3 border-b border-white/[0.08]">
                    <div>
                      <h2 className="text-xl font-medium tracking-[-0.015em] text-[#EDF2F5]">
                        Задания ЕГЭ по информатике
                      </h2>
                      <p className="text-sm text-[#97A3B0] mt-0.5">
                        Часть 2 · Модули 5–7 · Задачи №2, №5, №8, №12, №14, №15, №16, №17, №23, №24 и №25
                      </p>
                    </div>
                    <div className="font-mono text-sm text-[#97A3B0] whitespace-nowrap tabular-nums">
                      <span className="text-[#F0BC68]">{egeDone}</span> / {egeLessons.length}
                    </div>
                  </div>

                  <div className="space-y-6">{egeModules.map(renderModuleCard)}</div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Desktop Right Sidebar */}
        <aside className="hidden lg:flex lg:col-span-4 flex-col gap-5 sticky top-20">
          {/* Paitik CRT Monitor Showcase */}
          <FadeRise delay={0.08} offset={12}>
            <SpotlightCard className="rounded-2xl overflow-hidden">
              <div className="px-4 py-2.5 bg-[#181F28] border-b border-white/[0.08] flex items-center justify-between text-[11px] font-mono text-[#7A8694]">
                <span>Пайтик</span>
                <span>Нажми для совета</span>
              </div>
              <div className="crt-stage p-5">
                <Mascot
                  mood={account.dailyXp >= account.dailyGoal ? 'celebrate' : 'idle'}
                  size="md"
                  tone="dark"
                  roam
                  speech={mascotSpeech}
                />
              </div>
            </SpotlightCard>
          </FadeRise>

          {/* Interactive Runnable Daily Python Note */}
          <FadeRise delay={0.14} offset={12}>
            <div className="surface-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-medium text-[#EDF2F5]">Приём Python</h3>
                <button
                  type="button"
                  onClick={handleNextTrick}
                  className="inline-flex items-center gap-1.5 text-xs text-[#97A3B0] hover:text-[#EDF2F5] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Другой</span>
                </button>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={trickIdx}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                  className="space-y-2.5"
                >
                  <div className="text-xs font-mono text-[#67D5CF]">{dailyTrick.title}</div>
                  <div className="bg-[#090C10] border border-white/[0.08] rounded-xl overflow-hidden">
                    <div className="px-3 py-1.5 bg-[#10151B] border-b border-white/[0.06] flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[#7A8694]">snippet.py</span>
                      <button
                        type="button"
                        onClick={handleRunTrick}
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-[#67D5CF] hover:text-[#EDF2F5] cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" strokeWidth={1.5} />
                        <span>Запустить</span>
                      </button>
                    </div>
                    <div className="px-3 py-2.5">
                      <PythonCodeView code={dailyTrick.code} className="text-xs leading-5" />
                    </div>
                    <AnimatePresence>
                      {trickOutput !== null && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.2, ease: EASE_OUT }}
                          className="overflow-hidden"
                        >
                          <div className="px-3 py-2 bg-[#070A0D] border-t border-white/[0.06] font-mono text-[11px] text-[#4CC38A] whitespace-pre-wrap">
                            {trickOutput}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                  <p className="text-xs text-[#97A3B0] leading-relaxed">{dailyTrick.note}</p>
                </motion.div>
              </AnimatePresence>
            </div>
          </FadeRise>

          {/* Progress, Daily Goal & 7-Day Activity Rhythm */}
          <FadeRise delay={0.2} offset={12}>
            <div className="surface-card rounded-2xl p-5 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-medium text-[#EDF2F5]">Прогресс</h3>
                  <p className="text-xs text-[#7A8694] font-mono tabular-nums mt-0.5">
                    Цель дня: {account.dailyXp} / {account.dailyGoal} XP
                  </p>
                </div>
                <ProgressRing
                  percent={dailyPct}
                  size={48}
                  stroke={3.5}
                  color={dailyPct >= 100 ? '#4CC38A' : '#67D5CF'}
                />
              </div>

              {/* Key Counters */}
              <div className="grid grid-cols-3 gap-2.5 pb-4 border-b border-white/[0.08] tabular-nums">
                <div className="bg-[#0F151B] border border-white/[0.06] rounded-xl px-3 py-2.5">
                  <div className="text-[11px] text-[#7A8694] mb-0.5">Серия</div>
                  <div className="font-mono text-base font-medium text-[#EDF2F5] inline-flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-[#F0BC68]" strokeWidth={1.5} />
                    <AnimatedNumber value={account.streakDays} />
                  </div>
                </div>
                <div className="bg-[#0F151B] border border-white/[0.06] rounded-xl px-3 py-2.5">
                  <div className="text-[11px] text-[#7A8694] mb-0.5">Опыт</div>
                  <div className="font-mono text-base font-medium text-[#67D5CF]">
                    <AnimatedNumber value={account.xp} />
                  </div>
                </div>
                <div className="bg-[#0F151B] border border-white/[0.06] rounded-xl px-3 py-2.5">
                  <div className="text-[11px] text-[#7A8694] mb-0.5">Звёзды</div>
                  <div className="font-mono text-base font-medium text-[#EDF2F5] inline-flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 text-[#4CC38A] fill-[#4CC38A]" strokeWidth={1.5} />
                    <AnimatedNumber value={totalStars} />
                  </div>
                </div>
              </div>

              {/* 7-Day Streak Rhythm */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-[#97A3B0]">
                  <span>Ритм недели</span>
                  <span className="font-mono text-[#7A8694] tabular-nums">
                    {activeStreak} из 7 дн.
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {weekDays.map((day, i) => {
                    const distBack = (todayIdx - i + 7) % 7;
                    const isToday = i === todayIdx;
                    const isLit =
                      distBack < activeStreak &&
                      (distBack > 0 || account.dailyXp > 0 || activeStreak > 0);
                    return (
                      <div key={day} className="flex flex-col items-center gap-1.5">
                        <div
                          className={`w-full h-6 rounded-md border transition-colors flex items-center justify-center ${
                            isToday
                              ? isLit
                                ? 'bg-[#15282C] border-[#67D5CF] text-[#67D5CF]'
                                : 'bg-[#181F28] border-white/[0.22] text-[#97A3B0]'
                              : isLit
                              ? 'bg-[#12241D] border-[#4CC38A]/35 text-[#4CC38A]'
                              : 'bg-[#0F151B] border-white/[0.06]'
                          }`}
                        >
                          {isLit && <Check className="w-3 h-3" strokeWidth={2} />}
                        </div>
                        <span
                          className={`text-[10px] font-mono ${
                            isToday ? 'text-[#EDF2F5]' : 'text-[#7A8694]'
                          }`}
                        >
                          {day}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Track Breakdown */}
              <div className="pt-4 border-t border-white/[0.08] space-y-3 text-xs">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[#97A3B0]">Основы Python</span>
                    <span className="font-mono text-[#EDF2F5] tabular-nums">
                      {pythonDone} / {pythonLessons.length}
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#090C10] rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-[#67D5CF] rounded-full origin-left"
                      initial={{ scaleX: 0 }}
                      animate={{
                        scaleX: Math.max(pythonDone > 0 ? 0.04 : 0, pythonDone / pythonLessons.length),
                      }}
                      transition={{ duration: 0.65, ease: EASE_OUT }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[#97A3B0]">Задания ЕГЭ</span>
                    <span className="font-mono text-[#EDF2F5] tabular-nums">
                      {egeDone} / {egeLessons.length}
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#090C10] rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-[#F0BC68] rounded-full origin-left"
                      initial={{ scaleX: 0 }}
                      animate={{
                        scaleX: Math.max(egeDone > 0 ? 0.04 : 0, egeDone / egeLessons.length),
                      }}
                      transition={{ duration: 0.65, delay: 0.08, ease: EASE_OUT }}
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between tabular-nums">
                  <span className="text-[#97A3B0]">Контрольные зачёты</span>
                  <span className="font-mono text-[#EDF2F5]">
                    {passedExamsCount} / {CURRICULUM_MODULES.length}
                  </span>
                </div>
              </div>
            </div>
          </FadeRise>

          {/* Save / Restore Card */}
          <FadeRise delay={0.26} offset={12}>
            <div className="surface-card rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-medium text-[#EDF2F5]">Сохранение</h3>
              <p className="text-xs text-[#97A3B0] leading-relaxed">
                Прогресс сохраняется в браузере автоматически. Можно выгрузить или загрузить файл копии.
              </p>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onExportSave}
                  className="btn-tactile w-full h-9 flex items-center justify-center gap-2 bg-[#EDF2F5] hover:bg-white text-[#0E1217] text-xs font-medium rounded-lg px-4 cursor-pointer"
                >
                  <Download className="w-4 h-4" strokeWidth={1.5} />
                  <span>Сохранить в файл</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-9 flex items-center justify-center gap-2 bg-[#1B232C] hover:bg-[#232D39] border border-white/[0.08] text-[#EDF2F5] text-xs font-medium rounded-lg px-4 cursor-pointer"
                >
                  <FileUp className="w-4 h-4 text-[#97A3B0]" strokeWidth={1.5} />
                  <span>Загрузить из файла</span>
                </button>
              </div>
              <div className="pt-2 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={onRetakePlacement}
                  className="inline-flex items-center gap-1.5 text-xs text-[#97A3B0] hover:text-[#EDF2F5] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Пройти тест уровня заново</span>
                </button>
              </div>
            </div>
          </FadeRise>
        </aside>
      </div>
    </div>
  );
}
