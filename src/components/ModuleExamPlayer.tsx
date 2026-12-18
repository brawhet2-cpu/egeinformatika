import { useEffect, useState } from 'react';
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
      <div className="min-h-screen app-canvas text-[#EEF7F7] flex flex-col">
        <header className="sticky top-0 z-30 bg-[#12191C]/98 border-b border-[#789FA7]/25">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
            <div className="text-sm font-bold text-[#EEF7F7] truncate">{exam.title}</div>
            <button
              type="button"
              onClick={onExit}
              className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-[#DCEEEF] bg-[#223035] hover:bg-[#30454C] border border-[#789FA7]/30 rounded-xl transition-colors cursor-pointer"
            >
              К дорожке
            </button>
          </div>
        </header>

        <main className="spring-enter flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
          {/* Summary Banner */}
          <section className="bg-[#1B2529] border border-[#8BB0B6]/40 rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 glass-panel">
            <div className="flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
              <div className="shrink-0">
                <Mascot mood={passed ? 'celebrate' : 'encourage'} size="md" tone="dark" />
              </div>
              <div>
                <div
                  className={`text-xs font-bold mb-1 ${
                    passed ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {passed ? 'Контрольный зачёт сдан' : 'Порог зачёта не достигнут'} · {moduleTitle}
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  {gradeLabel}
                </h1>
                <p className="text-sm text-[#C4DFE2] mt-1.5 max-w-md leading-relaxed">
                  {passed
                    ? 'Отличная работа! Материал блока усвоен уверенно — можно двигаться дальше.'
                    : `Для зачёта нужно набрать минимум ${exam.passPercent}% (${Math.ceil(
                        (exam.passPercent / 100) * total
                      )} из ${total}). Разберите ошибки ниже и попробуйте ещё раз.`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 shrink-0 tabular-nums w-full md:w-auto">
              <div className="bg-[#12191C] border border-[#789FA7]/25 rounded-2xl px-4 py-3 text-center">
                <div className="font-display text-xl font-bold text-white">
                  {score}/{total}
                </div>
                <div className="text-[11px] text-[#9AC0C6]">Верно</div>
              </div>
              <div className="bg-[#12191C] border border-[#789FA7]/25 rounded-2xl px-4 py-3 text-center">
                <div className="font-display text-xl font-bold text-[#DCEEEF]">{pct}%</div>
                <div className="text-[11px] text-[#9AC0C6]">Точность</div>
              </div>
              <div className="bg-[#12191C] border border-[#789FA7]/25 rounded-2xl px-4 py-3 text-center">
                <div className="font-mono text-xl font-bold text-[#BDD9DC]">
                  {formatTimer(elapsedSec)}
                </div>
                <div className="text-[11px] text-[#9AC0C6]">Время</div>
              </div>
            </div>
          </section>

          {newBadges.length > 0 && (
            <div className="bg-[#1E2E34] border border-[#BDD9DC]/40 rounded-2xl px-5 py-4 flex items-center gap-3">
              <Award className="w-5 h-5 text-[#DCEEEF] shrink-0" />
              <div className="text-sm text-[#EEF7F7]">
                <span className="font-bold">Новая награда: </span>
                {newBadges
                  .map((id) => BADGES.find((b) => b.id === id)?.title || id)
                  .join(', ')}
              </div>
            </div>
          )}

          {/* Detailed Question Breakdown */}
          <section className="space-y-4">
            <h2 className="font-display text-lg font-bold text-[#EEF7F7]">
              Разбор всех заданий зачёта
            </h2>
            <div className="space-y-3">
              {graded.map((item, idx) => (
                <div
                  key={item.question.id}
                  className={`rounded-2xl border p-5 space-y-3 ${
                    item.correct
                      ? 'bg-[#172528] border-emerald-400/35'
                      : 'bg-[#221A1D] border-rose-400/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-[#9AC0C6] tabular-nums">
                      Задание {idx + 1} · {item.question.topicTag}
                    </div>
                    <div
                      className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                        item.correct ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {item.correct ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Зачтено</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4" />
                          <span>Ошибка</span>
                        </>
                      )}
                    </div>
                  </div>

                  <p className="text-sm font-semibold text-white leading-relaxed">
                    {item.question.prompt}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="bg-[#12191C]/80 border border-[#789FA7]/20 rounded-xl px-3.5 py-2.5">
                      <div className="text-[#8BB0B6] mb-1">Ваш ответ</div>
                      <div className="font-mono text-[#EEF7F7] whitespace-pre-wrap break-words">
                        {item.userAnswerLabel}
                      </div>
                    </div>
                    <div className="bg-[#12191C]/80 border border-[#789FA7]/20 rounded-xl px-3.5 py-2.5">
                      <div className="text-[#8BB0B6] mb-1">Правильный ответ</div>
                      <div className="font-mono text-emerald-200 whitespace-pre-wrap break-words">
                        {item.correctAnswerLabel}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-[#C4DFE2] leading-relaxed pt-1">
                    <span className="font-semibold text-[#EEF7F7]">Пояснение: </span>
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
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#EEF7F7] bg-[#223035] hover:bg-[#30454C] border border-[#789FA7]/35 rounded-2xl transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Пересдать зачёт</span>
            </button>
            <button
              type="button"
              onClick={onExit}
              className="min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-bold text-[#131A1D] bg-[#DCEEEF] hover:bg-white rounded-2xl transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Вернуться к дорожке</span>
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen app-canvas text-[#EEF7F7] flex flex-col">
      {/* Exam Top Bar */}
      <header className="sticky top-0 z-30 bg-[#12191C]/98 border-b border-[#789FA7]/25">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onExit}
              aria-label="Выйти из зачёта"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl bg-[#1C282C] hover:bg-[#28393F] border border-[#789FA7]/25 text-[#BDD9DC] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="font-display text-sm sm:text-base font-bold text-white truncate">
                {exam.title}
              </div>
              <div className="text-[11px] text-[#9AC0C6] truncate tabular-nums">
                Порог сдачи {exam.passPercent}% · Отвечено {answeredCount} из {total}
              </div>
            </div>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 font-mono text-xs sm:text-sm font-bold tabular-nums shrink-0 ${
              overTime ? 'text-rose-300' : 'text-[#DCEEEF]'
            }`}
          >
            <Clock className="w-4 h-4 text-[#9AC0C6]" />
            <span>{formatTimer(elapsedSec)}</span>
            <span className="text-[#5B8088] font-normal hidden sm:inline">
              / {exam.durationMin}:00
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Question Number Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {exam.questions.map((q, idx) => {
              const active = idx === currentIdx;
              const done = isQuestionAnswered(q);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer border tabular-nums flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#DCEEEF] text-[#131A1D] border-[#DCEEEF]'
                      : done
                      ? 'bg-[#22353B] text-[#EEF7F7] border-[#8BB0B6]/45 hover:bg-[#2B434A]'
                      : 'bg-[#162024] text-[#9AC0C6] border-[#789FA7]/25 hover:text-white hover:bg-[#1E2C31]'
                  }`}
                >
                  <span>№{idx + 1}</span>
                  {done && !active && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="text-xs text-[#9AC0C6] tabular-nums">
            {currentQuestion.topicTag}
          </div>
        </div>

        {/* Active Question Card */}
        {currentQuestion.kind === 'code' ? (
          <div key={currentQuestion.id} className="spring-enter space-y-4">
            <div className="bg-[#1B2529] border border-[#789FA7]/35 rounded-2xl p-5">
              <div className="text-xs font-semibold text-[#9AC0C6] mb-1 tabular-nums">
                Задание {currentIdx + 1} из {total} · Практика с автопроверкой
              </div>
              <p className="text-sm sm:text-base font-semibold text-white leading-relaxed">
                {currentQuestion.prompt}
              </p>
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
          <section
            key={currentQuestion.id}
            className="spring-enter bg-[#1B2529] border border-[#789FA7]/35 rounded-3xl p-6 sm:p-8 space-y-6 glass-panel"
          >
            <div>
              <div className="text-xs font-semibold text-[#9AC0C6] mb-1.5 tabular-nums">
                Задание {currentIdx + 1} из {total} · {currentQuestion.topicTag}
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">
                {currentQuestion.prompt}
              </h2>
            </div>

            {currentQuestion.codeSnippet && (
              <pre className="bg-[#0F1619] border border-[#5B8088]/40 rounded-2xl p-4 font-mono text-xs sm:text-sm text-[#EEF7F7] overflow-x-auto leading-relaxed">
                <code>{currentQuestion.codeSnippet}</code>
              </pre>
            )}

            {(currentQuestion.kind === 'choice' ||
              currentQuestion.kind === 'code_choice') && (
              <div className="space-y-2.5">
                {currentQuestion.options.map((opt, oIdx) => {
                  const selected = choiceAnswers[currentQuestion.id] === oIdx;
                  const isMultiLine = opt.includes('\n') || currentQuestion.kind === 'code_choice';
                  return (
                    <button
                      key={oIdx}
                      type="button"
                      onClick={() =>
                        setChoiceAnswers((prev) => ({
                          ...prev,
                          [currentQuestion.id]: oIdx,
                        }))
                      }
                      className={`w-full text-left rounded-2xl border px-4 py-3.5 transition-colors cursor-pointer flex items-start gap-3 ${
                        selected
                          ? 'bg-[#284047] border-[#BDD9DC] text-white'
                          : 'bg-[#141D20] border-[#789FA7]/25 text-[#DCEEEF] hover:bg-[#1D2B30] hover:border-[#8BB0B6]/45'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 tabular-nums ${
                          selected
                            ? 'bg-[#DCEEEF] text-[#131A1D]'
                            : 'bg-[#1F2E33] text-[#9AC0C6]'
                        }`}
                      >
                        {oIdx + 1}
                      </span>
                      {isMultiLine ? (
                        <pre className="font-mono text-xs sm:text-sm whitespace-pre-wrap leading-relaxed">
                          <code>{opt}</code>
                        </pre>
                      ) : (
                        <span className="text-sm font-medium leading-relaxed">{opt}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {currentQuestion.kind === 'short_answer' && (
              <div className="space-y-2 max-w-md">
                <label
                  htmlFor={`exam-input-${currentQuestion.id}`}
                  className="block text-xs font-semibold text-[#9AC0C6]"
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
                  className="w-full min-h-[46px] bg-[#0F1619] border border-[#789FA7]/45 focus:border-[#DCEEEF] rounded-xl px-4 py-2.5 font-mono text-sm text-white placeholder:text-[#5B8088] focus:outline-none focus:ring-2 focus:ring-[#9AC0C6]/40"
                />
              </div>
            )}
          </section>
        )}

        {/* Bottom Navigation Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            disabled={currentIdx === 0}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#DCEEEF] bg-[#1C282C] hover:bg-[#28393F] disabled:opacity-40 disabled:cursor-not-allowed border border-[#789FA7]/30 rounded-2xl transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Предыдущее</span>
          </button>

          <div className="flex items-center gap-3">
            {currentIdx < total - 1 && (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => Math.min(total - 1, i + 1))}
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#EEF7F7] bg-[#24363C] hover:bg-[#314951] border border-[#8BB0B6]/40 rounded-2xl transition-colors cursor-pointer"
              >
                <span>Следующее</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={handleSubmitExam}
              className="min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-bold text-[#131A1D] bg-[#DCEEEF] hover:bg-white rounded-2xl transition-colors cursor-pointer shadow-lg shadow-black/25"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Завершить зачёт</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
