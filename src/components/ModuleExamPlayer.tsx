import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  RotateCcw,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { BADGES } from '../data/curriculum';
import { evaluateCodeTests } from '../engine/pythonRunner';
import { ModuleExam, ModuleExamQuestion } from '../types';
import { CodeEditorPanel } from './CodeEditorPanel';
import { Mascot } from './Mascot';
import {
  AnimatedNumber,
  EASE_OUT,
  SPRING_SNAPPY,
  SpotlightCard,
} from './MotionPrimitives';
import { PythonCodeView } from './PythonCodeView';

interface ModuleExamPlayerProps {
  exam: ModuleExam;
  moduleTitle: string;
  savedCode: Record<string, string>;
  onSaveCode: (challengeId: string, code: string) => void;
  onFinish: (score: number, total: number, passed: boolean) => string[];
  onExit: () => void;
}

interface GradedItem {
  question: ModuleExamQuestion;
  correct: boolean;
  userAnswerLabel: string;
  correctAnswerLabel: string;
}

function normalizeAnswer(val: string): string {
  return val.trim().replace(/\s+/g, ' ').toLowerCase();
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ModuleExamPlayer({
  exam,
  moduleTitle,
  savedCode,
  onSaveCode,
  onFinish,
  onExit,
}: ModuleExamPlayerProps) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [choiceAnswers, setChoiceAnswers] = useState<Record<string, number>>({});
  const [textAnswers, setTextAnswers] = useState<Record<string, string>>({});
  const [codePassedMap, setCodePassedMap] = useState<Record<string, boolean>>({});
  const [localCodeMap, setLocalCodeMap] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const q of exam.questions) {
      if (q.kind === 'code') {
        init[q.challenge.id] = savedCode[q.challenge.id] || q.challenge.starterCode;
      }
    }
    return init;
  });

  const [elapsedSec, setElapsedSec] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [graded, setGraded] = useState<GradedItem[]>([]);
  const [newBadges, setNewBadges] = useState<string[]>([]);

  useEffect(() => {
    if (submitted) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [submitted]);

  const total = exam.questions.length;
  const currentQuestion = exam.questions[currentIdx];
  const recommendedSec = exam.durationMin * 60;
  const overTime = elapsedSec > recommendedSec;

  const isQuestionAnswered = (q: ModuleExamQuestion): boolean => {
    if (q.kind === 'code') {
      return Boolean(
        codePassedMap[q.id] ||
          (localCodeMap[q.challenge.id] &&
            localCodeMap[q.challenge.id].trim() !== q.challenge.starterCode.trim())
      );
    }
    if (q.kind === 'short_answer') {
      return Boolean((textAnswers[q.id] || '').trim());
    }
    return choiceAnswers[q.id] !== undefined;
  };

  const answeredCount = exam.questions.filter(isQuestionAnswered).length;

  const handleSubmitExam = () => {
    const items: GradedItem[] = exam.questions.map((q) => {
      if (q.kind === 'code') {
        const currentCode = localCodeMap[q.challenge.id] || q.challenge.starterCode;
        const evalRes = codePassedMap[q.id]
          ? { allPassed: true }
          : evaluateCodeTests(currentCode, q.challenge.testCases);
        return {
          question: q,
          correct: evalRes.allPassed,
          userAnswerLabel: evalRes.allPassed ? 'Все автотесты пройдены' : 'Тесты не пройдены',
          correctAnswerLabel: 'Все тесты программы пройдены',
        };
      }
      if (q.kind === 'short_answer') {
        const raw = (textAnswers[q.id] || '').trim();
        const norm = normalizeAnswer(raw);
        const correct = q.acceptedAnswers.some((ans) => normalizeAnswer(ans) === norm);
        return {
          question: q,
          correct,
          userAnswerLabel: raw || 'Нет ответа',
          correctAnswerLabel: q.acceptedAnswers[0],
        };
      }
      const picked = choiceAnswers[q.id];
      const correct = picked === q.correctIndex;
      return {
        question: q,
        correct,
        userAnswerLabel: picked !== undefined ? q.options[picked] : 'Нет ответа',
        correctAnswerLabel: q.options[q.correctIndex],
      };
    });

    const score = items.filter((i) => i.correct).length;
    const pct = Math.round((score / total) * 100);
    const passed = pct >= exam.passPercent;
    const unlocked = onFinish(score, total, passed);

    setGraded(items);
    setNewBadges(unlocked);
    setSubmitted(true);
  };

  const handleRetry = () => {
    setChoiceAnswers({});
    setTextAnswers({});
    setCodePassedMap({});
    setCurrentIdx(0);
    setElapsedSec(0);
    setSubmitted(false);
    setGraded([]);
    setNewBadges([]);
  };

  if (submitted) {
    const score = graded.filter((g) => g.correct).length;
    const pct = Math.round((score / total) * 100);
    const passed = pct >= exam.passPercent;
    const gradeLabel =
      pct === 100 ? 'Отлично (5)' : passed ? 'Хорошо (4)' : 'Нужна пересдача';

    return (
      <div className="min-h-screen app-canvas text-[#EDF2F5] flex flex-col">
        <header className="sticky top-0 z-30 bg-[#0E1217]/92 backdrop-blur-md border-b border-white/[0.08]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
            <div className="text-sm font-medium text-[#EDF2F5] truncate">{exam.title}</div>
            <button
              type="button"
              onClick={onExit}
              className="min-h-[36px] px-3.5 py-1.5 text-xs font-medium text-[#EDF2F5] bg-[#1B232C] hover:bg-[#232D39] border border-white/[0.08] rounded-lg transition-colors cursor-pointer"
            >
              К дорожке
            </button>
          </div>
        </header>

        <motion.main
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, ease: EASE_OUT }}
          className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8"
        >
          {/* Summary Card */}
          <SpotlightCard
            as="section"
            className="crt-stage rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6"
          >
            <div className="flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
              <div className="shrink-0">
                <Mascot mood={passed ? 'celebrate' : 'encourage'} size="md" tone="dark" />
              </div>
              <div>
                <h1 className="font-display-hero text-2xl sm:text-3xl text-[#EDF2F5]">
                  {gradeLabel}
                </h1>
                <div
                  className={`text-xs font-mono mt-1 ${
                    passed ? 'text-[#4CC38A]' : 'text-[#F06469]'
                  }`}
                >
                  {passed ? 'Контрольный зачёт сдан' : 'Порог зачёта не достигнут'} · {moduleTitle}
                </div>
                <p className="text-sm text-[#97A3B0] mt-2 max-w-md leading-relaxed">
                  {passed
                    ? 'Материал блока усвоен уверенно — можно переходить к следующим темам.'
                    : `Для зачёта нужно набрать минимум ${exam.passPercent}% (${Math.ceil(
                        (exam.passPercent / 100) * total
                      )} из ${total}). Разберите ошибки ниже и попробуйте ещё раз.`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 shrink-0 tabular-nums w-full md:w-auto">
              <div className="bg-[#0F151B] border border-white/[0.08] rounded-xl px-4 py-3 text-center">
                <div className="font-mono text-xl font-medium text-[#EDF2F5]">
                  <AnimatedNumber value={score} />/{total}
                </div>
                <div className="text-[11px] text-[#97A3B0] mt-0.5">Верно</div>
              </div>
              <div className="bg-[#0F151B] border border-white/[0.08] rounded-xl px-4 py-3 text-center">
                <div className="font-mono text-xl font-medium text-[#67D5CF]">
                  <AnimatedNumber value={pct} suffix="%" />
                </div>
                <div className="text-[11px] text-[#97A3B0] mt-0.5">Точность</div>
              </div>
              <div className="bg-[#0F151B] border border-white/[0.08] rounded-xl px-4 py-3 text-center">
                <div className="font-mono text-xl font-medium text-[#EDF2F5]">
                  {formatTimer(elapsedSec)}
                </div>
                <div className="text-[11px] text-[#97A3B0] mt-0.5">Время</div>
              </div>
            </div>
          </SpotlightCard>

          {newBadges.length > 0 && (
            <div className="bg-[#15282C] border border-[#67D5CF]/35 rounded-xl px-5 py-4 flex items-center gap-3">
              <Award className="w-5 h-5 text-[#67D5CF] shrink-0" strokeWidth={1.5} />
              <div className="text-sm text-[#EDF2F5]">
                <span className="font-medium">Новая награда: </span>
                {newBadges
                  .map((id) => BADGES.find((b) => b.id === id)?.title || id)
                  .join(', ')}
              </div>
            </div>
          )}

          {/* Detailed Question Breakdown */}
          <section className="space-y-4">
            <h2 className="text-lg font-medium text-[#EDF2F5]">
              Разбор всех заданий зачёта
            </h2>
            <div className="space-y-3">
              {graded.map((item, idx) => (
                <div
                  key={item.question.id}
                  className={`rounded-xl border p-5 space-y-3 ${
                    item.correct
                      ? 'bg-[#12241D] border-[#4CC38A]/35'
                      : 'bg-[#261418] border-[#F06469]/35'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-mono text-[#97A3B0] tabular-nums">
                      Задание {idx + 1} · {item.question.topicTag}
                    </div>
                    <div
                      className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                        item.correct ? 'text-[#4CC38A]' : 'text-[#F06469]'
                      }`}
                    >
                      {item.correct ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                          <span>Зачтено</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4" strokeWidth={1.5} />
                          <span>Ошибка</span>
                        </>
                      )}
                    </div>
                  </div>

                  <p className="text-sm font-medium text-[#EDF2F5] leading-relaxed">
                    {item.question.prompt}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="bg-[#090C10] border border-white/[0.08] rounded-lg px-3.5 py-2.5">
                      <div className="text-[#7A8694] mb-1">Ваш ответ</div>
                      <div className="font-mono text-[#EDF2F5] whitespace-pre-wrap break-words">
                        {item.userAnswerLabel}
                      </div>
                    </div>
                    <div className="bg-[#090C10] border border-white/[0.08] rounded-lg px-3.5 py-2.5">
                      <div className="text-[#7A8694] mb-1">Правильный ответ</div>
                      <div className="font-mono text-[#4CC38A] whitespace-pre-wrap break-words">
                        {item.correctAnswerLabel}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-[#D8E1E8] leading-relaxed pt-1">
                    <span className="font-medium text-[#EDF2F5]">Пояснение: </span>
                    {item.question.explanation}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleRetry}
              className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-medium text-[#EDF2F5] bg-[#1B232C] hover:bg-[#232D39] border border-white/[0.08] rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" strokeWidth={1.5} />
              <span>Пересдать зачёт</span>
            </button>
            <button
              type="button"
              onClick={onExit}
              className="btn-tactile min-h-[42px] inline-flex items-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-medium text-[#0E1217] bg-[#EDF2F5] hover:bg-white rounded-lg transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
              <span>Вернуться к дорожке</span>
            </button>
          </div>
        </motion.main>
      </div>
    );
  }

  return (
    <div className="min-h-screen app-canvas text-[#EDF2F5] flex flex-col">
      {/* Exam Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0E1217]/92 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 sm:h-15 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onExit}
              aria-label="Выйти из зачёта"
              className="w-9 h-9 flex items-center justify-center rounded-lg bg-[#141A21] hover:bg-[#1B232C] border border-white/[0.08] text-[#97A3B0] hover:text-[#EDF2F5] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-medium text-[#EDF2F5] truncate">
                {exam.title}
              </div>
              <div className="text-[11px] font-mono text-[#97A3B0] truncate tabular-nums">
                Порог сдачи {exam.passPercent}% · Отвечено {answeredCount} из {total}
              </div>
            </div>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 font-mono text-xs sm:text-sm font-medium tabular-nums shrink-0 ${
              overTime ? 'text-[#F06469]' : 'text-[#EDF2F5]'
            }`}
          >
            <Clock className="w-4 h-4 text-[#97A3B0]" strokeWidth={1.5} />
            <span>{formatTimer(elapsedSec)}</span>
            <span className="text-[#7A8694] font-normal hidden sm:inline">
              / {exam.durationMin}:00
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Question Number Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {exam.questions.map((q, idx) => {
              const active = idx === currentIdx;
              const done = isQuestionAnswered(q);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border tabular-nums flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#EDF2F5] text-[#0E1217] border-[#EDF2F5]'
                      : done
                      ? 'bg-[#15282C] text-[#EDF2F5] border-[#67D5CF]/45 hover:bg-[#1B3338]'
                      : 'bg-[#10151B] text-[#97A3B0] border-white/[0.08] hover:text-[#EDF2F5] hover:bg-[#181F28]'
                  }`}
                >
                  <span>№{idx + 1}</span>
                  {done && !active && (
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-[#4CC38A] shrink-0"
                      strokeWidth={1.5}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="text-xs font-mono text-[#7A8694] tabular-nums">
            {currentQuestion.topicTag}
          </div>
        </div>

        {/* Active Question Card with directional transitions */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentQuestion.id}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
          >
            {currentQuestion.kind === 'code' ? (
              <div className="space-y-4">
                <div className="surface-card rounded-2xl p-5">
                  <p className="text-sm sm:text-base font-medium text-[#EDF2F5] leading-relaxed">
                    {currentQuestion.prompt}
                  </p>
                  <div className="text-xs font-mono text-[#67D5CF] mt-1.5 tabular-nums">
                    Задание {currentIdx + 1} из {total} · Практика с автопроверкой
                  </div>
                </div>
                <CodeEditorPanel
                  challenge={currentQuestion.challenge}
                  initialCode={localCodeMap[currentQuestion.challenge.id]}
                  onCodeChange={(code) => {
                    setLocalCodeMap((prev) => ({
                      ...prev,
                      [currentQuestion.challenge.id]: code,
                    }));
                    onSaveCode(currentQuestion.challenge.id, code);
                  }}
                  onAllTestsPassed={() =>
                    setCodePassedMap((prev) => ({ ...prev, [currentQuestion.id]: true }))
                  }
                />
              </div>
            ) : (
              <section className="surface-card rounded-2xl p-6 sm:p-8 space-y-6">
                <div>
                  <h2 className="text-lg sm:text-xl font-medium text-[#EDF2F5] leading-snug">
                    {currentQuestion.prompt}
                  </h2>
                  <div className="text-xs font-mono text-[#67D5CF] mt-1.5 tabular-nums">
                    Задание {currentIdx + 1} из {total} · {currentQuestion.topicTag}
                  </div>
                </div>

                {currentQuestion.codeSnippet && (
                  <div className="bg-[#090C10] border border-white/[0.08] rounded-xl overflow-hidden">
                    <div className="px-4 py-2 bg-[#10151B] border-b border-white/[0.08] flex items-center justify-between font-mono text-[11px] text-[#7A8694]">
                      <span>exam_fragment.py</span>
                      <span>Python 3</span>
                    </div>
                    <PythonCodeView
                      code={currentQuestion.codeSnippet}
                      showLineNumbers
                      className="text-xs sm:text-sm"
                    />
                  </div>
                )}

                {(currentQuestion.kind === 'choice' ||
                  currentQuestion.kind === 'code_choice') && (
                  <div className="space-y-2.5">
                    {currentQuestion.options.map((opt, oIdx) => {
                      const selected = choiceAnswers[currentQuestion.id] === oIdx;
                      const isMultiLine = opt.includes('\n') || currentQuestion.kind === 'code_choice';
                      return (
                        <motion.button
                          key={oIdx}
                          type="button"
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.99 }}
                          transition={SPRING_SNAPPY}
                          onClick={() =>
                            setChoiceAnswers((prev) => ({
                              ...prev,
                              [currentQuestion.id]: oIdx,
                            }))
                          }
                          className={`w-full text-left rounded-xl border px-4 py-3.5 transition-colors cursor-pointer flex items-start gap-3 ${
                            selected
                              ? 'bg-[#15282C] border-[#67D5CF] text-[#EDF2F5]'
                              : 'bg-[#10151B] border-white/[0.08] text-[#D8E1E8] hover:bg-[#181F28] hover:border-white/[0.16]'
                          }`}
                        >
                          <kbd className="kbd-cap shrink-0 mt-0.5">{oIdx + 1}</kbd>
                          {isMultiLine ? (
                            <pre className="font-mono text-xs sm:text-sm whitespace-pre-wrap leading-relaxed">
                              <code>{opt}</code>
                            </pre>
                          ) : (
                            <span className="text-sm leading-relaxed">{opt}</span>
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                )}

                {currentQuestion.kind === 'short_answer' && (
                  <div className="space-y-2 max-w-md">
                    <label
                      htmlFor={`exam-input-${currentQuestion.id}`}
                      className="block text-xs font-medium text-[#97A3B0]"
                    >
                      Ваш ответ
                    </label>
                    <input
                      id={`exam-input-${currentQuestion.id}`}
                      type="text"
                      value={textAnswers[currentQuestion.id] || ''}
                      onChange={(e) =>
                        setTextAnswers((prev) => ({
                          ...prev,
                          [currentQuestion.id]: e.target.value,
                        }))
                      }
                      placeholder={currentQuestion.placeholder || 'Введите точный ответ'}
                      autoComplete="off"
                      className="w-full min-h-[44px] bg-[#090C10] border border-white/[0.12] focus:border-[#67D5CF] rounded-lg px-4 py-2.5 font-mono text-sm text-[#EDF2F5] placeholder:text-[#525C68] focus:outline-none"
                    />
                  </div>
                )}
              </section>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Bottom Navigation Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            disabled={currentIdx === 0}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#EDF2F5] bg-[#1B232C] hover:bg-[#232D39] disabled:opacity-40 disabled:cursor-not-allowed border border-white/[0.08] rounded-lg transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            <span>Предыдущее</span>
          </button>

          <div className="flex items-center gap-3">
            {currentIdx < total - 1 && (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => Math.min(total - 1, i + 1))}
                className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-medium text-[#EDF2F5] bg-[#1B232C] hover:bg-[#232D39] border border-white/[0.08] rounded-lg transition-colors cursor-pointer"
              >
                <span>Следующее</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </button>
            )}

            <button
              type="button"
              onClick={handleSubmitExam}
              className="btn-tactile min-h-[42px] inline-flex items-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-medium text-[#0E1217] bg-[#EDF2F5] hover:bg-white rounded-lg transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
              <span>Завершить зачёт</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
