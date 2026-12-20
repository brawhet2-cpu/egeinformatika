import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Play,
} from 'lucide-react';
import { CURRICULUM_MODULES } from '../data/curriculum';
import { runPython } from '../engine/pythonRunner';
import { CoursePart, Lesson } from '../types';
import { Mascot } from './Mascot';
import { EASE_OUT, FadeRise, SPRING_SNAPPY, SpotlightCard } from './MotionPrimitives';
import { PythonCodeView } from './PythonCodeView';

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
  const [copiedCode, setCopiedCode] = useState(false);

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
      {/* Header & Sliding Segmented Part Switcher */}
      <FadeRise offset={12} duration={0.38}>
        <SpotlightCard
          as="section"
          className="rounded-2xl p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5"
        >
          <div className="space-y-1.5">
            <h1 className="font-display-hero text-2xl sm:text-3xl text-[#EDF2F5]">
              {part === 'python' ? 'Основы Python' : 'Алгоритмы для ЕГЭ'}
            </h1>
            <p className="text-sm text-[#97A3B0]">
              Справочник с запускаемыми примерами кода ·{' '}
              <span
                className="font-mono tabular-nums"
                style={{ color: part === 'python' ? '#67D5CF' : '#F0BC68' }}
              >
                {partLessons.length} тем
              </span>
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Раздел справочника"
            className="inline-flex items-center p-1 bg-[#10151B] border border-white/[0.08] rounded-xl self-start md:self-center"
          >
            {(
              [
                { id: 'python', label: 'Основы Python' },
                { id: 'ege', label: 'Задания ЕГЭ' },
              ] as const
            ).map((item) => {
              const active = part === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSwitchPart(item.id)}
                  className={`relative min-h-[38px] px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    active ? 'text-[#0E1217]' : 'text-[#97A3B0] hover:text-[#EDF2F5]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="theory-part-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-lg bg-[#EDF2F5]"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>
        </SpotlightCard>
      </FadeRise>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Topic Navigator */}
        <aside className="lg:col-span-4 surface-card rounded-2xl p-4 space-y-4">
          {partModules.map((mod) => (
            <div key={mod.id}>
              <div className="text-xs font-mono text-[#7A8694] px-2.5 pb-1.5 tabular-nums">
                {mod.order}. {mod.title}
              </div>
              <div className="space-y-1">
                {mod.lessons.map((lesson) => {
                  const isActive = lesson.id === activeLesson.id;
                  const isDone = Boolean(completedLessonIds[lesson.id]);
                  const accent = part === 'ege' ? '#F0BC68' : '#67D5CF';
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => handleSelectLesson(lesson.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors flex items-center justify-between gap-2.5 cursor-pointer border ${
                        isActive
                          ? 'bg-[#15282C] border-[#67D5CF]/60 text-[#EDF2F5]'
                          : 'border-transparent hover:bg-[#1B232C] text-[#D8E1E8]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{lesson.title}</div>
                        <div
                          className={`text-[11px] font-mono tabular-nums mt-0.5 ${
                            isActive ? 'text-[#97A3B0]' : 'text-[#7A8694]'
                          }`}
                        >
                          {lesson.theory.length}{' '}
                          {lesson.theory.length === 1 ? 'карточка' : 'карточки'}
                          {lesson.egeTag && (
                            <span style={{ color: accent }}> · {lesson.egeTag}</span>
                          )}
                        </div>
                      </div>
                      {isDone && (
                        <CheckCircle2
                          className="w-4 h-4 shrink-0 text-[#4CC38A]"
                          strokeWidth={1.5}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        {/* Right: Focused Theory Card */}
        <section className="lg:col-span-8">
          <AnimatePresence mode="wait">
            <motion.article
              key={`${activeLesson.id}-${safeCardIdx}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: EASE_OUT }}
              className="surface-card rounded-2xl overflow-hidden"
            >
              {/* Card Progress Bar */}
              <div className="px-6 sm:px-8 pt-5 pb-4 bg-[#181F28] border-b border-white/[0.08]">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#97A3B0]">
                    <BookOpen className="w-4 h-4 text-[#67D5CF]" strokeWidth={1.5} />
                    <span>{activeLesson.title}</span>
                  </div>
                  <span className="text-xs font-mono text-[#7A8694] tabular-nums">
                    {safeCardIdx + 1} / {activeLesson.theory.length}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {activeLesson.theory.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setCardIndex(idx);
                        setOutput(null);
                      }}
                      aria-label={`Карточка ${idx + 1}`}
                      className={`h-1.5 flex-1 rounded-full transition-colors cursor-pointer ${
                        idx <= safeCardIdx
                          ? 'bg-[#67D5CF]'
                          : 'bg-[#10151B] hover:bg-[#232D39]'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Card Body */}
              <div className="p-6 sm:p-8 space-y-5">
                <div>
                  <h2 className="text-xl sm:text-2xl font-medium text-[#EDF2F5] tracking-[-0.015em] mb-2">
                    {block.title}
                  </h2>
                  <p className="text-base font-medium text-[#EDF2F5] leading-snug mb-2">
                    {block.lead}
                  </p>
                  <p className="text-sm sm:text-[15px] text-[#97A3B0] leading-relaxed">
                    {block.explanation}
                  </p>
                </div>

                {block.visualSteps && block.visualSteps.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {block.visualSteps.map((vs, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl px-4 py-3 border bg-[#10151B] border-white/[0.08]"
                      >
                        <div className="text-xs font-medium text-[#97A3B0] mb-1">
                          {vs.label}
                        </div>
                        <div className="font-mono text-xs sm:text-sm text-[#EDF2F5] break-words">
                          {vs.value}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Runnable Example */}
                <div className="bg-[#090C10] rounded-xl overflow-hidden border border-white/[0.08]">
                  <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-white/[0.08] bg-[#10151B]">
                    <span className="font-mono text-xs text-[#97A3B0]">example.py</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(block.code).catch(() => {});
                          setCopiedCode(true);
                          window.setTimeout(() => setCopiedCode(false), 1600);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-[#97A3B0] hover:text-[#EDF2F5] cursor-pointer"
                      >
                        {copiedCode ? (
                          <Check className="w-3.5 h-3.5 text-[#4CC38A]" strokeWidth={1.5} />
                        ) : (
                          <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                        )}
                        <span className="hidden sm:inline">
                          {copiedCode ? 'Скопировано' : 'Копировать'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRunSnippet(block.code)}
                        className="btn-tactile inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#EDF2F5] hover:bg-white text-xs font-medium text-[#0E1217] transition-colors cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" strokeWidth={1.5} />
                        <span>Запустить</span>
                      </button>
                    </div>
                  </div>
                  <PythonCodeView code={block.code} showLineNumbers className="text-sm" />
                  <AnimatePresence>
                    {output && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: EASE_OUT }}
                        className="overflow-hidden border-t border-white/[0.08] bg-[#070A0D]"
                      >
                        <div className="px-4 py-3 font-mono text-xs">
                          <div className="text-[#7A8694] mb-1">Вывод</div>
                          <div
                            className={
                              output.error
                                ? 'text-[#F06469]'
                                : 'text-[#4CC38A] whitespace-pre-wrap'
                            }
                          >
                            {output.error || output.stdout}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Takeaway */}
                <Mascot
                  mood="talk"
                  size="sm"
                  tone="mist"
                  speech={`Главное: ${block.takeaway}`}
                />

                {/* Step Navigation Footer */}
                <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={safeCardIdx === 0}
                    onClick={() => {
                      setCardIndex((i) => Math.max(0, i - 1));
                      setOutput(null);
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#EDF2F5] bg-[#1B232C] hover:bg-[#232D39] disabled:opacity-35 border border-white/[0.08] rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
                    <span>Назад</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {safeCardIdx + 1 < activeLesson.theory.length ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCardIndex((i) => i + 1);
                          setOutput(null);
                        }}
                        className="btn-tactile min-h-[40px] inline-flex items-center gap-1.5 px-5 py-2 text-xs font-medium text-[#0E1217] bg-[#EDF2F5] hover:bg-white rounded-lg transition-colors cursor-pointer"
                      >
                        <span>Далее</span>
                        <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    ) : (
                      <>
                        {nextLessonInPart && (
                          <button
                            type="button"
                            onClick={() => handleSelectLesson(nextLessonInPart.id)}
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#EDF2F5] bg-[#1B232C] hover:bg-[#232D39] border border-white/[0.08] rounded-lg transition-colors cursor-pointer"
                          >
                            <span>Следующая тема</span>
                            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenLesson(activeLesson)}
                          className="btn-tactile min-h-[40px] inline-flex items-center gap-1.5 px-5 py-2 text-xs font-medium text-[#0E1217] bg-[#EDF2F5] hover:bg-white rounded-lg transition-colors cursor-pointer"
                        >
                          <span>Пройти урок</span>
                          <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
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
