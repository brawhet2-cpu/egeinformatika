import { useState } from 'react';
import { BookOpen, CheckCircle2, Code2 } from 'lucide-react';
import { ALL_TRAINER_CHALLENGES } from '../data/curriculum';
import { FIPI_TASKS } from '../data/fipiTasks';
import { StudentAccount } from '../types';
import { CodeEditorPanel } from './CodeEditorPanel';
import { FipiTrainerView } from './FipiTrainerView';
import { BannerVectorArt } from './VectorShapes';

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
      {/* Vector-Adorned Banner Header */}
      <section className="relative overflow-hidden bg-gradient-to-r from-[#1E3238] via-[#315059] to-[#4A7079] border border-[#8BB0B6]/40 text-white rounded-3xl p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-xl shadow-black/25">
        <BannerVectorArt
          variant="hexagons"
          className="absolute -right-8 -bottom-4 w-72 opacity-65"
        />

        <div className="relative z-10">
          <p className="text-xs font-semibold text-[#BDD9DC] mb-1 tabular-nums">
            {hubMode === 'fipi'
              ? `Банк заданий ФИПИ · Решено ${solvedFipiCount} из ${FIPI_TASKS.length}`
              : `Практика кода · Решено ${solvedCodeCount} из ${ALL_TRAINER_CHALLENGES.length}`}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            {hubMode === 'fipi' ? 'Тренажёр заданий ФИПИ' : 'Тренажёр кода Python'}
          </h1>
          <p className="text-xs sm:text-sm text-[#DCEEEF]/90 mt-1 max-w-xl">
            {hubMode === 'fipi'
              ? 'Решайте реальные экзаменационные задания КЕГЭ с встроенным черновиком Python, разбором и мини-вариантами.'
              : 'Отрабатывайте задачи с автоматической проверкой на тестах и мгновенным запуском кода.'}
          </p>
        </div>

        {/* Mode Switcher: FIPI Bank vs Code Challenges */}
        <div className="relative z-10 inline-flex items-center gap-1 p-1 bg-[#12191C]/70 border border-[#9AC0C6]/25 rounded-2xl self-start md:self-center shrink-0">
          <button
            type="button"
            onClick={() => setHubMode('fipi')}
            className={`min-h-[40px] px-4 py-2 text-xs font-bold rounded-xl transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
              hubMode === 'fipi'
                ? 'bg-[#DCEEEF] text-[#131A1D] shadow-sm'
                : 'text-[#C4DFE2] hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Банк ФИПИ</span>
          </button>
          <button
            type="button"
            onClick={() => setHubMode('code')}
            className={`min-h-[40px] px-4 py-2 text-xs font-bold rounded-xl transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
              hubMode === 'code'
                ? 'bg-[#DCEEEF] text-[#131A1D] shadow-sm'
                : 'text-[#C4DFE2] hover:text-white'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Задачи кодом</span>
          </button>
        </div>
      </section>

      {hubMode === 'fipi' ? (
        <FipiTrainerView
          account={account}
          onSaveCode={onSaveCode}
          onRecordAttempt={onRecordFipiAttempt}
        />
      ) : (
        <div className="space-y-5">
          {/* Difficulty Filter for Code Challenges */}
          <div className="inline-flex items-center gap-1 p-1 bg-[#1B2529] border border-[#789FA7]/30 rounded-2xl">
            {(['all', 'Базовый', 'Средний', 'ЕГЭ'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`min-h-[36px] px-3.5 py-1.5 text-xs font-bold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                  filter === tab
                    ? 'bg-[#DCEEEF] text-[#131A1D] shadow-sm'
                    : 'text-[#C4DFE2] hover:text-white'
                }`}
              >
                {tab === 'all' ? 'Все уровни' : tab}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Problem List */}
            <aside className="lg:col-span-4 bg-[#1B2529]/95 border border-[#789FA7]/35 rounded-3xl p-4 shadow-xl shadow-black/25">
              <div className="text-xs font-bold text-[#8BB0B6] px-2 pb-3 border-b border-[#789FA7]/20">
                Задачи с автотестами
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
                      className={`w-full text-left px-3.5 py-3 rounded-2xl transition-colors flex items-start justify-between gap-3 cursor-pointer border ${
                        isActive
                          ? 'bg-gradient-to-r from-[#314A52] to-[#466770] border-[#BDD9DC]/50 text-white shadow-md'
                          : 'border-transparent hover:bg-[#233238] text-[#DCEEEF]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold leading-snug truncate">
                          {ch.title}
                        </div>
                        <div
                          className={`text-xs mt-0.5 tabular-nums ${
                            isActive ? 'text-[#DCEEEF]' : 'text-[#8BB0B6]'
                          }`}
                        >
                          {ch.egeNumber ? `ЕГЭ №${ch.egeNumber}` : ch.difficulty} · +
                          {ch.xpReward} XP
                        </div>
                      </div>
                      {isSolved ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
                      ) : (
                        <Code2
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            isActive ? 'text-[#DCEEEF]' : 'text-[#46646C]'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Active Code Editor */}
            <section className="lg:col-span-8 space-y-4">
              {justSolvedId === activeChallenge.id && (
                <div className="bg-emerald-950/75 border border-emerald-400/45 text-emerald-100 rounded-2xl px-4 py-3 text-sm font-semibold flex items-center gap-2 shadow-lg shadow-black/20">
                  <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                  <span>
                    Решение засчитано! Прогресс и опыт сохранены в вашем профиле.
                  </span>
                </div>
              )}

              <CodeEditorPanel
                challenge={activeChallenge}
                initialCode={account.savedCode[activeChallenge.id]}
                onCodeChange={(code) => onSaveCode(activeChallenge.id, code)}
                onAllTestsPassed={handlePassed}
                compact
              />
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
