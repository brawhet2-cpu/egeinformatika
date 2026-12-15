import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Play,
  Sparkles,
} from 'lucide-react';
import { CURRICULUM_MODULES } from '../data/curriculum';
import { runPython } from '../engine/pythonRunner';
import { CoursePart, Lesson } from '../types';
import { Mascot } from './Mascot';
import { BannerVectorArt } from './VectorShapes';

interface TheoryLibraryProps {
  completedLessonIds: Record<string, unknown>;
  onOpenLesson: (lesson: Lesson) => void;
}

export function TheoryLibrary({ completedLessonIds, onOpenLesson }: TheoryLibraryProps) {
  const [part, setPart] = useState<CoursePart>('python');
  const partModules = CURRICULUM_MODULES.filter((m) => m.part === part);
  const partLessons = partModules.flatMap((m) => m.lessons);

  const [selectedLessonId, setSelectedLessonId] = useState<string>(partLessons[0].id);
  const [cardIndex, setCardIndex] = useState(0);
  const [output, setOutput] = useState<{ stdout: string; error: string | null } | null>(null);

  const activeLesson =
    partLessons.find((l) => l.id === selectedLessonId) || partLessons[0];
  const safeCardIdx = Math.min(cardIndex, activeLesson.theory.length - 1);
  const block = activeLesson.theory[safeCardIdx];

  const handleSwitchPart = (nextPart: CoursePart) => {
    setPart(nextPart);
    const nextLessons = CURRICULUM_MODULES.filter((m) => m.part === nextPart).flatMap(
      (m) => m.lessons
    );
    if (nextLessons[0]) {
      setSelectedLessonId(nextLessons[0].id);
      setCardIndex(0);
      setOutput(null);
    }
  };

  const handleSelectLesson = (lessonId: string) => {
    setSelectedLessonId(lessonId);
    setCardIndex(0);
    setOutput(null);
  };

  const handleRunSnippet = (code: string) => {
    const res = runPython(code);
    setOutput({ stdout: res.stdout, error: res.error });
  };

  const currentLessonIdx = partLessons.findIndex((l) => l.id === activeLesson.id);
  const nextLessonInPart = partLessons[currentLessonIdx + 1];

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Vector-Adorned Header Banner & Part Switcher */}
      <section
        className={`relative overflow-hidden rounded-3xl p-6 sm:p-7 text-white border flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-xl shadow-black/25 ${
          part === 'python'
            ? 'bg-gradient-to-r from-[#1D3137] via-[#2E4D56] to-[#456B74] border-[#8BB0B6]/40'
            : 'bg-gradient-to-r from-[#243940] via-[#3A5A63] to-[#567C85] border-[#BDD9DC]/40'
        }`}
      >
        <BannerVectorArt
          variant={part === 'python' ? 'ribbons' : 'diamonds'}
          className="absolute -right-8 -bottom-4 w-72 opacity-65"
        />

        <div className="relative z-10">
          <p className="text-xs font-semibold text-[#BDD9DC] mb-1">
            Пошаговый интерактивный учебник · По 1 короткому экрану за раз
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            {part === 'python'
              ? 'Часть 1 · Теория языка Python с нуля'
              : 'Часть 2 · Разбор алгоритмов ЕГЭ'}
          </h1>
        </div>

        {/* Two-Part Segmented Control */}
        <div className="relative z-10 inline-flex items-center gap-1 p-1 bg-[#12191C]/65 border border-[#9AC0C6]/25 rounded-2xl self-start md:self-center">
          <button
            type="button"
            onClick={() => handleSwitchPart('python')}
            className={`min-h-[40px] px-4 py-2 text-xs font-bold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
              part === 'python'
                ? 'bg-[#DCEEEF] text-[#131A1D] shadow-sm'
                : 'text-[#C4DFE2] hover:text-white'
            }`}
          >
            1. Основы Python
          </button>
          <button
            type="button"
            onClick={() => handleSwitchPart('ege')}
            className={`min-h-[40px] px-4 py-2 text-xs font-bold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
              part === 'ege'
                ? 'bg-[#DCEEEF] text-[#131A1D] shadow-sm'
                : 'text-[#C4DFE2] hover:text-white'
            }`}
          >
            2. Задания ЕГЭ
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Topic Navigator */}
        <aside className="lg:col-span-4 bg-[#1B2529]/95 border border-[#789FA7]/35 rounded-3xl p-4 space-y-4 shadow-xl shadow-black/25">
          {partModules.map((mod) => (
            <div key={mod.id}>
              <div className="text-xs font-bold text-[#8BB0B6] px-2.5 pb-1.5">
                {mod.order}. {mod.title}
              </div>
              <div className="space-y-1">
                {mod.lessons.map((lesson) => {
                  const isActive = lesson.id === activeLesson.id;
                  const isDone = Boolean(completedLessonIds[lesson.id]);
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => handleSelectLesson(lesson.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-2xl transition-all flex items-center justify-between gap-2.5 cursor-pointer border ${
                        isActive
                          ? 'bg-gradient-to-r from-[#314A52] to-[#466770] border-[#BDD9DC]/50 text-white shadow-md'
                          : 'border-transparent hover:bg-[#233238] text-[#DCEEEF]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{lesson.title}</div>
                        <div
                          className={`text-[11px] tabular-nums ${
                            isActive ? 'text-[#DCEEEF]' : 'text-[#8BB0B6]'
                          }`}
                        >
                          {lesson.theory.length}{' '}
                          {lesson.theory.length === 1 ? 'шаг' : 'шага'} теории
                          {lesson.egeTag ? ` · ${lesson.egeTag}` : ''}
                        </div>
                      </div>
                      {isDone && (
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        {/* Right: Single Focused Bite-Sized Theory Card */}
        <section className="lg:col-span-8">
          <AnimatePresence mode="wait">
            <motion.article
              key={`${activeLesson.id}-${safeCardIdx}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="bg-[#1B2529]/95 border border-[#789FA7]/35 rounded-3xl overflow-hidden shadow-2xl shadow-black/30"
            >
              {/* Card Progress Bar */}
              <div className="px-6 sm:px-8 pt-6 pb-4 bg-[#151F23] border-b border-[#789FA7]/25">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#BDD9DC]">
                    <BookOpen className="w-4 h-4" />
                    <span>{activeLesson.title}</span>
                  </div>
                  <span className="text-xs font-mono font-semibold text-[#9AC0C6] tabular-nums">
                    Карточка {safeCardIdx + 1} из {activeLesson.theory.length}
                  </span>
                </div>

                {/* Step Progress Bars */}
                <div className="flex items-center gap-2">
                  {activeLesson.theory.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setCardIndex(idx);
                        setOutput(null);
                      }}
                      aria-label={`Перейти к карточке ${idx + 1}`}
                      className={`h-2 flex-1 rounded-full transition-colors cursor-pointer ${
                        idx <= safeCardIdx
                          ? 'bg-gradient-to-r from-[#789FA7] to-[#DCEEEF]'
                          : 'bg-[#26363C] hover:bg-[#354B52]'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Card Body */}
              <div className="p-6 sm:p-8 space-y-5">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white mb-2">
                    {block.title}
                  </h2>
                  <p className="text-base font-semibold text-[#DCEEEF] leading-snug mb-2">
                    {block.lead}
                  </p>
                  <p className="text-sm sm:text-base text-[#B7D3D6] leading-relaxed">
                    {block.explanation}
                  </p>
                </div>

                {block.visualSteps && block.visualSteps.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {block.visualSteps.map((vs, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl px-4 py-3 border bg-[#223238] border-[#789FA7]/35"
                      >
                        <div className="text-xs font-semibold text-[#9AC0C6] mb-1">
                          {vs.label}
                        </div>
                        <div className="font-mono text-xs sm:text-sm font-medium text-[#EEF7F7] break-words">
                          {vs.value}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Runnable Example */}
                <div className="bg-[#0F1619] rounded-2xl overflow-hidden border border-[#5B8088]/40">
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#5B8088]/25 bg-[#151F23]">
                    <span className="font-mono text-xs text-[#9AC0C6]">Живой пример Python</span>
                    <button
                      type="button"
                      onClick={() => handleRunSnippet(block.code)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#DCEEEF] hover:bg-white text-xs font-bold text-[#131A1D] transition-colors cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Запустить</span>
                    </button>
                  </div>
                  <pre className="p-4 text-sm font-mono text-[#EEF7F7] overflow-x-auto leading-relaxed">
                    <code>{block.code}</code>
                  </pre>
                  {output && (
                    <div className="px-4 py-3 bg-[#0B1114] border-t border-[#5B8088]/25 font-mono text-xs">
                      <div className="text-[#789FA7] mb-1">Вывод:</div>
                      <div className={output.error ? 'text-rose-300' : 'text-emerald-300 whitespace-pre-wrap'}>
                        {output.error || output.stdout}
                      </div>
                    </div>
                  )}
                </div>

                {/* Takeaway */}
                <Mascot
                  mood="idle"
                  size="sm"
                  tone="mist"
                  speech={`Главное: ${block.takeaway}`}
                />

                {/* Step Navigation Footer */}
                <div className="pt-4 border-t border-[#789FA7]/20 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={safeCardIdx === 0}
                    onClick={() => {
                      setCardIndex((i) => Math.max(0, i - 1));
                      setOutput(null);
                    }}
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#DCEEEF] bg-[#233339] hover:bg-[#30454C] disabled:opacity-35 border border-[#789FA7]/30 rounded-xl transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Предыдущий шаг</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {safeCardIdx + 1 < activeLesson.theory.length ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCardIndex((i) => i + 1);
                          setOutput(null);
                        }}
                        className="min-h-[42px] inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-[#131A1D] bg-[#DCEEEF] hover:bg-white rounded-xl transition-colors cursor-pointer"
                      >
                        <span>Следующий шаг</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <>
                        {nextLessonInPart && (
                          <button
                            type="button"
                            onClick={() => handleSelectLesson(nextLessonInPart.id)}
                            className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#DCEEEF] bg-[#233339] hover:bg-[#30454C] border border-[#789FA7]/30 rounded-xl transition-colors cursor-pointer"
                          >
                            <span>Следующая тема</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenLesson(activeLesson)}
                          className="min-h-[42px] inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-[#131A1D] bg-[#DCEEEF] hover:bg-white rounded-xl transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Пройти урок (+{activeLesson.xpReward} XP)</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </motion.article>
          </AnimatePresence>
        </section>
      </div>
    </div>
  );
}
