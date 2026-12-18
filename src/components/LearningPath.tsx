import React, { useRef, useState } from 'react';
import {
  Check,
  Flame,
  Lock,
  Play,
  Star,
  Trophy,
  Download,
  FileUp,
  RotateCcw,
  Award,
  Sparkles,
  BookOpen,
  GraduationCap,
  Lightbulb,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { ALL_LESSONS, CURRICULUM_MODULES, LEVEL_LABELS } from '../data/curriculum';
import { DAILY_PYTHON_TRICKS } from '../data/lessonTips';
import { MODULE_EXAMS } from '../data/moduleExams';
import { getNextRecommendedLessonId, isLessonUnlocked } from '../data/storage';
import { CurriculumModule, Lesson, StudentAccount } from '../types';
import { Mascot } from './Mascot';
import { BannerVectorArt, VectorPatternVariant } from './VectorShapes';

const RIBBON_TEXTURE = '/assets/aistudio/image_7fed3892.png';

interface LearningPathProps {
  account: StudentAccount;
  onStartLesson: (lesson: Lesson) => void;
  onStartModuleExam: (mod: CurriculumModule) => void;
  onRetakePlacement: () => void;
  onExportSave: () => void;
  onImportSave: (raw: string) => { ok: boolean; message: string };
}

const ACCENT_MAP: Record<
  CurriculumModule['accentColor'],
  {
    headerGrad: string;
    trailBg: string;
    cardBorder: string;
    activeBtn: string;
    activeShadow: string;
    ring: string;
    nodeOutline: string;
    connectorDone: string;
    connectorIdle: string;
    vector: VectorPatternVariant;
  }
> = {
  teal: {
    headerGrad: 'bg-gradient-to-r from-[#1D2F35] via-[#2D4951] to-[#436670]',
    trailBg: 'bg-[#162024] trail-dots',
    cardBorder: 'border-[#789FA7]/35',
    activeBtn: 'bg-[#DCEEEF] hover:bg-white text-[#131A1D]',
    activeShadow: 'shadow-[0_6px_0_0_#6B8E95]',
    ring: 'ring-[#BDD9DC]/45',
    nodeOutline: 'border-[#8BB0B6] text-[#DCEEEF] hover:bg-[#233339]',
    connectorDone: '#9AC0C6',
    connectorIdle: '#33484F',
    vector: 'ribbons',
  },
  blue: {
    headerGrad: 'bg-gradient-to-r from-[#22363C] via-[#36545C] to-[#50757E]',
    trailBg: 'bg-[#182327] trail-dots',
    cardBorder: 'border-[#8BB0B6]/35',
    activeBtn: 'bg-[#DCEEEF] hover:bg-white text-[#131A1D]',
    activeShadow: 'shadow-[0_6px_0_0_#6B8E95]',
    ring: 'ring-[#BDD9DC]/45',
    nodeOutline: 'border-[#9AC0C6] text-[#DCEEEF] hover:bg-[#25363C]',
    connectorDone: '#BDD9DC',
    connectorIdle: '#374E55',
    vector: 'hexagons',
  },
  violet: {
    headerGrad: 'bg-gradient-to-r from-[#1A2A2F] via-[#2C444B] to-[#3E5E66]',
    trailBg: 'bg-[#151F23] trail-dots',
    cardBorder: 'border-[#789FA7]/35',
    activeBtn: 'bg-[#DCEEEF] hover:bg-white text-[#131A1D]',
    activeShadow: 'shadow-[0_6px_0_0_#6B8E95]',
    ring: 'ring-[#BDD9DC]/45',
    nodeOutline: 'border-[#8BB0B6] text-[#DCEEEF] hover:bg-[#223238]',
    connectorDone: '#9AC0C6',
    connectorIdle: '#31454C',
    vector: 'circles',
  },
  emerald: {
    headerGrad: 'bg-gradient-to-r from-[#263C42] via-[#3C5C64] to-[#587E86]',
    trailBg: 'bg-[#172226] trail-dots',
    cardBorder: 'border-[#9AC0C6]/35',
    activeBtn: 'bg-[#DCEEEF] hover:bg-white text-[#131A1D]',
    activeShadow: 'shadow-[0_6px_0_0_#6B8E95]',
    ring: 'ring-[#BDD9DC]/45',
    nodeOutline: 'border-[#9AC0C6] text-[#EEF7F7] hover:bg-[#26383E]',
    connectorDone: '#BDD9DC',
    connectorIdle: '#385057',
    vector: 'waves',
  },
  amber: {
    headerGrad: 'bg-gradient-to-r from-[#1F3338] via-[#345058] to-[#4D727B]',
    trailBg: 'bg-[#162125] trail-dots',
    cardBorder: 'border-[#8BB0B6]/40',
    activeBtn: 'bg-[#DCEEEF] hover:bg-white text-[#131A1D]',
    activeShadow: 'shadow-[0_6px_0_0_#6B8E95]',
    ring: 'ring-[#BDD9DC]/45',
    nodeOutline: 'border-[#9AC0C6] text-[#DCEEEF] hover:bg-[#24353B]',
    connectorDone: '#BDD9DC',
    connectorIdle: '#364D54',
    vector: 'diamonds',
  },
  indigo: {
    headerGrad: 'bg-gradient-to-r from-[#253A40] via-[#3C5B63] to-[#567C85]',
    trailBg: 'bg-[#182428] trail-dots',
    cardBorder: 'border-[#9AC0C6]/35',
    activeBtn: 'bg-[#DCEEEF] hover:bg-white text-[#131A1D]',
    activeShadow: 'shadow-[0_6px_0_0_#6B8E95]',
    ring: 'ring-[#BDD9DC]/45',
    nodeOutline: 'border-[#9AC0C6] text-[#EEF7F7] hover:bg-[#27393F]',
    connectorDone: '#BDD9DC',
    connectorIdle: '#3A5259',
    vector: 'rings',
  },
  rose: {
    headerGrad: 'bg-gradient-to-r from-[#1C2E33] via-[#314D55] to-[#4A6F78]',
    trailBg: 'bg-[#162024] trail-dots',
    cardBorder: 'border-[#8BB0B6]/40',
    activeBtn: 'bg-[#DCEEEF] hover:bg-white text-[#131A1D]',
    activeShadow: 'shadow-[0_6px_0_0_#6B8E95]',
    ring: 'ring-[#BDD9DC]/45',
    nodeOutline: 'border-[#9AC0C6] text-[#DCEEEF] hover:bg-[#24343A]',
    connectorDone: '#BDD9DC',
    connectorIdle: '#364C53',
    vector: 'triangles',
  },
};

const NODE_OFFSETS = [0, -54, 52, -46, 54, 0];

export function LearningPath({
  account,
  onStartLesson,
  onStartModuleExam,
  onRetakePlacement,
  onExportSave,
  onImportSave,
}: LearningPathProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [trickIdx, setTrickIdx] = useState(
    () => new Date().getDate() % DAILY_PYTHON_TRICKS.length
  );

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

  const dailyTrick = DAILY_PYTHON_TRICKS[trickIdx];

  const mascotSpeech =
    completedCount === totalLessons
      ? 'Весь курс пройден! Нажми на меня, если хочешь ещё совет по ЕГЭ.'
      : nextLesson.part === 'python'
      ? `Следующий урок — «${nextLesson.title}». Нажми на меня, чтобы получить лайфхак!`
      : `Переходим к задачам экзамена! Следующий урок — «${nextLesson.title}».`;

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

  let globalLessonCursor = 0;

  const renderModuleCard = (mod: CurriculumModule) => {
    const accent = ACCENT_MAP[mod.accentColor];
    const modCompleted = mod.lessons.filter((l) => Boolean(account.lessonResults[l.id])).length;
    const modAllDone = modCompleted === mod.lessons.length;

    return (
      <section
        key={mod.id}
        className={`rounded-3xl overflow-hidden border ${accent.cardBorder} glass-panel`}
      >
        {/* Module Header */}
        <div
          className={`relative overflow-hidden ${accent.headerGrad} text-white px-5 sm:px-7 py-5 border-b border-[#9AC0C6]/25`}
        >
          <BannerVectorArt
            variant={accent.vector}
            className="absolute -right-6 -bottom-4 w-56 sm:w-64 opacity-75"
          />
          <div className="relative z-10">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
              <span className="text-xs font-semibold text-[#BDD9DC]">{mod.stageLabel}</span>
              <span className="text-xs text-[#EEF7F7] font-mono font-bold tabular-nums">
                {modCompleted} / {mod.lessons.length}
              </span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold leading-snug">
              {mod.order}. {mod.title}
            </h2>
            <p className="text-sm text-[#DCEEEF]/90 mt-1 max-w-xl">{mod.subtitle}</p>
          </div>
        </div>

        {/* Lightweight Winding Trail */}
        <div className={`${accent.trailBg} px-4 sm:px-8 py-8 relative`}>
          <div className="flex flex-col items-center relative">
            {mod.lessons.map((lesson, localIdx) => {
              const lessonIdx = globalLessonCursor++;
              const result = account.lessonResults[lesson.id];
              const unlocked = isLessonUnlocked(account, lessonIdx);
              const isCurrent = lesson.id === nextLessonId;
              const offsetPx = NODE_OFFSETS[lessonIdx % NODE_OFFSETS.length];
              const nextOffsetPx =
                localIdx < mod.lessons.length - 1
                  ? NODE_OFFSETS[(lessonIdx + 1) % NODE_OFFSETS.length]
                  : 0;

              return (
                <div key={lesson.id} className="w-full flex flex-col items-center">
                  <div
                    style={{ transform: `translateX(${offsetPx}px)` }}
                    className="relative z-10 flex flex-col items-center max-w-[260px]"
                  >
                    {isCurrent && (
                      <div className="spring-float-badge mb-2 text-xs font-bold text-[#131A1D] bg-[#DCEEEF] rounded-xl px-3 py-1 shadow-md whitespace-nowrap">
                        Следующий урок
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onStartLesson(lesson)}
                      aria-label={`Урок ${lesson.order}: ${lesson.title}`}
                      className={`group relative w-[80px] h-[80px] rounded-[28px] flex flex-col items-center justify-center focus-visible:outline-none focus-visible:ring-4 ${accent.ring} ${
                        result
                          ? 'bg-emerald-600 hover:bg-emerald-500 hover:-translate-y-1 hover:scale-[1.03] text-white shadow-[0_6px_0_0_#065F46] active:translate-y-1 active:scale-[0.97] active:shadow-[0_2px_0_0_#065F46] cursor-pointer'
                          : isCurrent
                          ? `${accent.activeBtn} ${accent.activeShadow} hover:-translate-y-1 hover:scale-[1.04] active:translate-y-1 active:scale-[0.97] cursor-pointer ring-4 ${accent.ring}`
                          : unlocked
                          ? `bg-[#151F23] border-2 ${accent.nodeOutline} shadow-[0_5px_0_0_rgba(0,0,0,0.4)] hover:-translate-y-1 hover:scale-[1.03] active:translate-y-1 active:scale-[0.97] cursor-pointer`
                          : 'bg-[#12191C] border-2 border-[#2D3E44] text-[#516B73] cursor-not-allowed'
                      }`}
                    >
                      {result ? (
                        <Check className="w-7 h-7 stroke-[2.75]" />
                      ) : unlocked ? (
                        <Play className="w-7 h-7 fill-current ml-0.5" />
                      ) : (
                        <Lock className="w-6 h-6" />
                      )}

                      {result && (
                        <div className="flex items-center gap-0.5 mt-0.5">
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`w-3 h-3 ${
                                s <= result.stars
                                  ? 'text-white fill-white'
                                  : 'text-emerald-950/45'
                              }`}
                            />
                          ))}
                        </div>
                      )}
                    </button>

                    <div className="mt-2.5 text-center">
                      <div className="text-sm font-bold text-[#EEF7F7] leading-snug">
                        {lesson.title}
                      </div>
                      <div className="text-xs text-[#9AC0C6] mt-0.5 tabular-nums">
                        {lesson.egeTag ? `${lesson.egeTag} · ` : `Урок ${lesson.order} · `}
                        {lesson.durationMin} мин
                        {result?.viaPlacement ? ' · Зачтён' : ''}
                      </div>
                    </div>
                  </div>

                  {localIdx < mod.lessons.length - 1 && (
                    <svg
                      width="220"
                      height="54"
                      viewBox="-110 0 220 54"
                      className="overflow-visible -my-1 pointer-events-none"
                      aria-hidden="true"
                    >
                      <path
                        d={`M ${offsetPx} 4 C ${offsetPx} 28, ${nextOffsetPx} 26, ${nextOffsetPx} 50`}
                        fill="none"
                        stroke={result ? accent.connectorDone : accent.connectorIdle}
                        strokeWidth="4.5"
                        strokeLinecap="round"
                        strokeDasharray={result ? undefined : '7 7'}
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
                <div className="mt-6 pt-5 border-t border-[#789FA7]/20 w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                        examPassed
                          ? 'bg-emerald-600 text-white shadow-md'
                          : modAllDone
                          ? 'bg-[#DCEEEF] text-[#131A1D] shadow-md'
                          : 'bg-[#12191C] text-[#9AC0C6] border border-[#789FA7]/30'
                      }`}
                    >
                      {examPassed ? (
                        <ShieldCheck className="w-5 h-5" />
                      ) : (
                        <Trophy className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#EEF7F7]">
                        Контрольный зачёт блока {mod.order}
                      </div>
                      <div className="text-xs text-[#9AC0C6] tabular-nums">
                        {examPassed && examRes ? (
                          <span className="text-emerald-300 font-semibold">
                            Зачёт сдан · {examRes.score}/{examRes.total} ({examRes.bestPercent}%)
                          </span>
                        ) : examRes ? (
                          <span>
                            Лучшая попытка: {examRes.score}/{examRes.total} ({examRes.bestPercent}%) · Нужен порог {exam?.passPercent ?? 80}%
                          </span>
                        ) : modAllDone ? (
                          <span>Все уроки блока пройдены · 5 заданий · +{exam?.xpReward ?? 120} XP</span>
                        ) : (
                          <span>5 заданий по блоку · можно сдать досрочно или после уроков</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {exam && (
                    <button
                      type="button"
                      onClick={() => onStartModuleExam(mod)}
                      className={`min-h-[42px] px-4 py-2 text-xs font-bold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                        examPassed
                          ? 'bg-[#223339] hover:bg-[#2F464E] border border-emerald-400/35 text-emerald-200'
                          : modAllDone
                          ? 'bg-[#DCEEEF] hover:bg-white text-[#131A1D] shadow-md'
                          : 'bg-[#223339] hover:bg-[#30454C] border border-[#8BB0B6]/40 text-[#EEF7F7]'
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>
                        {examPassed
                          ? 'Пересдать'
                          : modAllDone
                          ? 'Сдать зачёт'
                          : 'Пройти зачёт'}
                      </span>
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      </section>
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
        <div className="lg:col-span-8 space-y-8">
          {/* Continue Hero Card */}
          <section className="relative overflow-hidden bg-[#1A282D] text-white border border-[#8BB0B6]/40 rounded-3xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5 glass-panel">
            <img
              src={RIBBON_TEXTURE}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none select-none"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#11191C]/94 via-[#18252A]/82 to-[#273E44]/55 pointer-events-none" />
            <BannerVectorArt
              variant="ribbons"
              className="absolute -right-8 -top-4 w-72 opacity-65"
            />

            <div className="relative z-10 min-w-0">
              <div className="text-xs font-semibold text-[#BDD9DC] mb-1.5 tabular-nums">
                {LEVEL_LABELS[account.placementLevel].title} · Пройдено {completedCount} из {totalLessons} · {overallPct}%
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold leading-snug text-white">
                {completedCount === totalLessons ? 'Курс завершён!' : nextLesson.title}
              </h1>
              <p className="text-sm text-[#DCEEEF] mt-1">{nextLesson.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => onStartLesson(nextLesson)}
              className="spring-lift relative z-10 min-h-[48px] shrink-0 flex items-center justify-center gap-2 bg-[#DCEEEF] hover:bg-white text-[#131A1D] font-bold text-sm rounded-2xl px-6 py-3 whitespace-nowrap cursor-pointer shadow-lg shadow-black/25"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{completedCount === 0 ? 'Начать' : 'Продолжить'}</span>
            </button>
          </section>

          {/* Compact Mobile Stats + Save/Load Bar */}
          <div className="lg:hidden bg-[#1B2529] border border-[#789FA7]/35 rounded-2xl p-4 space-y-3 glass-panel">
            <div className="flex items-center justify-between gap-3 text-sm tabular-nums">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 font-bold text-[#EEF7F7]">
                  <Flame className="w-4 h-4 text-[#BDD9DC] fill-[#BDD9DC]" />
                  <span>{account.streakDays} дн.</span>
                </div>
                <span className="text-[#5B8088]">·</span>
                <div className="flex items-center gap-1 font-bold text-[#DCEEEF]">
                  <Sparkles className="w-4 h-4 text-[#9AC0C6]" />
                  <span>{account.xp} XP</span>
                </div>
              </div>
              <div className="text-[#9AC0C6] text-xs font-semibold">Цель {dailyPct}%</div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#789FA7]/20">
              <button
                type="button"
                onClick={onExportSave}
                className="min-h-[38px] flex items-center justify-center gap-1.5 bg-[#DCEEEF] hover:bg-white text-[#131A1D] text-xs font-bold rounded-xl px-3 py-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Сохранить в файл</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[38px] flex items-center justify-center gap-1.5 bg-[#233339] hover:bg-[#30454C] border border-[#789FA7]/30 text-[#EEF7F7] text-xs font-semibold rounded-xl px-3 py-1.5 cursor-pointer"
              >
                <FileUp className="w-3.5 h-3.5 text-[#BDD9DC]" />
                <span>Загрузить</span>
              </button>
            </div>
          </div>

          {/* ACT 1: PYTHON BASICS */}
          <div className="relative overflow-hidden bg-gradient-to-r from-[#1E3339] via-[#32515A] to-[#4A717B] border border-[#9AC0C6]/40 text-white rounded-3xl px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 glass-panel">
            <BannerVectorArt variant="waves" className="absolute -right-8 -bottom-4 w-64 opacity-70" />
            <div className="relative z-10 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#12191C]/45 border border-[#BDD9DC]/30 flex items-center justify-center shrink-0">
                <BookOpen className="w-6 h-6 text-[#DCEEEF]" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#BDD9DC]">Часть 1 · Модули 1–4</div>
                <h2 className="font-display text-xl font-bold">Основы Python</h2>
                <p className="text-xs sm:text-sm text-[#DCEEEF] mt-0.5">
                  Переменные, условия, циклы, строки, списки и функции.
                </p>
              </div>
            </div>
            <div className="relative z-10 font-mono text-sm font-bold text-[#EEF7F7] whitespace-nowrap tabular-nums">
              {pythonDone} / {pythonLessons.length}
            </div>
          </div>

          <div className="space-y-8">{pythonModules.map(renderModuleCard)}</div>

          {/* ACT 2: EGE TASKS */}
          <div className="relative overflow-hidden bg-gradient-to-r from-[#273E44] via-[#3E6069] to-[#5B838C] border border-[#BDD9DC]/45 text-white rounded-3xl px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 glass-panel">
            <BannerVectorArt variant="triangles" className="absolute -right-8 -bottom-4 w-64 opacity-70" />
            <div className="relative z-10 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#12191C]/45 border border-[#DCEEEF]/35 flex items-center justify-center shrink-0">
                <GraduationCap className="w-6 h-6 text-[#EEF7F7]" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#DCEEEF]">Часть 2 · Модули 5–7</div>
                <h2 className="font-display text-xl font-bold">Задания ЕГЭ по информатике</h2>
                <p className="text-xs sm:text-sm text-[#EEF7F7]/90 mt-0.5">
                  Задачи №2, №5, №8, №12, №14, №15, №16, №17, №23, №24 и №25.
                </p>
              </div>
            </div>
            <div className="relative z-10 font-mono text-sm font-bold text-[#EEF7F7] whitespace-nowrap tabular-nums">
              {egeDone} / {egeLessons.length}
            </div>
          </div>

          <div className="space-y-8">{egeModules.map(renderModuleCard)}</div>
        </div>

        {/* Desktop Right Sidebar */}
        <aside className="hidden lg:flex lg:col-span-4 flex-col gap-5 sticky top-24">
          {/* Freeform Animated Vector Mascot Companion (no square avatar frame!) */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#1A282D] via-[#213339] to-[#192529] border border-[#8BB0B6]/40 rounded-3xl p-5 glass-panel">
            <BannerVectorArt variant="circles" className="absolute -right-12 -bottom-10 w-44 opacity-30" />
            <div className="relative z-10">
              <Mascot
                mood={account.dailyXp >= account.dailyGoal ? 'celebrate' : 'idle'}
                size="md"
                tone="dark"
                roam
                speech={mascotSpeech}
              />
            </div>
          </div>

          {/* Interactive Daily Python Lifehack Card (signature original detail) */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#1B2A2F] to-[#263C42] border border-[#9AC0C6]/35 rounded-3xl p-5 space-y-3 glass-panel">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#DCEEEF]">
                <Lightbulb className="w-4 h-4 text-[#BDD9DC]" />
                <span>Лайфхак Python</span>
              </div>
              <button
                type="button"
                onClick={() => setTrickIdx((i) => (i + 1) % DAILY_PYTHON_TRICKS.length)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#9AC0C6] hover:text-white transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Ещё</span>
              </button>
            </div>
            <div key={trickIdx} className="spring-pop space-y-2.5">
              <div className="text-sm font-bold text-white">{dailyTrick.title}</div>
              <pre className="bg-[#0F1619] border border-[#5B8088]/35 rounded-xl px-3 py-2.5 font-mono text-xs text-[#EEF7F7] overflow-x-auto">
                <code>{dailyTrick.code}</code>
              </pre>
              <p className="text-xs text-[#C4DFE2] leading-relaxed">{dailyTrick.note}</p>
            </div>
          </div>

          {/* Streak & Daily Goal */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#1B2529] via-[#213035] to-[#1A2428] border border-[#8BB0B6]/35 rounded-3xl p-6 space-y-5 glass-panel">
            <BannerVectorArt variant="diamonds" className="absolute -right-12 -top-6 w-40 opacity-30" />
            <h3 className="relative z-10 font-display text-base font-bold text-[#EEF7F7]">
              Прогресс и опыт
            </h3>

            <div className="relative z-10 grid grid-cols-2 gap-4 pb-4 border-b border-[#789FA7]/25">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#BDD9DC] mb-1">
                  <Flame className="w-4 h-4 text-[#DCEEEF] fill-[#BDD9DC]" />
                  <span>Серия дней</span>
                </div>
                <div className="font-display text-2xl font-bold text-white tabular-nums">
                  {account.streakDays}
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#BDD9DC] mb-1">
                  <Award className="w-4 h-4 text-[#DCEEEF]" />
                  <span>Опыт</span>
                </div>
                <div className="font-display text-2xl font-bold text-white tabular-nums">
                  {account.xp} XP
                </div>
              </div>
            </div>

            <div className="relative z-10">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-bold text-[#EEF7F7]">Цель на день</span>
                <span className="font-mono font-semibold text-[#BDD9DC] tabular-nums">
                  {account.dailyXp} / {account.dailyGoal} XP
                </span>
              </div>
              <div className="h-3 bg-[#12191C] rounded-full overflow-hidden border border-[#789FA7]/25">
                <div
                  className="spring-bar h-full bg-gradient-to-r from-[#5B8088] via-[#9AC0C6] to-[#DCEEEF] rounded-full origin-left"
                  style={{ transform: `scaleX(${Math.max(0.04, dailyPct / 100)})` }}
                />
              </div>
            </div>
          </div>

          {/* Two Stages Card */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#19262B] to-[#243940] border border-[#789FA7]/35 text-white rounded-3xl p-6 space-y-4 glass-panel">
            <BannerVectorArt variant="rings" className="absolute -right-10 -bottom-8 w-44 opacity-30" />
            <h3 className="relative z-10 font-display text-base font-bold text-[#EEF7F7]">
              Этапы курса
            </h3>

            <div className="relative z-10">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-[#BDD9DC] font-semibold">1. Основы Python</span>
                <span className="font-mono text-[#DCEEEF] tabular-nums">
                  {pythonDone} / {pythonLessons.length}
                </span>
              </div>
              <div className="h-2.5 bg-[#12191C] rounded-full overflow-hidden">
                <div
                  className="spring-bar h-full bg-gradient-to-r from-[#5B8088] to-[#BDD9DC] rounded-full origin-left"
                  style={{
                    transform: `scaleX(${Math.max(pythonDone > 0 ? 0.05 : 0, pythonDone / pythonLessons.length)})`,
                  }}
                />
              </div>
            </div>

            <div className="relative z-10">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-[#DCEEEF] font-semibold">2. Задания ЕГЭ</span>
                <span className="font-mono text-[#DCEEEF] tabular-nums">
                  {egeDone} / {egeLessons.length}
                </span>
              </div>
              <div className="h-2.5 bg-[#12191C] rounded-full overflow-hidden">
                <div
                  className="spring-bar h-full bg-gradient-to-r from-[#789FA7] to-[#EEF7F7] rounded-full origin-left"
                  style={{
                    transform: `scaleX(${Math.max(egeDone > 0 ? 0.05 : 0, egeDone / egeLessons.length)})`,
                  }}
                />
              </div>
            </div>

            <div className="relative z-10 pt-2 border-t border-[#789FA7]/20 flex items-center justify-between text-xs tabular-nums">
              <span className="text-[#BDD9DC] font-semibold">Контрольные зачёты</span>
              <span className="font-mono font-bold text-white">
                {passedExamsCount} / {CURRICULUM_MODULES.length}
              </span>
            </div>
          </div>

          {/* Save / Restore Card */}
          <div className="bg-[#1B2529] border border-[#789FA7]/35 rounded-3xl p-6 space-y-3 glass-panel">
            <h3 className="font-display text-base font-bold text-[#EEF7F7]">Сохранение</h3>
            <p className="text-xs text-[#9AC0C6] leading-relaxed">
              Прогресс сохраняется в браузере автоматически. Можно также скачать или загрузить файл.
            </p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={onExportSave}
                className="w-full min-h-[42px] flex items-center justify-center gap-2 bg-[#DCEEEF] hover:bg-white text-[#131A1D] text-xs font-bold rounded-xl px-4 py-2.5 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Сохранить в файл</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[42px] flex items-center justify-center gap-2 bg-[#233339] hover:bg-[#30454C] border border-[#789FA7]/30 text-[#EEF7F7] text-xs font-semibold rounded-xl px-4 py-2.5 transition-colors cursor-pointer"
              >
                <FileUp className="w-4 h-4 text-[#BDD9DC]" />
                <span>Загрузить из файла</span>
              </button>
            </div>
            <div className="pt-2 border-t border-[#789FA7]/15">
              <button
                type="button"
                onClick={onRetakePlacement}
                className="inline-flex items-center gap-1.5 text-xs text-[#9AC0C6] hover:text-white font-medium transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Пройти тест уровня заново</span>
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
