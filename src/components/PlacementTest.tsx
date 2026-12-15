import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, CheckCircle2, RotateCcw, Sparkles, XCircle } from 'lucide-react';
import { LEVEL_LABELS, PLACEMENT_QUESTIONS } from '../data/curriculum';
import { PlacementLevel } from '../types';
import { Mascot } from './Mascot';
import { ConfettiBurst } from './ConfettiBurst';
import { BannerVectorArt, VectorBackdrop } from './VectorShapes';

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
      <div className="min-h-screen app-canvas relative flex items-center justify-center px-5 py-10">
        <VectorBackdrop />
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative z-10 w-full max-w-2xl bg-[#1B2529]/95 border border-[#789FA7]/35 rounded-3xl overflow-hidden shadow-2xl shadow-black/40"
        >
          <div className="relative overflow-hidden bg-gradient-to-r from-[#1F3137] via-[#314C54] to-[#42646D] text-white p-6 sm:p-8 border-b border-[#9AC0C6]/25">
            <BannerVectorArt variant="waves" className="absolute -right-6 -bottom-4 w-64 opacity-75" />
            <div className="relative z-10">
              <p className="text-xs font-semibold text-[#BDD9DC] mb-2">
                Входная диагностика · 7 коротких вопросов · 3 минуты
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold leading-snug">
                Добро пожаловать, {studentName}! Проверим стартовый уровень Python
              </h1>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <p className="text-[#C4DFE2] text-sm sm:text-base leading-relaxed mb-6">
              Тест подскажет, с какого этапа лучше начать: с самых основ теории Python (Часть 1) или сразу с продвинутых тем и заданий ЕГЭ (Часть 2).
            </p>

            <Mascot
              mood="thinking"
              size="md"
              tone="mist"
              speech="Если видишь Python впервые — смело жми «Начать с самого нуля». Мы пойдём постепенно, в живом диалоге!"
              className="mb-8"
            />

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => setStep('quiz')}
                className="min-h-[48px] flex-1 flex items-center justify-center gap-2 bg-[#DCEEEF] hover:bg-white text-[#131A1D] font-bold text-sm rounded-xl px-6 py-3 transition-colors cursor-pointer"
              >
                <span>Пройти диагностику</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onSkipToBeginner}
                className="min-h-[48px] px-5 py-3 text-sm font-semibold text-[#EEF7F7] bg-[#25343A] hover:bg-[#334950] border border-[#789FA7]/35 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                Начать с самого нуля
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  if (step === 'result') {
    const info = LEVEL_LABELS[computedLevel];
    return (
      <div className="min-h-screen app-canvas relative flex items-center justify-center px-5 py-10">
        <VectorBackdrop />
        <ConfettiBurst active />
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative z-10 w-full max-w-2xl bg-[#1B2529]/95 border border-[#9AC0C6]/40 rounded-3xl overflow-hidden shadow-2xl shadow-black/40"
        >
          <div className="relative overflow-hidden bg-gradient-to-br from-[#21363D] via-[#34545D] to-[#466D76] text-white p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6 border-b border-[#9AC0C6]/30">
            <BannerVectorArt variant="rings" className="absolute -right-6 -bottom-4 w-64 opacity-70" />
            <div className="relative z-10">
              <Mascot mood="celebrate" size="lg" />
            </div>
            <div className="relative z-10 text-center sm:text-left">
              <div className="text-xs font-bold text-[#DCEEEF] mb-1 tabular-nums">
                Диагностика завершена · Верно {correctCount} из {PLACEMENT_QUESTIONS.length} · +40 XP
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold mb-2">
                {info.title}
              </h1>
              <p className="text-sm sm:text-base text-[#DCEEEF] leading-relaxed">{info.summary}</p>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <div className="bg-[#233339] border border-[#789FA7]/35 rounded-2xl px-4 py-3.5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
              <span className="text-[#9AC0C6] font-medium">Рекомендуемый старт:</span>
              <span className="font-bold text-[#EEF7F7]">{info.startModule}</span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => onFinish(computedLevel, correctCount, false)}
                className="min-h-[48px] flex-1 flex items-center justify-center gap-2 bg-[#DCEEEF] hover:bg-white text-[#131A1D] font-bold text-sm rounded-xl px-6 py-3 transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Открыть мою дорожку</span>
              </button>
              {computedLevel > 1 && (
                <button
                  type="button"
                  onClick={() => onFinish(computedLevel, correctCount, true)}
                  className="min-h-[48px] flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#DCEEEF] bg-[#25343A] hover:bg-[#334950] border border-[#789FA7]/30 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Пройти с 1-го урока</span>
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  const isCorrect = confirmed && selectedIdx === q.correctIndex;

  return (
    <div className="min-h-screen app-canvas relative flex flex-col">
      <VectorBackdrop />
      <div className="relative z-10 w-full bg-[#12191C]/95 border-b border-[#789FA7]/25 text-white">
        <div className="max-w-3xl mx-auto px-5 h-14 flex items-center gap-4">
          <div className="flex-1 h-3 bg-[#223035] rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#5B8088] via-[#9AC0C6] to-[#DCEEEF] rounded-full transition-transform duration-300 origin-left"
              style={{ transform: `scaleX(${Math.max(0.05, progressPct / 100)})` }}
            />
          </div>
          <span className="text-xs font-mono font-semibold text-[#BDD9DC] tabular-nums shrink-0">
            {currentIdx + 1} / {PLACEMENT_QUESTIONS.length}
          </span>
        </div>
      </div>

      <main className="relative z-10 flex-1 w-full max-w-3xl mx-auto px-5 py-6 flex flex-col justify-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={q.id}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.2 }}
            className="bg-[#1B2529]/95 border border-[#789FA7]/35 rounded-3xl overflow-hidden shadow-2xl shadow-black/35"
          >
            <div className="relative overflow-hidden bg-gradient-to-r from-[#213339] via-[#324C54] to-[#44646D] text-white px-6 sm:px-8 py-5 border-b border-[#9AC0C6]/25">
              <BannerVectorArt variant="diamonds" className="absolute -right-6 -top-2 w-56 opacity-60" />
              <div className="relative z-10">
                <div className="text-xs text-[#BDD9DC] font-semibold mb-1">
                  {q.topic} · Уровень сложности {q.levelWeight} из 3
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold">{q.prompt}</h2>
              </div>
            </div>

            <div className="p-6 sm:p-8">
              {q.code && (
                <pre className="bg-[#0F1619] text-[#EEF7F7] border border-[#5B8088]/35 rounded-2xl p-4 text-sm font-mono overflow-x-auto mb-6 leading-relaxed">
                  <code>{q.code}</code>
                </pre>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                {q.options.map((opt, idx) => {
                  const chosen = selectedIdx === idx;
                  let style =
                    'border-[#789FA7]/25 bg-[#151E22] hover:bg-[#233339] hover:border-[#BDD9DC]/55 text-[#EEF7F7]';
                  if (!confirmed && chosen) {
                    style = 'border-[#DCEEEF] bg-[#2D454C] text-white ring-2 ring-[#BDD9DC]/30';
                  } else if (confirmed && idx === q.correctIndex) {
                    style = 'border-emerald-400 bg-emerald-950/65 text-emerald-100';
                  } else if (confirmed && chosen && idx !== q.correctIndex) {
                    style = 'border-rose-400 bg-rose-950/65 text-rose-100';
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={confirmed}
                      onClick={() => setSelectedIdx(idx)}
                      className={`min-h-[52px] text-left px-4 py-3 rounded-2xl border text-sm font-medium transition-all flex items-center gap-3 cursor-pointer disabled:cursor-default ${style}`}
                    >
                      <span className="w-6 h-6 rounded-lg bg-[#223035] border border-[#789FA7]/35 text-[#BDD9DC] font-mono text-xs font-semibold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="leading-snug">{opt}</span>
                    </button>
                  );
                })}
              </div>

              {confirmed && (
                <div
                  className={`flex items-center gap-3 rounded-2xl px-4 py-3 mb-6 border text-sm font-medium ${
                    isCorrect
                      ? 'bg-emerald-950/65 border-emerald-400/45 text-emerald-100'
                      : 'bg-rose-950/65 border-rose-400/45 text-rose-100'
                  }`}
                >
                  {isCorrect ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-300 shrink-0" />
                  )}
                  <span>
                    {isCorrect
                      ? 'Точно в цель! Отличное понимание темы.'
                      : `Правильный ответ: «${q.options[q.correctIndex]}». Мы разберём эту тему на дорожке!`}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={onSkipToBeginner}
                  className="text-xs font-semibold text-[#9AC0C6] hover:text-white transition-colors cursor-pointer"
                >
                  Пропустить и начать с нуля
                </button>
                {!confirmed ? (
                  <button
                    type="button"
                    disabled={selectedIdx === null}
                    onClick={handleConfirm}
                    className="min-h-[44px] px-6 py-2.5 bg-[#DCEEEF] hover:bg-white disabled:bg-[#25343A] disabled:text-[#5B8088] text-[#131A1D] font-bold text-sm rounded-xl transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    Проверить ответ
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="min-h-[44px] flex items-center gap-2 px-6 py-2.5 bg-[#DCEEEF] hover:bg-white text-[#131A1D] font-bold text-sm rounded-xl transition-colors cursor-pointer"
                  >
                    <span>{currentIdx + 1 < PLACEMENT_QUESTIONS.length ? 'Дальше' : 'Показать результат'}</span>
                    <ArrowRight className="w-4 h-4" />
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
