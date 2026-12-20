import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, CheckCircle2, Code2 } from 'lucide-react';
import { ALL_TRAINER_CHALLENGES } from '../data/curriculum';
import { FIPI_TASKS } from '../data/fipiTasks';
import { StudentAccount } from '../types';
import { CodeEditorPanel } from './CodeEditorPanel';
import { FipiTrainerView } from './FipiTrainerView';
import { EASE_OUT, FadeRise, SPRING_SNAPPY, SpotlightCard } from './MotionPrimitives';

interface CodeTrainerHubProps {
  account: StudentAccount;
  onSaveCode: (challengeId: string, code: string) => void;
  onChallengeSolved: (challengeId: string, xpReward: number) => void;
  onRecordFipiAttempt: (
    taskId: string,
    isCorrect: boolean,
    answerText: string,
    xpReward: number
  ) => { earnedXp: number; newlyUnlockedBadges: string[] };
}

export function CodeTrainerHub({
  account,
  onSaveCode,
  onChallengeSolved,
  onRecordFipiAttempt,
}: CodeTrainerHubProps) {
  const [hubMode, setHubMode] = useState<'fipi' | 'code'>('fipi');
  const [filter, setFilter] = useState<'all' | 'Базовый' | 'Средний' | 'ЕГЭ'>('all');
  const [selectedId, setSelectedId] = useState<string>(ALL_TRAINER_CHALLENGES[0].id);
  const [justSolvedId, setJustSolvedId] = useState<string | null>(null);

  const filtered = ALL_TRAINER_CHALLENGES.filter(
    (c) => filter === 'all' || c.difficulty === filter
  );
  const activeChallenge =
    ALL_TRAINER_CHALLENGES.find((c) => c.id === selectedId) ||
    filtered[0] ||
    ALL_TRAINER_CHALLENGES[0];

  const solvedCodeCount = account.solvedPracticeIds.length;
  const solvedFipiCount = (account.solvedFipiIds || []).length;

  const handlePassed = () => {
    setJustSolvedId(activeChallenge.id);
    onChallengeSolved(activeChallenge.id, activeChallenge.xpReward);
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Spotlight Header — starts directly with Unbounded H1 */}
      <FadeRise offset={12} duration={0.38}>
        <SpotlightCard
          as="section"
          className="rounded-2xl p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5"
        >
          <div className="space-y-1.5">
            <h1 className="font-display-hero text-2xl sm:text-3xl text-[#EDF2F5]">
              {hubMode === 'fipi' ? 'Тренажёр заданий ФИПИ' : 'Тренажёр кода Python'}
            </h1>
            <p className="text-sm text-[#97A3B0] max-w-xl leading-relaxed">
              {hubMode === 'fipi'
                ? 'Экзаменационные задания КЕГЭ со встроенным черновиком Python, разбором и мини-вариантами.'
                : 'Задачи с автоматической проверкой на тестах и мгновенным запуском кода.'}
            </p>
            <div
              className="text-xs font-mono pt-0.5 tabular-nums"
              style={{ color: hubMode === 'fipi' ? '#F0BC68' : '#67D5CF' }}
            >
              {hubMode === 'fipi'
                ? `Открытый банк ФИПИ · Решено ${solvedFipiCount} / ${FIPI_TASKS.length}`
                : `Практика кода · Решено ${solvedCodeCount} / ${ALL_TRAINER_CHALLENGES.length}`}
            </div>
          </div>

          {/* Sliding Segmented Mode Switcher */}
          <div
            role="tablist"
            aria-label="Режим тренажёра"
            className="inline-flex items-center p-1 bg-[#10151B] border border-white/[0.08] rounded-xl self-start md:self-center shrink-0"
          >
            {(
              [
                { id: 'fipi', label: 'Банк ФИПИ', icon: BookOpen },
                { id: 'code', label: 'Задачи кодом', icon: Code2 },
              ] as const
            ).map((item) => {
              const active = hubMode === item.id;
              const ModeIcon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setHubMode(item.id)}
                  className={`relative h-9 px-3.5 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                    active ? 'text-[#0E1217]' : 'text-[#97A3B0] hover:text-[#EDF2F5]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="trainer-hub-mode"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-lg bg-[#EDF2F5]"
                    />
                  )}
                  <ModeIcon className="w-4 h-4 relative z-10" strokeWidth={1.5} />
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>
        </SpotlightCard>
      </FadeRise>

      <AnimatePresence mode="wait">
        {hubMode === 'fipi' ? (
          <motion.div
            key="mode-fipi"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
          >
            <FipiTrainerView
              account={account}
              onSaveCode={onSaveCode}
              onRecordAttempt={onRecordFipiAttempt}
            />
          </motion.div>
        ) : (
          <motion.div
            key="mode-code"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
            className="space-y-5"
          >
            {/* Sliding Segmented Difficulty Filter */}
            <div className="inline-flex items-center p-1 bg-[#10151B] border border-white/[0.08] rounded-xl">
              {(['all', 'Базовый', 'Средний', 'ЕГЭ'] as const).map((tab) => {
                const active = filter === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`relative h-8 px-3 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
                      active ? 'text-[#0E1217]' : 'text-[#97A3B0] hover:text-[#EDF2F5]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="trainer-diff-filter"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-lg bg-[#EDF2F5]"
                      />
                    )}
                    <span className="relative z-10">
                      {tab === 'all' ? 'Все уровни' : tab}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Problem List */}
              <aside className="lg:col-span-4 surface-card rounded-2xl p-4">
                <div className="flex items-center justify-between text-xs text-[#97A3B0] px-2 pb-3 border-b border-white/[0.08] font-mono tabular-nums">
                  <span>Задачи с автотестами</span>
                  <span>{filtered.length}</span>
                </div>
                <div className="mt-2 space-y-1 max-h-[300px] lg:max-h-[600px] overflow-y-auto pr-1">
                  {filtered.map((ch) => {
                    const isSolved = account.solvedPracticeIds.includes(ch.id);
                    const isActive = ch.id === activeChallenge.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(ch.id);
                          setJustSolvedId(null);
                        }}
                        className={`w-full text-left px-3 py-2.5 rounded-xl flex items-start justify-between gap-3 cursor-pointer border transition-colors ${
                          isActive
                            ? 'bg-[#15282C] border-[#67D5CF]/55 text-[#EDF2F5]'
                            : 'border-transparent hover:bg-[#1B232C] text-[#D8E1E8]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium leading-snug truncate">
                            {ch.title}
                          </div>
                          <div className="text-xs mt-0.5 text-[#7A8694] font-mono tabular-nums">
                            {ch.egeNumber ? `ЕГЭ №${ch.egeNumber}` : ch.difficulty} · +{ch.xpReward} XP
                          </div>
                        </div>
                        {isSolved ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#4CC38A]" strokeWidth={1.5} />
                        ) : (
                          <Code2
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              isActive ? 'text-[#67D5CF]' : 'text-[#525C68]'
                            }`}
                            strokeWidth={1.5}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </aside>

              {/* Active Code Editor */}
              <section className="lg:col-span-8 space-y-4">
                <AnimatePresence>
                  {justSolvedId === activeChallenge.id && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.22, ease: EASE_OUT }}
                      className="bg-[#12241D] border border-[#4CC38A]/35 text-[#D8F3E5] rounded-xl px-4 py-3 text-sm flex items-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#4CC38A] shrink-0" strokeWidth={1.5} />
                      <span>Решение засчитано. Прогресс и опыт сохранены в профиле.</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <CodeEditorPanel
                  challenge={activeChallenge}
                  initialCode={account.savedCode[activeChallenge.id]}
                  onCodeChange={(code) => onSaveCode(activeChallenge.id, code)}
                  onAllTestsPassed={handlePassed}
                  compact
                />
              </section>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
