import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  BookMarked,
  CheckCircle2,
  Code2,
  Flame,
  Lightbulb,
  Star,
  X,
  XCircle,
} from 'lucide-react';
import { BADGES } from '../data/curriculum';
import { LESSON_CONFIGS } from '../data/lessonActivities';
import { getLessonBlockTip, LESSON_TIPS } from '../data/lessonTips';
import { InteractiveActivity, Lesson, MascotMood } from '../types';
import { CodeEditorPanel } from './CodeEditorPanel';
import { ConfettiBurst } from './ConfettiBurst';
import { InteractiveStepCard } from './InteractiveStepCard';
import { Mascot } from './Mascot';
import { MascotDialogue } from './MascotDialogue';
import {
  AnimatedNumber,
  EASE_OUT,
  SPRING_GENTLE,
  SPRING_SNAPPY,
  SpotlightCard,
} from './MotionPrimitives';
import { PythonCodeView } from './PythonCodeView';

interface LessonPlayerProps {
  lesson: Lesson;
  savedCode?: string;
  onSaveCode: (challengeId: string, code: string) => void;
  onComplete: (accuracy: number, xpEarned: number) => string[];
  onExit: () => void;
}

type StepItem =
  | { kind: 'theory'; idx: number }
  | { kind: 'activity'; activity: InteractiveActivity }
  | { kind: 'quiz'; idx: number }
  | { kind: 'challenge' }
  | { kind: 'summary' };

function buildLessonSteps(lesson: Lesson): StepItem[] {
  const cfg = LESSON_CONFIGS[lesson.id];
  const result: StepItem[] = [];

  if (cfg?.flow && cfg.flow.length > 0) {
    for (const token of cfg.flow) {
      if (token.startsWith('theory:')) {
        const idx = Number(token.split(':')[1]);
        if (lesson.theory[idx]) result.push({ kind: 'theory', idx });
      } else if (token.startsWith('activity:')) {
        const idx = Number(token.split(':')[1]);
        if (cfg.activities[idx]) result.push({ kind: 'activity', activity: cfg.activities[idx] });
      } else if (token.startsWith('quiz:')) {
        const idx = Number(token.split(':')[1]);
        if (lesson.quizzes[idx]) result.push({ kind: 'quiz', idx });
      } else if (token === 'challenge') {
        result.push({ kind: 'challenge' });
      }
    }
    if (!result.some((s) => s.kind === 'challenge')) {
      result.push({ kind: 'challenge' });
    }
    result.push({ kind: 'summary' });
    return result;
  }

  const maxPairs = Math.max(lesson.theory.length, lesson.quizzes.length);
  for (let i = 0; i < maxPairs; i++) {
    if (i < lesson.theory.length) result.push({ kind: 'theory', idx: i });
    if (i < lesson.quizzes.length) result.push({ kind: 'quiz', idx: i });
  }
  result.push({ kind: 'challenge' });
  result.push({ kind: 'summary' });
  return result;
}

