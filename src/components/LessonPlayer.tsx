import { useEffect, useMemo, useState } from 'react';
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

  // Snappy keyboard shortcuts (1-4 to pick option, Enter to check / continue) on quiz steps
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
      <div className="min-h-screen app-canvas relative flex items-center justify-center px-5 py-10">
        <VectorBackdrop />
        <ConfettiBurst active />
        <div className="spring-enter relative z-10 w-full max-w-xl bg-[#1B2529] border border-[#9AC0C6]/40 rounded-3xl overflow-hidden glass-panel text-center">
          <div className="relative overflow-hidden bg-gradient-to-b from-[#1A2D34] via-[#1E363E] to-[#17262C] px-6 pt-7 pb-6 text-white border-b border-[#8BB0B6]/30">
            <div className="relative z-10 flex justify-center mb-2">
              <Mascot mood="celebrate" size="lg" />
            </div>

            <div className="relative z-10 flex items-center justify-center gap-2 mb-3">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`w-8 h-8 spring-star-${s} ${
                    s <= stars
                      ? 'text-[#EEF7F7] fill-[#DCEEEF]'
                      : 'text-[#131A1D]/55 fill-[#131A1D]/25'
                  }`}
                />
              ))}
            </div>

            <h1 className="relative z-10 font-display text-2xl sm:text-3xl font-bold mb-1">
              Урок пройден!
            </h1>
            <p className="relative z-10 text-sm text-[#BDD9DC]">
              «{lesson.title}» завершён и сохранён.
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
                  Новые награды:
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
              К дорожке уроков
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen app-canvas relative flex flex-col">
      <VectorBackdrop />

      {/* Segmented Visual Lesson Roadmap Top Bar */}
      <header className="sticky top-0 z-30 bg-[#121A1D]/98 text-white border-b border-[#789FA7]/25">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-3 sm:gap-5">
          <button
            type="button"
            onClick={onExit}
            aria-label="Выйти из урока"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#9AC0C6] hover:bg-[#213036] hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-semibold text-[#EEF7F7] truncate">{lesson.title}</span>
                <span aria-hidden="true" className="hidden sm:inline text-[#5B8088]">·</span>
                <span className="hidden sm:inline text-[#9AC0C6] shrink-0">{stepKindLabel}</span>
              </div>
              <span className="font-mono text-[11px] text-[#9AC0C6] tabular-nums shrink-0">
                {stepPos + 1} / {playableSteps}
              </span>
            </div>

            <div className="flex items-center gap-1.5" role="progressbar" aria-valuenow={stepPos + 1} aria-valuemax={playableSteps}>
              {playableStepsList.map((_, idx) => {
                const done = idx < stepPos;
                const active = idx === stepPos;
                return (
                  <div
                    key={idx}
                    className={`h-2 flex-1 rounded-full transition-colors ${
                      done
                        ? 'bg-[#DCEEEF]'
                        : active
                        ? 'bg-gradient-to-r from-[#789FA7] to-[#BDD9DC]'
                        : 'bg-[#223137]'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
            {combo >= 2 && (
              <span key={combo} className="spring-pop inline-flex items-center gap-1 text-xs font-bold text-[#DCEEEF]">
                <Flame className="w-4 h-4 fill-[#BDD9DC] text-[#DCEEEF]" />
                <span>x{combo}</span>
              </span>
            )}

            <button
              type="button"
              onClick={() => setCheatSheetOpen((v) => !v)}
              className={`min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                cheatSheetOpen
                  ? 'bg-[#DCEEEF] border-[#EEF7F7] text-[#131A1D]'
                  : 'bg-[#1D2A2F] border-[#789FA7]/35 text-[#DCEEEF] hover:bg-[#283B42]'
              }`}
            >
              <BookMarked className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Шпаргалка</span>
            </button>
          </div>
        </div>
      </header>

      {/* Slide-Down Quick Cheat-Sheet Reference Panel */}
      {cheatSheetOpen && (
        <div className="spring-pop relative z-20 bg-[#172328] border-b border-[#8BB0B6]/40 shadow-xl shadow-black/40">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#DCEEEF]">
                <BookMarked className="w-4 h-4 text-[#BDD9DC]" />
                <span>Шпаргалка по уроку · {lesson.title}</span>
              </div>
              <button
                type="button"
                onClick={() => setCheatSheetOpen(false)}
                aria-label="Скрыть шпаргалку"
                className="text-xs font-semibold text-[#9AC0C6] hover:text-white cursor-pointer"
              >
                Скрыть
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="bg-[#12191C] border border-[#789FA7]/25 rounded-2xl p-3.5 space-y-1.5">
                <div className="font-bold text-[#BDD9DC]">Главные правила</div>
                {lesson.theory.map((t, i) => (
                  <p key={i} className="text-[#DCEEEF] leading-relaxed">
                    • {t.takeaway}
                  </p>
                ))}
              </div>

              {activeTipPack && (
                <>
                  <div className="bg-[#12191C] border border-[#789FA7]/25 rounded-2xl p-3.5 space-y-2">
                    <div className="flex items-center gap-1.5 font-bold text-[#BDD9DC]">
                      <Lightbulb className="w-3.5 h-3.5" />
                      <span>{activeTipPack.lifehackTitle}</span>
                    </div>
                    <p className="text-[#C4DFE2] leading-relaxed">{activeTipPack.lifehack}</p>
                    <pre className="bg-[#0B1114] border border-[#5B8088]/30 rounded-xl px-2.5 py-2 font-mono text-[11px] text-[#EEF7F7] overflow-x-auto">
                      <code>{activeTipPack.quickFormula}</code>
                    </pre>
                  </div>

                  <div className="bg-[#12191C] border border-[#789FA7]/25 rounded-2xl p-3.5 space-y-1.5">
                    <div className="flex items-center gap-1.5 font-bold text-[#BDD9DC]">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Частая ошибка</span>
                    </div>
                    <p className="text-[#DCEEEF] leading-relaxed">{activeTipPack.pitfall}</p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Step Area */}
      <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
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

          const codeLines = quiz.codeSnippet ? quiz.codeSnippet.split('\n') : [];

          return (
            <div key={`quiz-${quiz.id}`} className="spring-enter max-w-4xl mx-auto space-y-5">
              <div className="bg-[#172226] border border-[#789FA7]/30 rounded-3xl overflow-hidden glass-panel">
                {/* Clean Editorial Question Header */}
                <div className="relative overflow-hidden px-6 sm:px-8 pt-6 pb-5 border-b border-[#789FA7]/20 bg-[#1B282E]/75">
                  <BannerVectorArt variant="circles" className="absolute -right-8 -top-4 w-52 opacity-35" />
                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9AC0C6] mb-2">
                    <span className="font-semibold text-[#BDD9DC]">
                      Проверка понимания · {lesson.title}
                    </span>
                    <span className="hidden sm:inline text-[#789FA7]">
                      Клавиши 1–{quiz.options.length} и Enter
                    </span>
                  </div>
                  <h2 className="relative z-10 font-display text-xl sm:text-2xl font-bold text-white leading-snug max-w-2xl">
                    {quiz.prompt}
                  </h2>
                </div>

                <div className="p-6 sm:p-8 space-y-6">
                  {quiz.codeSnippet && (
                    <div className="bg-[#0C1215] border border-[#5B8088]/40 rounded-2xl overflow-hidden">
                      <div className="px-4 py-2 bg-[#131C20] border-b border-[#5B8088]/20 font-mono text-[11px] text-[#8BB0B6]">
                        fragment.py
                      </div>
                      <div className="flex overflow-x-auto">
                        <div
                          aria-hidden="true"
                          className="py-3.5 px-3 text-right select-none font-mono text-xs text-[#46646C] leading-6 bg-[#090F12] border-r border-[#5B8088]/20 tabular-nums"
                        >
                          {codeLines.map((_, idx) => (
                            <div key={idx}>{idx + 1}</div>
                          ))}
                        </div>
                        <pre className="p-3.5 text-sm font-mono text-[#EEF7F7] leading-6">
                          <code>{quiz.codeSnippet}</code>
                        </pre>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {quiz.options.map((opt, idx) => {
                      const chosen = selectedOption === idx;
                      let cls =
                        'border-[#789FA7]/25 bg-[#121B1F] hover:bg-[#1E2E34] hover:border-[#BDD9DC]/55 text-[#EEF7F7]';
                      let badgeCls = 'bg-[#1D2B31] border-[#789FA7]/35 text-[#BDD9DC]';
                      if (!quizChecked && chosen) {
                        cls = 'border-[#DCEEEF] bg-[#263E46] text-white ring-2 ring-[#BDD9DC]/30';
                        badgeCls = 'bg-[#DCEEEF] border-[#EEF7F7] text-[#131A1D]';
                      } else if (quizChecked && idx === quiz.correctIndex) {
                        cls = 'border-emerald-400 bg-emerald-950/65 text-emerald-100';
                        badgeCls = 'bg-emerald-400 border-emerald-300 text-[#0F1619]';
                      } else if (quizChecked && chosen && idx !== quiz.correctIndex) {
                        cls = 'border-rose-400 bg-rose-950/65 text-rose-100';
                        badgeCls = 'bg-rose-400 border-rose-300 text-[#0F1619]';
                      }
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={quizChecked}
                          onClick={() => setSelectedOption(idx)}
                          className={`spring-lift min-h-[60px] text-left px-4 py-3.5 rounded-2xl border text-sm sm:text-[15px] font-medium flex items-center gap-3.5 cursor-pointer disabled:cursor-default ${cls}`}
                        >
                          <span
                            className={`w-7 h-7 rounded-xl border font-mono text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${badgeCls}`}
                          >
                            {idx + 1}
                          </span>
                          <span className="leading-snug">{opt}</span>
                        </button>
                      );
                    })}
                  </div>

                  {quizChecked && (
                    <div
                      className={`rounded-2xl p-4 sm:p-5 border ${
                        isCorrect
                          ? 'spring-pop bg-emerald-950/60 border-emerald-400/45 text-emerald-100'
                          : 'spring-nudge bg-rose-950/60 border-rose-400/45 text-rose-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold text-sm mb-1.5">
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
                      <p className="text-sm leading-relaxed opacity-95">{quiz.explanation}</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-[#162024]/90 border border-[#789FA7]/25 rounded-3xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <Mascot
                  mood={mascotMood}
                  size="sm"
                  tone="dark"
                  speech={
                    !quizChecked
                      ? 'Выбери верный вариант ответа. Если нужно — открой «Шпаргалку» сверху.'
                      : isCorrect
                      ? combo >= 2
                        ? `Серия из ${combo} верных ответов подряд!`
                        : 'Отлично, двигаемся дальше.'
                      : 'Запомни это правило — оно пригодится в задачах.'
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
                      Проверить
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => goNext()}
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
        })()}

        {currentStep.kind === 'challenge' && (
          <div key={`challenge-${lesson.challenge.id}`} className="spring-enter space-y-5">
            <div className="relative overflow-hidden bg-gradient-to-r from-[#1D2D32] via-[#2D454C] to-[#3B5962] border border-[#789FA7]/35 text-white rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 glass-panel">
              <BannerVectorArt variant="waves" className="absolute -right-10 -bottom-6 w-48 opacity-45" />
              <div className="relative z-10 flex items-center gap-2 text-xs font-semibold">
                <Code2 className="w-4 h-4 text-[#BDD9DC]" />
                <span>Практика · Напишите решение на Python</span>
              </div>
              {challengeSolved ? (
                <span className="relative z-10 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Тесты пройдены</span>
                </span>
              ) : (
                <span className="relative z-10 inline-flex items-center gap-1.5 text-xs text-[#DCEEEF]">
                  <Lightbulb className="w-3.5 h-3.5" />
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

            <div className="bg-[#162024]/90 border border-[#789FA7]/25 rounded-3xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <Mascot
                mood={challengeSolved ? 'celebrate' : 'thinking'}
                size="sm"
                tone="dark"
                speech={
                  challengeSolved
                    ? 'Все тесты зелёные! Можно завершать урок.'
                    : 'Напиши код и нажми «Проверить решение». Шпаргалка всегда доступна сверху.'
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
          </div>
        )}
      </main>
    </div>
  );
}
