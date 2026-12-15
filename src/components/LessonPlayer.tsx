import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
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
import { InteractiveActivity, Lesson, MascotMood } from '../types';
import { CodeEditorPanel } from './CodeEditorPanel';
import { ConfettiBurst } from './ConfettiBurst';
import { InteractiveStepCard } from './InteractiveStepCard';
import { Mascot } from './Mascot';
import { MascotDialogue } from './MascotDialogue';
import { BannerVectorArt, VectorBackdrop } from './VectorShapes';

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

  // Fallback interleaving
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

  const currentStep = steps[stepPos];
  const playableSteps = steps.length - 1;
  const progressPct = Math.min(100, Math.round((stepPos / playableSteps) * 100));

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
      }
      setStepPos((p) => p + 1);
      setSelectedOption(null);
      setQuizChecked(false);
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

  const getContinueLabelAfterTheory = (): string => {
    const next = steps[stepPos + 1];
    if (!next) return 'Дальше';
    if (next.kind === 'activity') {
      if (next.activity.kind === 'predict') return 'К проверке: предскажи вывод';
      if (next.activity.kind === 'bugfix') return 'К практике: найди баг';
      if (next.activity.kind === 'order') return 'К практике: собери код';
      return 'К практике: соедини пары';
    }
    if (next.kind === 'quiz') return 'К быстрой проверке';
    if (next.kind === 'challenge') return 'К написанию кода';
    return 'Дальше';
  };

  if (currentStep.kind === 'summary') {
    const stars = finalAccuracy >= 95 ? 3 : finalAccuracy >= 70 ? 2 : 1;
    const unlockedBadgeObjs = BADGES.filter((b) => newBadges.includes(b.id));

    return (
      <div className="min-h-screen app-canvas relative flex items-center justify-center px-5 py-10">
        <VectorBackdrop />
        <ConfettiBurst active />
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 w-full max-w-xl bg-[#1B2529]/95 border border-[#9AC0C6]/40 rounded-3xl overflow-hidden shadow-2xl shadow-black/45 text-center"
        >
          <div className="relative overflow-hidden bg-gradient-to-br from-[#21363D] via-[#34545D] to-[#466D76] px-6 pt-8 pb-6 text-white border-b border-[#9AC0C6]/30">
            <BannerVectorArt variant="rings" className="absolute -right-8 -top-4 w-64 opacity-70" />
            <div className="relative z-10 flex justify-center mb-4">
              <Mascot mood="celebrate" size="lg" />
            </div>

            <div className="relative z-10 flex items-center justify-center gap-2 mb-3">
              {[1, 2, 3].map((s) => (
                <motion.div
                  key={s}
                  initial={{ scale: 0, rotate: -20 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ delay: 0.15 * s, type: 'spring', stiffness: 320, damping: 18 }}
                >
                  <Star
                    className={`w-9 h-9 ${
                      s <= stars
                        ? 'text-[#EEF7F7] fill-[#DCEEEF]'
                        : 'text-[#131A1D]/55 fill-[#131A1D]/25'
                    }`}
                  />
                </motion.div>
              ))}
            </div>

            <h1 className="relative z-10 font-display text-2xl sm:text-3xl font-bold mb-1">
              Урок пройден!
            </h1>
            <p className="relative z-10 text-sm text-[#DCEEEF]">
              «{lesson.title}» освоен и сохранён в вашем профиле.
            </p>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-[#233339] border border-[#789FA7]/35 rounded-2xl py-3.5 px-2">
                <div className="font-display text-2xl font-bold text-[#EEF7F7] tabular-nums">
                  +{earnedXp}
                </div>
                <div className="text-xs text-[#9AC0C6] mt-0.5 font-medium">Опыт XP</div>
              </div>
              <div className="bg-[#233339] border border-[#789FA7]/35 rounded-2xl py-3.5 px-2">
                <div className="font-display text-2xl font-bold text-emerald-300 tabular-nums">
                  {finalAccuracy}%
                </div>
                <div className="text-xs text-[#9AC0C6] mt-0.5 font-medium">Точность</div>
              </div>
              <div className="bg-[#233339] border border-[#789FA7]/35 rounded-2xl py-3.5 px-2">
                <div className="font-display text-2xl font-bold text-[#DCEEEF] tabular-nums">
                  {stars} / 3
                </div>
                <div className="text-xs text-[#9AC0C6] mt-0.5 font-medium">Звёзды</div>
              </div>
            </div>

            {unlockedBadgeObjs.length > 0 && (
              <div className="bg-[#233339] border border-[#9AC0C6]/40 rounded-2xl p-4 text-left">
                <div className="text-xs font-semibold text-[#BDD9DC] mb-1.5">
                  Получены новые награды:
                </div>
                <div className="space-y-1">
                  {unlockedBadgeObjs.map((b) => (
                    <div key={b.id} className="text-sm font-semibold text-white">
                      {b.title} — <span className="font-normal text-[#C4DFE2]">{b.description}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onExit}
              className="w-full min-h-[48px] bg-[#DCEEEF] hover:bg-white text-[#131A1D] font-bold text-sm rounded-2xl px-6 py-3 transition-colors cursor-pointer"
            >
              Вернуться на дорожку
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen app-canvas relative flex flex-col">
      <VectorBackdrop />

      {/* Deep Petrol Progress Top Bar */}
      <header className="sticky top-0 z-30 bg-[#131A1D]/95 backdrop-blur-md text-white border-b border-[#789FA7]/25">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center gap-4">
          <button
            type="button"
            onClick={onExit}
            aria-label="Выйти из урока"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#9AC0C6] hover:bg-[#233339] hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex-1 h-3 bg-[#223035] rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#5B8088] via-[#9AC0C6] to-[#DCEEEF] rounded-full transition-transform duration-300 origin-left"
              style={{ transform: `scaleX(${Math.max(0.06, progressPct / 100)})` }}
            />
          </div>

          <div className="flex items-center gap-3 text-xs font-semibold shrink-0 tabular-nums">
            {combo >= 2 && (
              <span className="inline-flex items-center gap-1 text-[#DCEEEF]">
                <Flame className="w-4 h-4 fill-[#BDD9DC] text-[#DCEEEF]" />
                <span>x{combo}</span>
              </span>
            )}
            <span className="text-[#9AC0C6]">
              Шаг {stepPos + 1} из {playableSteps}
            </span>
          </div>
        </div>
      </header>

      {/* Main Step Area */}
      <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <AnimatePresence mode="wait">
          {currentStep.kind === 'theory' && (
            <motion.div
              key={`theory-${currentStep.idx}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
            >
              <MascotDialogue
                lessonTitle={lesson.title}
                block={lesson.theory[currentStep.idx]}
                blockIndex={currentStep.idx}
                totalBlocks={lesson.theory.length}
                openingHook={cfg?.openingHook}
                studentPrompts={cfg?.studentPrompts}
                mascotReactionOnRun={cfg?.mascotReactionOnRun}
                formatLabel={cfg?.formatLabel}
                canGoPrev={stepPos > 0 && steps[stepPos - 1].kind === 'theory'}
                onPrev={goPrevTheory}
                onContinue={() => goNext()}
                continueLabel={getContinueLabelAfterTheory()}
              />
            </motion.div>
          )}

          {currentStep.kind === 'activity' && (
            <motion.div
              key={`activity-${currentStep.activity.id}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
            >
              <InteractiveStepCard
                activity={currentStep.activity}
                lessonTitle={lesson.title}
                onComplete={(ok) => goNext(ok ? 1 : 0, 1)}
              />
            </motion.div>
          )}

          {currentStep.kind === 'quiz' && (() => {
            const quiz = lesson.quizzes[currentStep.idx];
            const isCorrect = quizChecked && selectedOption === quiz.correctIndex;
            const mascotMood: MascotMood = !quizChecked
              ? 'thinking'
              : isCorrect
              ? 'celebrate'
              : 'idle';

            return (
              <motion.div
                key={`quiz-${quiz.id}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
                className="max-w-3xl mx-auto space-y-5"
              >
                <div className="bg-[#1B2529]/95 border border-[#789FA7]/35 rounded-3xl overflow-hidden shadow-2xl shadow-black/35">
                  <div className="relative overflow-hidden bg-gradient-to-r from-[#213339] via-[#324C54] to-[#44646D] px-6 sm:px-8 py-5 text-white border-b border-[#9AC0C6]/25">
                    <BannerVectorArt variant="circles" className="absolute -right-6 -top-2 w-56 opacity-65" />
                    <div className="relative z-10">
                      <div className="text-xs font-semibold text-[#BDD9DC] mb-1">
                        Быстрый вопрос · {lesson.title}
                      </div>
                      <h2 className="font-display text-lg sm:text-xl font-bold leading-snug">
                        {quiz.prompt}
                      </h2>
                    </div>
                  </div>

                  <div className="p-6 sm:p-8">
                    {quiz.codeSnippet && (
                      <pre className="bg-[#0F1619] text-[#EEF7F7] border border-[#5B8088]/35 rounded-2xl p-4 text-sm font-mono overflow-x-auto mb-6 leading-relaxed">
                        <code>{quiz.codeSnippet}</code>
                      </pre>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                      {quiz.options.map((opt, idx) => {
                        const chosen = selectedOption === idx;
                        let cls =
                          'border-[#789FA7]/25 bg-[#151E22] hover:bg-[#233339] hover:border-[#BDD9DC]/55 text-[#EEF7F7]';
                        if (!quizChecked && chosen) {
                          cls = 'border-[#DCEEEF] bg-[#2D454C] text-white ring-2 ring-[#BDD9DC]/30';
                        } else if (quizChecked && idx === quiz.correctIndex) {
                          cls = 'border-emerald-400 bg-emerald-950/65 text-emerald-100';
                        } else if (quizChecked && chosen && idx !== quiz.correctIndex) {
                          cls = 'border-rose-400 bg-rose-950/65 text-rose-100';
                        }
                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={quizChecked}
                            onClick={() => setSelectedOption(idx)}
                            className={`min-h-[54px] text-left px-4 py-3 rounded-2xl border text-sm font-medium transition-all flex items-center gap-3 cursor-pointer disabled:cursor-default ${cls}`}
                          >
                            <span className="w-6 h-6 rounded-lg bg-[#223035] border border-[#789FA7]/35 text-[#BDD9DC] font-mono text-xs font-semibold flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <span className="leading-snug">{opt}</span>
                          </button>
                        );
                      })}
                    </div>

                    {quizChecked && (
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
                              <span>Не совсем — разберёмся почему</span>
                            </>
                          )}
                        </div>
                        <p className="text-sm leading-relaxed opacity-95">{quiz.explanation}</p>
                      </motion.div>
                    )}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <Mascot
                    mood={mascotMood}
                    size="sm"
                    tone="dark"
                    speech={
                      !quizChecked
                        ? 'Закрепим теорию! Выбери верный вариант ответа.'
                        : isCorrect
                        ? combo >= 2
                          ? `Серия из ${combo} верных ответов подряд! Так держать!`
                          : 'Точно! Идём к следующему шагу.'
                        : 'Ошибки помогают запомнить правило надолго. Запомни этот нюанс!'
                    }
                  />

                  <div className="flex justify-end shrink-0">
                    {!quizChecked ? (
                      <button
                        type="button"
                        disabled={selectedOption === null}
                        onClick={handleCheckQuiz}
                        className="min-h-[48px] px-7 py-3 bg-[#DCEEEF] hover:bg-white disabled:bg-[#25343A] disabled:text-[#5B8088] text-[#131A1D] font-bold text-sm rounded-2xl transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                      >
                        Проверить ответ
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => goNext()}
                        className="min-h-[48px] flex items-center gap-2 px-7 py-3 bg-[#DCEEEF] hover:bg-white text-[#131A1D] font-bold text-sm rounded-2xl transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>Дальше</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })()}

          {currentStep.kind === 'challenge' && (
            <motion.div
              key={`challenge-${lesson.challenge.id}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              <div className="relative overflow-hidden bg-gradient-to-r from-[#1D2D32] via-[#2D454C] to-[#3B5962] border border-[#789FA7]/35 text-white rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <BannerVectorArt variant="waves" className="absolute -right-10 -bottom-6 w-48 opacity-45" />
                <div className="relative z-10 flex items-center gap-2 text-xs font-semibold">
                  <Code2 className="w-4 h-4 text-[#BDD9DC]" />
                  <span>Финальная практика урока · Напишите код Python</span>
                </div>
                {challengeSolved ? (
                  <span className="relative z-10 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Все тесты пройдены</span>
                  </span>
                ) : (
                  <span className="relative z-10 inline-flex items-center gap-1.5 text-xs text-[#DCEEEF]">
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>Пройдите автотесты, чтобы завершить урок</span>
                  </span>
                )}
              </div>

              <CodeEditorPanel
                challenge={lesson.challenge}
                initialCode={savedCode}
                onCodeChange={(c) => onSaveCode(lesson.challenge.id, c)}
                onAllTestsPassed={() => setChallengeSolved(true)}
              />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                <Mascot
                  mood={challengeSolved ? 'celebrate' : 'thinking'}
                  size="sm"
                  tone="dark"
                  speech={
                    challengeSolved
                      ? 'Все автотесты зелёные! Жми «Завершить урок» и забирай награду!'
                      : 'Напиши код и нажми «Проверить решение». Если застрял — открой подсказку.'
                  }
                />

                <button
                  type="button"
                  disabled={!challengeSolved}
                  onClick={() => goNext()}
                  className="min-h-[48px] shrink-0 flex items-center justify-center gap-2 px-7 py-3 bg-[#DCEEEF] hover:bg-white disabled:bg-[#25343A] disabled:text-[#5B8088] text-[#131A1D] font-bold text-sm rounded-2xl transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <span>Завершить урок</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