export function LessonPlayer({
  lesson,
  savedCode,
  onSaveCode,
  onComplete,
  onExit,
}: LessonPlayerProps) {
  const cfg = LESSON_CONFIGS[lesson.id];
  const tipPack = LESSON_TIPS[lesson.id];
  const steps = useMemo(() => buildLessonSteps(lesson), [lesson]);

  const [stepPos, setStepPos] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [quizChecked, setQuizChecked] = useState(false);
  const [correctChecks, setCorrectChecks] = useState(0);
  const [totalChecks, setTotalChecks] = useState(0);
  const [combo, setCombo] = useState(0);
  const [challengeSolved, setChallengeSolved] = useState(false);
  const [earnedXp, setEarnedXp] = useState(0);
  const [finalAccuracy, setFinalAccuracy] = useState(100);
  const [newBadges, setNewBadges] = useState<string[]>([]);
  const [cheatSheetOpen, setCheatSheetOpen] = useState(false);

  const currentStep = steps[stepPos];
  const activeTipPack =
    currentStep.kind === 'theory'
      ? getLessonBlockTip(lesson.id, currentStep.idx) ?? tipPack
      : tipPack;
  const playableStepsList = steps.slice(0, -1);
  const playableSteps = playableStepsList.length;

  const stepKindLabel =
    currentStep.kind === 'theory'
      ? 'Теория'
      : currentStep.kind === 'activity'
      ? 'Интерактив'
      : currentStep.kind === 'quiz'
      ? 'Вопрос'
      : currentStep.kind === 'challenge'
      ? 'Код'
      : 'Итог';

  const goNext = (extraCorrect = 0, extraTotal = 0) => {
    const nextCorrect = correctChecks + extraCorrect;
    const nextTotal = totalChecks + extraTotal;
    if (extraTotal > 0) {
      setCorrectChecks(nextCorrect);
      setTotalChecks(nextTotal);
      setCombo((c) => (extraCorrect > 0 ? c + 1 : 0));
    }

    if (stepPos + 1 < steps.length) {
      const nextStep = steps[stepPos + 1];
      if (nextStep.kind === 'summary') {
        const totalEvaluated = nextTotal + 1;
        const score = nextCorrect + (challengeSolved ? 1 : 0);
        const accuracy = Math.round((score / Math.max(1, totalEvaluated)) * 100);
        const bonusXp = accuracy === 100 ? 20 : 0;
        const xpTotal = lesson.xpReward + bonusXp;
        setFinalAccuracy(accuracy);
        setEarnedXp(xpTotal);
        const unlocked = onComplete(accuracy, xpTotal);
        setNewBadges(unlocked);
        setCheatSheetOpen(false);
      }
      setStepPos((p) => p + 1);
      setSelectedOption(null);
      setQuizChecked(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const goPrevTheory = () => {
    if (stepPos > 0 && steps[stepPos - 1].kind === 'theory') {
      setStepPos((p) => p - 1);
      setSelectedOption(null);
      setQuizChecked(false);
    }
  };

  const handleCheckQuiz = () => {
    if (currentStep.kind !== 'quiz' || selectedOption === null) return;
    const quiz = lesson.quizzes[currentStep.idx];
    const ok = selectedOption === quiz.correctIndex;
    setQuizChecked(true);
    setTotalChecks((t) => t + 1);
    if (ok) {
      setCorrectChecks((c) => c + 1);
      setCombo((c) => c + 1);
    } else {
      setCombo(0);
    }
  };

  useEffect(() => {
    if (currentStep.kind !== 'quiz') return;
    const quiz = lesson.quizzes[currentStep.idx];
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!quizChecked && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx < quiz.options.length) {
          setSelectedOption(idx);
        }
      } else if (e.key === 'Enter') {
        if (!quizChecked && selectedOption !== null) {
          e.preventDefault();
          handleCheckQuiz();
        } else if (quizChecked) {
          e.preventDefault();
          goNext();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (currentStep.kind === 'summary') {
    const stars = finalAccuracy >= 95 ? 3 : finalAccuracy >= 70 ? 2 : 1;
    const unlockedBadgeObjs = BADGES.filter((b) => newBadges.includes(b.id));

    return (
      <div className="min-h-screen app-canvas flex items-center justify-center px-5 py-10">
        <ConfettiBurst active />
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.42, ease: EASE_OUT }}
          className="w-full max-w-xl"
        >
          <SpotlightCard className="w-full rounded-2xl overflow-hidden text-center">
            <div className="crt-stage px-6 pt-7 pb-6 border-b border-white/[0.08]">
              <div className="flex justify-center mb-2">
                <Mascot mood="celebrate" size="lg" />
              </div>

              <div className="flex items-center justify-center gap-2.5 mb-3">
                {[1, 2, 3].map((s) => (
                  <motion.div
                    key={s}
                    initial={{ opacity: 0, scale: 0.5, y: 6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ delay: 0.14 + s * 0.08, ...SPRING_GENTLE }}
                  >
                    <Star
                      className={`w-6 h-6 ${
                        s <= stars
                          ? 'text-[#67D5CF] fill-[#67D5CF]'
                          : 'text-white/15 fill-white/5'
                      }`}
                      strokeWidth={1.5}
                    />
                  </motion.div>
                ))}
              </div>

              <h1 className="font-display-hero text-2xl sm:text-3xl text-[#EDF2F5] mb-1.5">
                Урок пройден
              </h1>
              <p className="text-sm text-[#97A3B0]">
                «{lesson.title}» завершён и сохранён
              </p>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-[#0F151B] border border-white/[0.08] rounded-xl py-3.5 px-2">
                  <div className="font-mono text-2xl font-medium text-[#67D5CF] tabular-nums">
                    <AnimatedNumber value={earnedXp} prefix="+" />
                  </div>
                  <div className="text-xs text-[#97A3B0] mt-0.5">Опыт XP</div>
                </div>
                <div className="bg-[#0F151B] border border-white/[0.08] rounded-xl py-3.5 px-2">
                  <div className="font-mono text-2xl font-medium text-[#4CC38A] tabular-nums">
                    <AnimatedNumber value={finalAccuracy} suffix="%" />
                  </div>
                  <div className="text-xs text-[#97A3B0] mt-0.5">Точность</div>
                </div>
                <div className="bg-[#0F151B] border border-white/[0.08] rounded-xl py-3.5 px-2">
                  <div className="font-mono text-2xl font-medium text-[#EDF2F5] tabular-nums">
                    {stars} / 3
                  </div>
                  <div className="text-xs text-[#97A3B0] mt-0.5">Звёзды</div>
                </div>
              </div>

              {unlockedBadgeObjs.length > 0 && (
                <div className="bg-[#0F151B] border border-white/[0.08] rounded-xl p-4 text-left">
                  <div className="text-xs text-[#67D5CF] font-mono mb-1.5">Новые награды</div>
                  <div className="space-y-1">
                    {unlockedBadgeObjs.map((b) => (
                      <div key={b.id} className="text-sm font-medium text-[#EDF2F5]">
                        {b.title} — <span className="font-normal text-[#97A3B0]">{b.description}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <motion.button
                type="button"
                onClick={onExit}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.985 }}
                transition={SPRING_SNAPPY}
                className="btn-tactile w-full h-11 bg-[#EDF2F5] hover:bg-white text-[#0E1217] font-medium text-sm rounded-lg px-6 cursor-pointer"
              >
                К дорожке уроков
              </motion.button>
            </div>
          </SpotlightCard>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen app-canvas flex flex-col">
      {/* Segmented Lesson Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0E1217]/92 backdrop-blur-md text-[#EDF2F5] border-b border-white/[0.08]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-15 flex items-center gap-3 sm:gap-5">
          <button
            type="button"
            onClick={onExit}
            aria-label="Выйти из урока"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#97A3B0] hover:bg-[#1B232C] hover:text-[#EDF2F5] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>

          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-medium text-[#EDF2F5] truncate">{lesson.title}</span>
                <span aria-hidden="true" className="hidden sm:inline text-[#525C68]">·</span>
                <span className="hidden sm:inline text-[#97A3B0] shrink-0">{stepKindLabel}</span>
              </div>
              <span className="font-mono text-[11px] text-[#97A3B0] tabular-nums shrink-0">
                {stepPos + 1} / {playableSteps}
              </span>
            </div>

            <div
              className="flex items-center gap-1"
              role="progressbar"
              aria-valuenow={stepPos + 1}
              aria-valuemax={playableSteps}
            >
              {playableStepsList.map((_, idx) => {
                const done = idx < stepPos;
                const active = idx === stepPos;
                return (
                  <div
                    key={idx}
                    className={`h-1.5 flex-1 rounded-full transition-colors ${
                      done
                        ? 'bg-[#67D5CF]'
                        : active
                        ? 'bg-[#EDF2F5]'
                        : 'bg-[#1B232C]'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
            <AnimatePresence>
              {combo >= 2 && (
                <motion.span
                  key={combo}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={SPRING_SNAPPY}
                  className="inline-flex items-center gap-1 font-mono text-xs text-[#67D5CF]"
                >
                  <Flame className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>x{combo}</span>
                </motion.span>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={() => setCheatSheetOpen((v) => !v)}
              className={`h-9 inline-flex items-center gap-1.5 px-3 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                cheatSheetOpen
                  ? 'bg-[#EDF2F5] border-[#EDF2F5] text-[#0E1217]'
                  : 'bg-[#141A21] border-white/[0.08] text-[#EDF2F5] hover:bg-[#1B232C]'
              }`}
            >
              <BookMarked className="w-4 h-4" strokeWidth={1.5} />
              <span className="hidden sm:inline">Шпаргалка</span>
            </button>
          </div>
        </div>
      </header>

      {/* Slide-Down Quick Cheat-Sheet Reference Panel */}
      <AnimatePresence>
        {cheatSheetOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
            className="overflow-hidden bg-[#10151B] border-b border-white/[0.08]"
          >
            <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-medium text-[#EDF2F5]">
                  <BookMarked className="w-4 h-4 text-[#67D5CF]" strokeWidth={1.5} />
                  <span>Шпаргалка · {lesson.title}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setCheatSheetOpen(false)}
                  aria-label="Скрыть шпаргалку"
                  className="text-xs text-[#97A3B0] hover:text-[#EDF2F5] cursor-pointer"
                >
                  Скрыть
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="bg-[#141A21] border border-white/[0.08] rounded-xl p-3.5 space-y-1.5">
                  <div className="font-medium text-[#EDF2F5]">Главные правила</div>
                  {lesson.theory.map((t, i) => (
                    <p key={i} className="text-[#97A3B0] leading-relaxed">
                      — {t.takeaway}
                    </p>
                  ))}
                </div>

                {activeTipPack && (
                  <>
                    <div className="bg-[#141A21] border border-white/[0.08] rounded-xl p-3.5 space-y-2">
                      <div className="flex items-center gap-1.5 font-medium text-[#EDF2F5]">
                        <Lightbulb className="w-3.5 h-3.5 text-[#67D5CF]" strokeWidth={1.5} />
                        <span>{activeTipPack.lifehackTitle}</span>
                      </div>
                      <p className="text-[#97A3B0] leading-relaxed">{activeTipPack.lifehack}</p>
                      <pre className="bg-[#090C10] border border-white/[0.08] rounded-lg px-2.5 py-2 font-mono text-[11px] text-[#EDF2F5] overflow-x-auto">
                        <code>{activeTipPack.quickFormula}</code>
                      </pre>
                    </div>

                    <div className="bg-[#141A21] border border-white/[0.08] rounded-xl p-3.5 space-y-1.5">
                      <div className="flex items-center gap-1.5 font-medium text-[#EDF2F5]">
                        <AlertTriangle className="w-3.5 h-3.5 text-[#F0BC68]" strokeWidth={1.5} />
                        <span>Частая ошибка</span>
                      </div>
                      <p className="text-[#97A3B0] leading-relaxed">{activeTipPack.pitfall}</p>
                    </div>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Step Area with smooth directional transitions */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={`step-${stepPos}`}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
          >
            {currentStep.kind === 'theory' && (() => {
              const blockDialogue = cfg?.blockDialogues?.[currentStep.idx];
              const blockTip = getLessonBlockTip(lesson.id, currentStep.idx) ?? tipPack;
              return (
                <MascotDialogue
                  key={`theory-${lesson.id}-${currentStep.idx}`}
                  lessonTitle={lesson.title}
                  block={lesson.theory[currentStep.idx]}
                  blockIndex={currentStep.idx}
                  totalBlocks={lesson.theory.length}
                  openingHook={cfg?.openingHook}
                  studentPrompts={blockDialogue?.studentPrompts ?? cfg?.studentPrompts}
                  mascotReactionOnRun={blockDialogue?.mascotReactionOnRun ?? cfg?.mascotReactionOnRun}
                  tipPack={blockTip}
                  canGoPrev={stepPos > 0 && steps[stepPos - 1].kind === 'theory'}
                  onPrev={goPrevTheory}
                  onContinue={() => goNext()}
                />
              );
            })()}

            {currentStep.kind === 'activity' && (
              <InteractiveStepCard
                key={`activity-${currentStep.activity.id}`}
                activity={currentStep.activity}
                lessonTitle={lesson.title}
                tipPack={tipPack}
                onComplete={(ok) => goNext(ok ? 1 : 0, 1)}
              />
            )}

            {currentStep.kind === 'quiz' && (() => {
              const quiz = lesson.quizzes[currentStep.idx];
              const isCorrect = quizChecked && selectedOption === quiz.correctIndex;
              const mascotMood: MascotMood = !quizChecked
                ? 'thinking'
                : isCorrect
                ? 'react'
                : 'encourage';

              return (
                <div key={`quiz-${quiz.id}`} className="max-w-4xl mx-auto space-y-5">
                  <div className="surface-card rounded-2xl overflow-hidden">
                    <div className="px-6 sm:px-8 pt-6 pb-5 border-b border-white/[0.08] bg-[#181F28]">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1.5 max-w-2xl">
                          <h2 className="text-xl sm:text-2xl font-medium tracking-[-0.015em] text-[#EDF2F5] leading-snug">
                            {quiz.prompt}
                          </h2>
                          <div className="text-xs font-mono text-[#67D5CF]">
                            Проверка понимания · {lesson.title}
                          </div>
                        </div>
                        <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#7A8694] shrink-0 pt-1">
                          <kbd className="kbd-cap">1</kbd>
                          <span>–</span>
                          <kbd className="kbd-cap">{quiz.options.length}</kbd>
                          <span>и</span>
                          <kbd className="kbd-cap">Enter</kbd>
                        </span>
                      </div>
                    </div>

                    <div className="p-6 sm:p-8 space-y-6">
                      {quiz.codeSnippet && (
                        <div className="bg-[#090C10] border border-white/[0.08] rounded-xl overflow-hidden">
                          <div className="px-4 py-2 bg-[#10151B] border-b border-white/[0.08] flex items-center justify-between font-mono text-[11px] text-[#7A8694]">
                            <span>fragment.py</span>
                            <span>Python 3</span>
                          </div>
                          <PythonCodeView
                            code={quiz.codeSnippet}
                            showLineNumbers
                            className="text-sm"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {quiz.options.map((opt, idx) => {
                          const chosen = selectedOption === idx;
                          let cls =
                            'border-white/[0.08] bg-[#10151B] hover:bg-[#181F28] hover:border-white/[0.16] text-[#EDF2F5]';
                          let badgeCls = 'bg-[#1B232C] border-white/[0.12] text-[#97A3B0]';
                          if (!quizChecked && chosen) {
                            cls = 'border-[#67D5CF] bg-[#15282C] text-[#EDF2F5]';
                            badgeCls = 'bg-[#67D5CF] border-[#67D5CF] text-[#0E1217]';
                          } else if (quizChecked && idx === quiz.correctIndex) {
                            cls = 'border-[#4CC38A]/60 bg-[#12241D] text-[#D8F3E5]';
                            badgeCls = 'bg-[#4CC38A] border-[#4CC38A] text-[#0E1217]';
                          } else if (quizChecked && chosen && idx !== quiz.correctIndex) {
                            cls = 'border-[#F06469]/60 bg-[#261418] text-[#FADAD9]';
                            badgeCls = 'bg-[#F06469] border-[#F06469] text-[#0E1217]';
                          }
                          return (
                            <motion.button
                              key={idx}
                              type="button"
                              disabled={quizChecked}
                              onClick={() => setSelectedOption(idx)}
                              whileHover={!quizChecked ? { y: -1 } : undefined}
                              whileTap={!quizChecked ? { scale: 0.985 } : undefined}
                              transition={SPRING_SNAPPY}
                              className={`min-h-[56px] text-left px-4 py-3 rounded-xl border text-sm sm:text-[15px] flex items-center gap-3 cursor-pointer disabled:cursor-default transition-colors ${cls}`}
                            >
                              <kbd
                                className={`w-6 h-6 rounded-md border font-mono text-xs flex items-center justify-center shrink-0 ${badgeCls}`}
                              >
                                {idx + 1}
                              </kbd>
                              <span className="leading-snug">{opt}</span>
                            </motion.button>
                          );
                        })}
                      </div>

                      <AnimatePresence>
                        {quizChecked && (
                          <motion.div
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.24, ease: EASE_OUT }}
                            className={`rounded-xl p-4 border ${
                              isCorrect
                                ? 'bg-[#12241D] border-[#4CC38A]/35 text-[#D8F3E5]'
                                : 'bg-[#261418] border-[#F06469]/35 text-[#FADAD9]'
                            }`}
                          >
                            <div className="flex items-center gap-2 font-medium text-sm mb-1">
                              {isCorrect ? (
                                <>
                                  <CheckCircle2 className="w-4 h-4 text-[#4CC38A]" strokeWidth={1.5} />
                                  <span>Верно</span>
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-4 h-4 text-[#F06469]" strokeWidth={1.5} />
                                  <span>Есть ошибка — разберёмся</span>
                                </>
                              )}
                            </div>
                            <p className="text-sm leading-relaxed opacity-90">{quiz.explanation}</p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>

                  <div className="surface-card rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <Mascot
                      mood={mascotMood}
                      size="sm"
                      tone="dark"
                      speech={
                        !quizChecked
                          ? 'Выбери верный вариант. Если нужно, открой шпаргалку сверху.'
                          : isCorrect
                          ? combo >= 2
                            ? `Серия из ${combo} верных ответов подряд.`
                            : 'Верно, двигаемся дальше.'
                          : 'Запомни это правило — оно пригодится в задачах.'
                      }
                    />

                    <div className="flex justify-end shrink-0">
                      {!quizChecked ? (
                        <button
                          type="button"
                          disabled={selectedOption === null}
                          onClick={handleCheckQuiz}
                          className="btn-tactile h-11 px-6 bg-[#EDF2F5] hover:bg-white disabled:bg-[#1B232C] disabled:text-[#525C68] text-[#0E1217] font-medium text-sm rounded-lg cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                        >
                          Проверить
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => goNext()}
                          className="btn-tactile h-11 inline-flex items-center gap-2 px-6 bg-[#EDF2F5] hover:bg-white text-[#0E1217] font-medium text-sm rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          <span>Далее</span>
                          <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {currentStep.kind === 'challenge' && (
              <div key={`challenge-${lesson.challenge.id}`} className="space-y-5">
                <div className="surface-card text-[#EDF2F5] rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#EDF2F5]">
                    <Code2 className="w-4 h-4 text-[#67D5CF]" strokeWidth={1.5} />
                    <span>Практика · Напишите решение на Python</span>
                  </div>
                  {challengeSolved ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4CC38A]">
                      <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                      <span>Тесты пройдены</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#97A3B0]">
                      <Lightbulb className="w-4 h-4" strokeWidth={1.5} />
                      <span>Пройдите проверку, чтобы завершить урок</span>
                    </span>
                  )}
                </div>

                <CodeEditorPanel
                  challenge={lesson.challenge}
                  initialCode={savedCode}
                  onCodeChange={(c) => onSaveCode(lesson.challenge.id, c)}
                  onAllTestsPassed={() => setChallengeSolved(true)}
                />

                <div className="surface-card rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <Mascot
                    mood={challengeSolved ? 'celebrate' : 'thinking'}
                    size="sm"
                    tone="dark"
                    speech={
                      challengeSolved
                        ? 'Все тесты пройдены. Можно завершать урок.'
                        : 'Напиши код и нажми «Проверить решение». Шпаргалка доступна сверху.'
                    }
                  />

                  <button
                    type="button"
                    disabled={!challengeSolved}
                    onClick={() => goNext()}
                    className="btn-tactile h-11 shrink-0 inline-flex items-center justify-center gap-2 px-6 bg-[#EDF2F5] hover:bg-white disabled:bg-[#1B232C] disabled:text-[#525C68] text-[#0E1217] font-medium text-sm rounded-lg cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <span>Завершить урок</span>
                    <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
