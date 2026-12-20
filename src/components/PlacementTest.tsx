import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { LEVEL_LABELS, PLACEMENT_QUESTIONS } from '../data/curriculum';
import { PlacementLevel } from '../types';
import { ConfettiBurst } from './ConfettiBurst';
import { Mascot } from './Mascot';
import { EASE_OUT, SPRING_SNAPPY, SpotlightCard } from './MotionPrimitives';
import { PythonCodeView } from './PythonCodeView';

interface PlacementTestProps {
  studentName: string;
  onFinish: (level: PlacementLevel, score: number, skipAutoCredit: boolean) => void;
  onSkipToBeginner: () => void;
}

export function PlacementTest({ studentName, onFinish, onSkipToBeginner }: PlacementTestProps) {
  const [step, setStep] = useState<'intro' | 'quiz' | 'result'>('intro');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [weightedScore, setWeightedScore] = useState(0);

  const q = PLACEMENT_QUESTIONS[currentIdx];
  const progressPct = Math.round(((currentIdx + (confirmed ? 1 : 0)) / PLACEMENT_QUESTIONS.length) * 100);

  const computedLevel: PlacementLevel =
    correctCount >= 6 && weightedScore >= 11 ? 3 : correctCount >= 3 && weightedScore >= 5 ? 2 : 1;

  const handleConfirm = () => {
    if (selectedIdx === null) return;
    setConfirmed(true);
    if (selectedIdx === q.correctIndex) {
      setCorrectCount((c) => c + 1);
      setWeightedScore((s) => s + q.levelWeight);
    }
  };

  const handleNext = () => {
    if (currentIdx + 1 < PLACEMENT_QUESTIONS.length) {
      setCurrentIdx((i) => i + 1);
      setSelectedIdx(null);
      setConfirmed(false);
    } else {
      setStep('result');
    }
  };

  if (step === 'intro') {
    return (
      <div className="min-h-screen app-canvas flex items-center justify-center px-5 py-10">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE_OUT }}
          className="w-full max-w-2xl"
        >
          <SpotlightCard className="w-full rounded-2xl overflow-hidden">
            <div className="bg-[#181F28] p-6 sm:p-8 border-b border-white/[0.08]">
              <h1 className="font-display-hero text-2xl sm:text-3xl text-[#EDF2F5] leading-snug">
                Привет, {studentName}. Определим ваш уровень Python
              </h1>
              <p className="text-xs font-mono text-[#67D5CF] mt-2">
                Тест уровня · 7 коротких вопросов
              </p>
            </div>

            <div className="p-6 sm:p-8">
              <p className="text-[#97A3B0] text-sm sm:text-[15px] leading-relaxed mb-6">
                Короткий тест подберёт подходящий старт: с основ Python или сразу с продвинутых тем и заданий ЕГЭ.
              </p>

              <Mascot
                mood="thinking"
                size="md"
                tone="mist"
                speech="Если начинаешь с нуля — нажми «Начать с 1-го урока», и мы сразу перейдём к первому занятию."
                className="mb-8"
              />

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => setStep('quiz')}
                  className="btn-tactile min-h-[46px] flex-1 flex items-center justify-center gap-2 bg-[#EDF2F5] hover:bg-white text-[#0E1217] font-medium text-sm rounded-lg px-6 py-3 transition-colors cursor-pointer"
                >
                  <span>Пройти тест</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={onSkipToBeginner}
                  className="min-h-[46px] px-5 py-3 text-sm font-medium text-[#EDF2F5] bg-[#1B232C] hover:bg-[#232D39] border border-white/[0.08] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Начать с 1-го урока
                </button>
              </div>
            </div>
          </SpotlightCard>
        </motion.div>
      </div>
    );
  }

  if (step === 'result') {
    const info = LEVEL_LABELS[computedLevel];
    return (
      <div className="min-h-screen app-canvas flex items-center justify-center px-5 py-10">
        <ConfettiBurst active />
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.42, ease: EASE_OUT }}
          className="w-full max-w-2xl"
        >
          <SpotlightCard className="w-full rounded-2xl overflow-hidden">
            <div className="crt-stage p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6 border-b border-white/[0.08]">
              <div className="shrink-0">
                <Mascot mood="celebrate" size="lg" />
              </div>
              <div className="text-center sm:text-left">
                <h1 className="font-display-hero text-2xl sm:text-3xl text-[#EDF2F5] mb-1.5">
                  {info.title}
                </h1>
                <div className="text-xs font-mono text-[#67D5CF] mb-2 tabular-nums">
                  Верно {correctCount} из {PLACEMENT_QUESTIONS.length} · +40 XP
                </div>
                <p className="text-sm sm:text-[15px] text-[#97A3B0] leading-relaxed">{info.summary}</p>
              </div>
            </div>

            <div className="p-6 sm:p-8">
              <div className="bg-[#0F151B] border border-white/[0.08] rounded-xl px-4 py-3.5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                <span className="text-[#97A3B0]">Рекомендуемый старт</span>
                <span className="font-medium text-[#EDF2F5]">{info.startModule}</span>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => onFinish(computedLevel, correctCount, false)}
                  className="btn-tactile min-h-[46px] flex-1 flex items-center justify-center gap-2 bg-[#EDF2F5] hover:bg-white text-[#0E1217] font-medium text-sm rounded-lg px-6 py-3 transition-colors cursor-pointer"
                >
                  <span>К дорожке уроков</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </button>
                {computedLevel > 1 && (
                  <button
                    type="button"
                    onClick={() => onFinish(computedLevel, correctCount, true)}
                    className="min-h-[46px] flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium text-[#EDF2F5] bg-[#1B232C] hover:bg-[#232D39] border border-white/[0.08] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" strokeWidth={1.5} />
                    <span>Начать с 1-го урока</span>
                  </button>
                )}
              </div>
            </div>
          </SpotlightCard>
        </motion.div>
      </div>
    );
  }

  const isCorrect = confirmed && selectedIdx === q.correctIndex;

  return (
    <div className="min-h-screen app-canvas flex flex-col">
      <div className="w-full bg-[#0E1217]/92 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-3xl mx-auto px-5 h-14 flex items-center gap-4">
          <div className="flex-1 h-1.5 bg-[#1B232C] rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-[#67D5CF] rounded-full origin-left"
              animate={{ scaleX: Math.max(0.05, progressPct / 100) }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
            />
          </div>
          <span className="text-xs font-mono text-[#97A3B0] tabular-nums shrink-0">
            {currentIdx + 1} / {PLACEMENT_QUESTIONS.length}
          </span>
        </div>
      </div>

      <main className="flex-1 w-full max-w-3xl mx-auto px-5 py-6 flex flex-col justify-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={q.id}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
            className="surface-card rounded-2xl overflow-hidden"
          >
            <div className="bg-[#181F28] px-6 sm:px-8 py-5 border-b border-white/[0.08]">
              <h2 className="text-xl sm:text-2xl font-medium text-[#EDF2F5] tracking-[-0.015em]">
                {q.prompt}
              </h2>
              <div className="text-xs font-mono text-[#67D5CF] mt-1">{q.topic}</div>
            </div>

            <div className="p-6 sm:p-8">
              {q.code && (
                <div className="bg-[#090C10] border border-white/[0.08] rounded-xl overflow-hidden mb-6">
                  <div className="px-4 py-2 bg-[#10151B] border-b border-white/[0.08] flex items-center justify-between font-mono text-[11px] text-[#7A8694]">
                    <span>question.py</span>
                    <span>Python 3</span>
                  </div>
                  <PythonCodeView code={q.code} showLineNumbers className="text-sm" />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                {q.options.map((opt, idx) => {
                  const chosen = selectedIdx === idx;
                  let style =
                    'border-white/[0.08] bg-[#10151B] hover:bg-[#181F28] hover:border-white/[0.16] text-[#EDF2F5]';
                  if (!confirmed && chosen) {
                    style = 'border-[#67D5CF] bg-[#15282C] text-[#EDF2F5]';
                  } else if (confirmed && idx === q.correctIndex) {
                    style = 'border-[#4CC38A]/45 bg-[#12241D] text-[#D8F3E5]';
                  } else if (confirmed && chosen && idx !== q.correctIndex) {
                    style = 'border-[#F06469]/45 bg-[#261418] text-[#FADAD9]';
                  }
                  return (
                    <motion.button
                      key={idx}
                      type="button"
                      disabled={confirmed}
                      whileHover={!confirmed ? { y: -1 } : undefined}
                      whileTap={!confirmed ? { scale: 0.985 } : undefined}
                      transition={SPRING_SNAPPY}
                      onClick={() => setSelectedIdx(idx)}
                      className={`min-h-[50px] text-left px-4 py-3 rounded-xl border text-sm transition-colors flex items-center gap-3 cursor-pointer disabled:cursor-default ${style}`}
                    >
                      <kbd className="kbd-cap shrink-0">{idx + 1}</kbd>
                      <span className="leading-snug">{opt}</span>
                    </motion.button>
                  );
                })}
              </div>

              <AnimatePresence>
                {confirmed && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.22, ease: EASE_OUT }}
                    className={`flex items-center gap-3 rounded-xl px-4 py-3 mb-6 border text-sm ${
                      isCorrect
                        ? 'bg-[#12241D] border-[#4CC38A]/35 text-[#D8F3E5]'
                        : 'bg-[#261418] border-[#F06469]/35 text-[#FADAD9]'
                    }`}
                  >
                    {isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-[#4CC38A] shrink-0" strokeWidth={1.5} />
                    ) : (
                      <XCircle className="w-4 h-4 text-[#F06469] shrink-0" strokeWidth={1.5} />
                    )}
                    <span>
                      {isCorrect
                        ? 'Верно.'
                        : `Правильный ответ: «${q.options[q.correctIndex]}».`}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={onSkipToBeginner}
                  className="text-xs font-medium text-[#97A3B0] hover:text-[#EDF2F5] transition-colors cursor-pointer"
                >
                  Пропустить
                </button>
                {!confirmed ? (
                  <button
                    type="button"
                    disabled={selectedIdx === null}
                    onClick={handleConfirm}
                    className="btn-tactile min-h-[42px] px-6 py-2.5 bg-[#EDF2F5] hover:bg-white disabled:bg-[#1B232C] disabled:text-[#525C68] text-[#0E1217] font-medium text-sm rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    Проверить
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="btn-tactile min-h-[42px] flex items-center gap-2 px-6 py-2.5 bg-[#EDF2F5] hover:bg-white text-[#0E1217] font-medium text-sm rounded-lg transition-colors cursor-pointer"
                  >
                    <span>{currentIdx + 1 < PLACEMENT_QUESTIONS.length ? 'Далее' : 'Результат'}</span>
                    <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
