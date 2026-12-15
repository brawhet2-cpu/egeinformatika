import { motion } from 'motion/react';
import {
  Check,
  Flame,
  Lock,
  Play,
  Star,
  Trophy,
  Download,
  RotateCcw,
  Award,
  Sparkles,
  BookOpen,
  GraduationCap,
} from 'lucide-react';
import { ALL_LESSONS, CURRICULUM_MODULES, LEVEL_LABELS } from '../data/curriculum';
import { getNextRecommendedLessonId, isLessonUnlocked } from '../data/storage';
import { CurriculumModule, Lesson, StudentAccount } from '../types';
import { Mascot } from './Mascot';
import { BannerVectorArt, VectorPatternVariant } from './VectorShapes';

const RIBBON_TEXTURE = '/assets/aistudio/image_7fed3892.png';

interface LearningPathProps {
  account: StudentAccount;
  onStartLesson: (lesson: Lesson) => void;
  onRetakePlacement: () => void;
  onExportSave: () => void;
  onOpenAccountModal: () => void;
}

/**
 * Distinct tonal variations strictly sampled from the photo's monochrome
 * deep-petrol to luminous sea-glass ramp, each paired with unique vector art.
 */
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
    headerGrad: 'bg-gradient-to-r from-[#1E3136] via-[#2F4B52] to-[#466870]',
    trailBg: 'bg-[#172125]/95 trail-dots',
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
    headerGrad: 'bg-gradient-to-r from-[#23383E] via-[#37555D] to-[#527780]',
    trailBg: 'bg-[#192428]/95 trail-dots',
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
    trailBg: 'bg-[#162024]/95 trail-dots',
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
    headerGrad: 'bg-gradient-to-r from-[#273E44] via-[#3E5E66] to-[#5A8088]',
    trailBg: 'bg-[#182327]/95 trail-dots',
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
    trailBg: 'bg-[#172226]/95 trail-dots',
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
    trailBg: 'bg-[#192529]/95 trail-dots',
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
    trailBg: 'bg-[#172125]/95 trail-dots',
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
  onRetakePlacement,
  onExportSave,
  onOpenAccountModal,
}: LearningPathProps) {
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

  const mascotSpeech =
    completedCount === totalLessons
      ? 'Невероятно! Ты освоил весь Python и прошёл все задания ЕГЭ!'
      : nextLesson.part === 'python'
      ? `Сначала спокойно освоим базу Python: следующий шаг — «${nextLesson.title}» (${nextLesson.durationMin} мин).`
      : `База Python готова — переходим к баллам экзамена! Следующая тема: «${nextLesson.title}».`;

  let globalLessonCursor = 0;

  const renderModuleCard = (mod: CurriculumModule) => {
    const accent = ACCENT_MAP[mod.accentColor];
    const modCompleted = mod.lessons.filter((l) => Boolean(account.lessonResults[l.id])).length;
    const modAllDone = modCompleted === mod.lessons.length;

    return (
      <section
        key={mod.id}
        className={`rounded-3xl overflow-hidden border ${accent.cardBorder} shadow-xl shadow-black/25`}
      >
        {/* Sculptural Sea-Glass Module Banner */}
        <div className={`relative overflow-hidden ${accent.headerGrad} text-white px-5 sm:px-7 py-5 border-b border-[#9AC0C6]/25`}>
          <BannerVectorArt
            variant={accent.vector}
            className="absolute -right-6 -bottom-4 w-56 sm:w-64 opacity-75"
          />
          <div className="relative z-10">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
              <span className="text-xs font-semibold text-[#BDD9DC]">{mod.stageLabel}</span>
              <span className="text-xs text-[#EEF7F7] font-mono font-bold tabular-nums">
                {modCompleted} / {mod.lessons.length} уроков
              </span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold leading-snug">
              {mod.order}. {mod.title}
            </h2>
            <p className="text-sm text-[#DCEEEF]/90 mt-1 max-w-xl">{mod.subtitle}</p>
          </div>
        </div>

        {/* Deep Tinted Winding Stepping-Stone Trail */}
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
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: '-40px' }}
                    transition={{ duration: 0.25 }}
                    style={{ transform: `translateX(${offsetPx}px)` }}
                    className="relative z-10 flex flex-col items-center max-w-[260px]"
                  >
                    {isCurrent && (
                      <motion.div
                        animate={{ y: [0, -4, 0] }}
                        transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
                        className="mb-2 text-xs font-bold text-[#131A1D] bg-[#DCEEEF] rounded-xl px-3 py-1 shadow-md whitespace-nowrap"
                      >
                        Ваш следующий шаг
                      </motion.div>
                    )}

                    <button
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onStartLesson(lesson)}
                      aria-label={`Урок ${lesson.order}: ${lesson.title}`}
                      className={`group relative w-[78px] h-[78px] rounded-[26px] flex flex-col items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-4 ${accent.ring} ${
                        result
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-[0_6px_0_0_#065F46] active:translate-y-1 active:shadow-[0_2px_0_0_#065F46] cursor-pointer'
                          : isCurrent
                          ? `${accent.activeBtn} ${accent.activeShadow} active:translate-y-1 cursor-pointer ring-4 ${accent.ring}`
                          : unlocked
                          ? `bg-[#151F23] border-2 ${accent.nodeOutline} shadow-[0_5px_0_0_rgba(0,0,0,0.4)] active:translate-y-1 cursor-pointer`
                          : 'bg-[#12191C]/85 border-2 border-[#2D3E44] text-[#516B73] cursor-not-allowed'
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
                        {lesson.durationMin} мин · +{lesson.xpReward} XP
                        {result?.viaPlacement ? ' · Зачтён' : ''}
                      </div>
                    </div>
                  </motion.div>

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

            {/* Module Milestone Row */}
            <div className="mt-6 pt-4 border-t border-[#789FA7]/20 w-full flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    modAllDone
                      ? 'bg-[#DCEEEF] text-[#131A1D] shadow-md'
                      : 'bg-[#12191C] text-[#5B8088] border border-[#789FA7]/25'
                  }`}
                >
                  <Trophy className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#EEF7F7]">
                    Рубеж модуля {mod.order}
                  </div>
                  <div className="text-xs text-[#9AC0C6]">
                    {modAllDone
                      ? 'Модуль завершён — награда открыта'
                      : 'Закройте все уроки модуля, чтобы открыть рубеж'}
                  </div>
                </div>
              </div>
              <span
                className={`text-xs font-bold whitespace-nowrap ${
                  modAllDone ? 'text-emerald-300' : 'text-[#8BB0B6]'
                }`}
              >
                {modAllDone ? 'Закрыт' : 'В пути'}
              </span>
            </div>
          </div>
        </div>
      </section>
    );
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Winding Lesson Path */}
        <div className="lg:col-span-8 space-y-8">
          {/* Sculptural Sea-Glass Continue Hero Card */}
          <section className="relative overflow-hidden bg-[#1A282D] text-white border border-[#8BB0B6]/40 rounded-3xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-2xl shadow-black/35">
            <img
              src={RIBBON_TEXTURE}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none select-none"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#12191C]/92 via-[#19262B]/82 to-[#273E44]/60 pointer-events-none" />
            <BannerVectorArt
              variant="ribbons"
              className="absolute -right-8 -top-4 w-72 opacity-65"
            />

            <div className="relative z-10 min-w-0">
              <div className="text-xs font-semibold text-[#BDD9DC] mb-1.5 tabular-nums">
                {LEVEL_LABELS[account.placementLevel].title} · Пройдено {completedCount} из {totalLessons} ({overallPct}%)
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold leading-snug text-white">
                {completedCount === totalLessons ? 'Весь курс успешно завершён!' : nextLesson.title}
              </h1>
              <p className="text-sm text-[#DCEEEF] mt-1">{nextLesson.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => onStartLesson(nextLesson)}
              className="relative z-10 min-h-[48px] shrink-0 flex items-center justify-center gap-2 bg-[#DCEEEF] hover:bg-white active:scale-[0.98] text-[#131A1D] font-bold text-sm rounded-2xl px-6 py-3 transition-all whitespace-nowrap cursor-pointer shadow-lg shadow-black/25"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{completedCount === 0 ? 'Начать с теории' : 'Продолжить'}</span>
            </button>
          </section>

          {/* Compact Mobile Progress Bar */}
          <div className="lg:hidden bg-[#1B2529]/95 border border-[#789FA7]/35 rounded-2xl p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-sm tabular-nums">
              <div className="flex items-center gap-1 font-bold text-[#EEF7F7]">
                <Flame className="w-4 h-4 text-[#BDD9DC] fill-[#BDD9DC]" />
                <span>{account.streakDays} дн.</span>
              </div>
              <span className="text-[#5B8088]">·</span>
              <div className="flex items-center gap-1 font-bold text-[#DCEEEF]">
                <Sparkles className="w-4 h-4 text-[#9AC0C6]" />
                <span>{account.xp} XP</span>
              </div>
              <span className="text-[#5B8088]">·</span>
              <div className="text-[#9AC0C6] text-xs font-semibold">Цель {dailyPct}%</div>
            </div>
            <button
              type="button"
              onClick={onExportSave}
              className="text-xs font-bold text-[#DCEEEF] hover:text-white flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Сохранить</span>
            </button>
          </div>

          {/* ACT 1 HEADER: PYTHON BASICS FIRST */}
          <div className="relative overflow-hidden bg-gradient-to-r from-[#1E3339] via-[#32515A] to-[#4A717B] border border-[#9AC0C6]/40 text-white rounded-3xl px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl shadow-black/25">
            <BannerVectorArt variant="waves" className="absolute -right-8 -bottom-4 w-64 opacity-70" />
            <div className="relative z-10 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#12191C]/45 border border-[#BDD9DC]/30 flex items-center justify-center shrink-0">
                <BookOpen className="w-6 h-6 text-[#DCEEEF]" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#BDD9DC]">
                  Часть 1 · Модули 1–4
                </div>
                <h2 className="font-display text-xl font-bold">
                  Изучаем язык Python с нуля
                </h2>
                <p className="text-xs sm:text-sm text-[#DCEEEF] mt-0.5">
                  Живые диалоги с Пайтиком и разные форматы практики — осваиваем базу без перегруза.
                </p>
              </div>
            </div>
            <div className="relative z-10 font-mono text-sm font-bold text-[#EEF7F7] whitespace-nowrap tabular-nums">
              {pythonDone} / {pythonLessons.length} ур.
            </div>
          </div>

          <div className="space-y-8">{pythonModules.map(renderModuleCard)}</div>

          {/* ACT 2 HEADER: EGE INFORMATICS FOCUS */}
          <div className="relative overflow-hidden bg-gradient-to-r from-[#273E44] via-[#3E6069] to-[#5B838C] border border-[#BDD9DC]/45 text-white rounded-3xl px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl shadow-black/25">
            <BannerVectorArt variant="triangles" className="absolute -right-8 -bottom-4 w-64 opacity-70" />
            <div className="relative z-10 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#12191C]/45 border border-[#DCEEEF]/35 flex items-center justify-center shrink-0">
                <GraduationCap className="w-6 h-6 text-[#EEF7F7]" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#DCEEEF]">
                  Часть 2 · Модули 5–7
                </div>
                <h2 className="font-display text-xl font-bold">
                  Упор на задания ЕГЭ по информатике
                </h2>
                <p className="text-xs sm:text-sm text-[#EEF7F7]/90 mt-0.5">
                  Применяем знания Python к реальным экзаменационным задачам №2, №5, №8, №12, №14, №15, №16, №17, №23, №24 и №25.
                </p>
              </div>
            </div>
            <div className="relative z-10 font-mono text-sm font-bold text-[#EEF7F7] whitespace-nowrap tabular-nums">
              {egeDone} / {egeLessons.length} ур.
            </div>
          </div>

          <div className="space-y-8">{egeModules.map(renderModuleCard)}</div>
        </div>

        {/* Desktop Monochrome Sea-Glass Sticky Right Sidebar */}
        <aside className="hidden lg:flex lg:col-span-4 flex-col gap-5 sticky top-24">
          {/* Mascot Companion Card */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#1C2A2F] to-[#263A40] border border-[#789FA7]/35 rounded-3xl p-5 shadow-xl shadow-black/25">
            <BannerVectorArt variant="circles" className="absolute -right-12 -bottom-10 w-44 opacity-35" />
            <div className="relative z-10">
              <Mascot
                mood={account.dailyXp >= account.dailyGoal ? 'celebrate' : 'idle'}
                size="md"
                tone="dark"
                speech={mascotSpeech}
              />
            </div>
          </div>

          {/* Streak & Daily Goal Card */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#1B2529] via-[#213035] to-[#1A2428] border border-[#8BB0B6]/35 rounded-3xl p-6 space-y-5 shadow-xl shadow-black/25">
            <BannerVectorArt variant="diamonds" className="absolute -right-12 -top-6 w-40 opacity-30" />
            <div className="relative z-10 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#EEF7F7]">Ритм и опыт</h3>
              <span className="text-xs font-mono font-semibold text-[#9AC0C6] tabular-nums">
                {account.accessCode}
              </span>
            </div>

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
                  <span>Опыт (XP)</span>
                </div>
                <div className="font-display text-2xl font-bold text-white tabular-nums">
                  {account.xp}
                </div>
              </div>
            </div>

            <div className="relative z-10">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-bold text-[#EEF7F7]">Дневная цель</span>
                <span className="font-mono font-semibold text-[#BDD9DC] tabular-nums">
                  {account.dailyXp} / {account.dailyGoal} XP
                </span>
              </div>
              <div className="h-3 bg-[#12191C] rounded-full overflow-hidden border border-[#789FA7]/25">
                <div
                  className="h-full bg-gradient-to-r from-[#5B8088] via-[#9AC0C6] to-[#DCEEEF] rounded-full transition-transform duration-300 origin-left"
                  style={{ transform: `scaleX(${Math.max(0.04, dailyPct / 100)})` }}
                />
              </div>
            </div>
          </div>

          {/* Two-Stage Sea-Glass Progress Card */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#19262B] to-[#243940] border border-[#789FA7]/35 text-white rounded-3xl p-6 space-y-4 shadow-xl shadow-black/25">
            <BannerVectorArt variant="rings" className="absolute -right-10 -bottom-8 w-44 opacity-30" />
            <h3 className="relative z-10 font-display text-base font-bold text-[#EEF7F7]">
              Два этапа подготовки
            </h3>

            <div className="relative z-10">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-[#BDD9DC] font-semibold">1. Теория Python</span>
                <span className="font-mono text-[#DCEEEF] tabular-nums">
                  {pythonDone} / {pythonLessons.length}
                </span>
              </div>
              <div className="h-2.5 bg-[#12191C] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#5B8088] to-[#BDD9DC] rounded-full transition-transform duration-300 origin-left"
                  style={{
                    transform: `scaleX(${Math.max(pythonDone > 0 ? 0.05 : 0, pythonDone / pythonLessons.length)})`,
                  }}
                />
              </div>
            </div>

            <div className="relative z-10">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-[#DCEEEF] font-semibold">2. Практикум ЕГЭ</span>
                <span className="font-mono text-[#DCEEEF] tabular-nums">
                  {egeDone} / {egeLessons.length}
                </span>
              </div>
              <div className="h-2.5 bg-[#12191C] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#789FA7] to-[#EEF7F7] rounded-full transition-transform duration-300 origin-left"
                  style={{
                    transform: `scaleX(${Math.max(egeDone > 0 ? 0.05 : 0, egeDone / egeLessons.length)})`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Local Save Card */}
          <div className="bg-[#1B2529]/95 border border-[#789FA7]/35 rounded-3xl p-6 space-y-3 shadow-xl shadow-black/25">
            <h3 className="font-display text-base font-bold text-[#EEF7F7]">Локальное сохранение</h3>
            <p className="text-xs text-[#9AC0C6] leading-relaxed">
              Скачайте файл сохранения (.json), чтобы перенести прогресс между компьютером и телефоном.
            </p>
            <button
              type="button"
              onClick={onExportSave}
              className="w-full min-h-[42px] flex items-center justify-center gap-2 bg-[#DCEEEF] hover:bg-white text-[#131A1D] text-xs font-bold rounded-xl px-4 py-2.5 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Скачать сохранение (.json)</span>
            </button>
            <div className="flex items-center justify-between pt-2 text-xs">
              <button
                type="button"
                onClick={onRetakePlacement}
                className="inline-flex items-center gap-1.5 text-[#9AC0C6] hover:text-white font-medium transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Диагностика заново</span>
              </button>
              <button
                type="button"
                onClick={onOpenAccountModal}
                className="font-bold text-[#DCEEEF] hover:text-white transition-colors cursor-pointer"
              >
                Группа
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
