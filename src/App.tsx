import { useEffect, useState } from 'react';
import { Award, BookOpen, CheckCircle2, Code2, Map, User, X } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AccountModal } from './components/AccountModal';
import { AchievementsView } from './components/AchievementsView';
import { AuthGate } from './components/AuthGate';
import { CodeTrainerHub } from './components/CodeTrainerHub';
import { LearningPath } from './components/LearningPath';
import { LessonPlayer } from './components/LessonPlayer';
import { ModuleExamPlayer } from './components/ModuleExamPlayer';
import { AnimatedNumber, EASE_OUT, SPRING_SNAPPY } from './components/MotionPrimitives';
import { PlacementTest } from './components/PlacementTest';
import { TheoryLibrary } from './components/TheoryLibrary';
import { MODULE_EXAMS } from './data/moduleExams';
import {
  applyPlacementResult,
  computeUnlockedBadges,
  createStudentAccount,
  downloadJsonFile,
  exportAccountPayload,
  loadDatabase,
  mergeImportedSave,
  normalizeCode,
  recordFipiAttempt,
  recordLessonCompletion,
  recordModuleExamResult,
  saveDatabase,
  touchActivity,
} from './data/storage';
import {
  CurriculumModule,
  Lesson,
  LocalDatabase,
  NavTab,
  PlacementLevel,
  StudentAccount,
} from './types';

export default function App() {
  const [db, setDb] = useState<LocalDatabase>(() => loadDatabase());
  const [activeTab, setActiveTab] = useState<NavTab>('path');
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [activeExamModule, setActiveExamModule] = useState<CurriculumModule | null>(null);
  const [retakingPlacement, setRetakingPlacement] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    saveDatabase(db);
  }, [db]);

  useEffect(() => {
    if (!statusBanner) return;
    const id = window.setTimeout(() => setStatusBanner(null), 5000);
    return () => window.clearTimeout(id);
  }, [statusBanner]);

  const currentAccount: StudentAccount | null =
    db.activeCode && db.accounts[db.activeCode] ? db.accounts[db.activeCode] : null;

  const commitDb = (updater: (prev: LocalDatabase) => LocalDatabase) => {
    setDb((prev) => {
      const next = updater(prev);
      saveDatabase(next);
      return next;
    });
  };

  const updateCurrentAccount = (updater: (acc: StudentAccount) => StudentAccount) => {
    commitDb((prev) => {
      if (!prev.activeCode || !prev.accounts[prev.activeCode]) return prev;
      const updated = updater(prev.accounts[prev.activeCode]);
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        accounts: {
          ...prev.accounts,
          [prev.activeCode]: updated,
        },
      };
    });
  };

  const handleLogin = (name: string, existingCode?: string): string | null => {
    const trimmedName = name.trim();
    if (!existingCode && trimmedName.length < 1) {
      return 'Введите ваше имя, чтобы начать.';
    }

    if (existingCode) {
      const code = normalizeCode(existingCode);
      if (db.accounts[code]) {
        commitDb((prev) => ({
          ...prev,
          activeCode: code,
          accounts: {
            ...prev.accounts,
            [code]: touchActivity(prev.accounts[code], 0),
          },
        }));
        setRetakingPlacement(false);
        setActiveLesson(null);
        setActiveTab('path');
        return null;
      }
    }

    // Generate a clean unique local profile ID
    const baseCode = normalizeCode(trimmedName).slice(0, 10) || 'USER';
    let finalCode = baseCode;
    let suffix = 2;
    while (db.accounts[finalCode]) {
      finalCode = `${baseCode.slice(0, 12)}_${suffix}`;
      suffix++;
    }

    const created = createStudentAccount(finalCode, trimmedName);
    commitDb((prev) => ({
      ...prev,
      activeCode: finalCode,
      accounts: {
        ...prev.accounts,
        [finalCode]: created,
      },
    }));
    setRetakingPlacement(false);
    setActiveLesson(null);
    setActiveTab('path');
    return null;
  };

  const handleLogout = () => {
    setAccountModalOpen(false);
    setActiveLesson(null);
    setActiveExamModule(null);
    setRetakingPlacement(false);
    commitDb((prev) => ({ ...prev, activeCode: null }));
  };

  const handleImportJson = (raw: string) => {
    const res = mergeImportedSave(raw, db);
    if (res.ok) {
      setDb(res.db);
      setActiveLesson(null);
      setRetakingPlacement(false);
      setAccountModalOpen(false);
      setActiveTab('path');
      setStatusBanner({ ok: true, text: res.message });
      return { ok: true, message: res.message };
    }
    setStatusBanner({ ok: false, text: res.message });
    return { ok: false, message: res.message };
  };

  const handleExportCurrent = () => {
    if (!currentAccount) return;
    const payload = exportAccountPayload(currentAccount);
    const safeName = currentAccount.accessCode.toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'progress';
    downloadJsonFile(`pitonege-${safeName}.json`, payload);
    setStatusBanner({ ok: true, text: 'Файл сохранения скачан на устройство.' });
  };

  const handlePlacementFinish = (
    level: PlacementLevel,
    score: number,
    skipAutoCredit: boolean
  ) => {
    updateCurrentAccount((acc) => applyPlacementResult(acc, level, score, skipAutoCredit));
    setRetakingPlacement(false);
    setActiveTab('path');
  };

  const handleSkipPlacement = () => {
    updateCurrentAccount((acc) => applyPlacementResult(acc, 1, 0, true));
    setRetakingPlacement(false);
    setActiveTab('path');
  };

  const handleSaveCode = (challengeId: string, code: string) => {
    updateCurrentAccount((acc) => ({
      ...acc,
      savedCode: {
        ...acc.savedCode,
        [challengeId]: code,
      },
    }));
  };

  const handleChallengeSolved = (challengeId: string, xpReward: number) => {
    updateCurrentAccount((acc) => {
      const alreadySolved = acc.solvedPracticeIds.includes(challengeId);
      const nextSolved = alreadySolved
        ? acc.solvedPracticeIds
        : [...acc.solvedPracticeIds, challengeId];
      const withXp = touchActivity(
        {
          ...acc,
          solvedPracticeIds: nextSolved,
        },
        alreadySolved ? 10 : xpReward
      );
      return {
        ...withXp,
        unlockedBadges: computeUnlockedBadges(withXp),
      };
    });
  };

  const handleRecordFipiAttempt = (
    taskId: string,
    isCorrect: boolean,
    answerText: string,
    xpReward: number
  ) => {
    if (!currentAccount) return { earnedXp: 0, newlyUnlockedBadges: [] };
    const { updated, newlyUnlockedBadges, earnedXp } = recordFipiAttempt(
      currentAccount,
      taskId,
      isCorrect,
      answerText,
      xpReward
    );
    commitDb((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      accounts: {
        ...prev.accounts,
        [updated.accessCode]: updated,
      },
    }));
    return { earnedXp, newlyUnlockedBadges };
  };

  if (!currentAccount) {
    return (
      <MotionConfig reducedMotion="user">
        <AuthGate
          db={db}
          onLogin={handleLogin}
          onImportJson={handleImportJson}
        />
      </MotionConfig>
    );
  }

  if (!currentAccount.placementCompleted || retakingPlacement) {
    return (
      <MotionConfig reducedMotion="user">
        <PlacementTest
          studentName={currentAccount.name}
          onFinish={handlePlacementFinish}
          onSkipToBeginner={handleSkipPlacement}
        />
      </MotionConfig>
    );
  }

  if (activeLesson) {
    return (
      <MotionConfig reducedMotion="user">
        <LessonPlayer
          lesson={activeLesson}
          savedCode={currentAccount.savedCode[activeLesson.challenge.id]}
          onSaveCode={handleSaveCode}
          onComplete={(accuracy, xpEarned) => {
            const { updated, newlyUnlockedBadges } = recordLessonCompletion(
              currentAccount,
              activeLesson.id,
              accuracy,
              xpEarned,
              activeLesson.challenge.id
            );
            commitDb((prev) => ({
              ...prev,
              updatedAt: new Date().toISOString(),
              accounts: {
                ...prev.accounts,
                [updated.accessCode]: updated,
              },
            }));
            return newlyUnlockedBadges;
          }}
          onExit={() => setActiveLesson(null)}
        />
      </MotionConfig>
    );
  }

  if (activeExamModule && MODULE_EXAMS[activeExamModule.id]) {
    const exam = MODULE_EXAMS[activeExamModule.id];
    return (
      <MotionConfig reducedMotion="user">
        <ModuleExamPlayer
          exam={exam}
          moduleTitle={`${activeExamModule.order}. ${activeExamModule.title}`}
          savedCode={currentAccount.savedCode}
          onSaveCode={handleSaveCode}
          onFinish={(score, total, passed) => {
            const { updated, newlyUnlockedBadges } = recordModuleExamResult(
              currentAccount,
              activeExamModule.id,
              score,
              total,
              passed,
              exam.xpReward
            );
            commitDb((prev) => ({
              ...prev,
              updatedAt: new Date().toISOString(),
              accounts: {
                ...prev.accounts,
                [updated.accessCode]: updated,
              },
            }));
            return newlyUnlockedBadges;
          }}
          onExit={() => setActiveExamModule(null)}
        />
      </MotionConfig>
    );
  }

  const navItems: { id: NavTab; label: string; icon: typeof Map }[] = [
    { id: 'path', label: 'Дорожка', icon: Map },
    { id: 'theory', label: 'Теория', icon: BookOpen },
    { id: 'trainer', label: 'Тренажёр', icon: Code2 },
    { id: 'achievements', label: 'Награды', icon: Award },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen app-canvas flex flex-col pb-16 md:pb-0">
        {/* Quiet Marine-Ink Top Bar with Shared-Element Sliding Indicator */}
        <header className="sticky top-0 z-30 bg-[#0E1217]/90 backdrop-blur-md text-[#EDF2F5] border-b border-white/[0.08]">
          <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-15 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => setActiveTab('path')}
              className="inline-flex items-center gap-2.5 font-display-hero text-[15px] sm:text-base font-medium tracking-[-0.02em] text-[#EDF2F5] whitespace-nowrap shrink-0 cursor-pointer group"
            >
              <span
                aria-hidden="true"
                className="w-7 h-7 rounded-lg bg-[#141A21] border border-white/[0.12] flex items-center justify-center group-hover:border-[#67D5CF]/55 transition-colors"
              >
                <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4">
                  <rect x="2.5" y="3.5" width="15" height="11" rx="2.5" stroke="#67D5CF" strokeWidth="1.5" />
                  <path d="M6.5 8L8.5 9.5L6.5 11" stroke="#EDF2F5" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  <line x1="10.5" y1="11" x2="13.5" y2="11" stroke="#67D5CF" strokeWidth="1.4" strokeLinecap="round" />
                  <line x1="7" y1="17" x2="13" y2="17" stroke="#7A8694" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </span>
              <span>
                Питон<span className="text-[#67D5CF]">ЕГЭ</span>
              </span>
            </button>

            <nav className="hidden md:flex items-center gap-6" aria-label="Основная навигация">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`relative h-15 inline-flex items-center text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active ? 'text-[#EDF2F5]' : 'text-[#97A3B0] hover:text-[#EDF2F5]'
                    }`}
                  >
                    {item.label}
                    {active && (
                      <motion.span
                        layoutId="desktop-nav-indicator"
                        transition={SPRING_SNAPPY}
                        className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#67D5CF] rounded-full"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => setAccountModalOpen(true)}
                className="h-9 flex items-center gap-2.5 px-3 text-xs font-medium text-[#EDF2F5] bg-[#141A21] hover:bg-[#1B232C] border border-white/[0.09] hover:border-white/[0.18] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <User className="w-3.5 h-3.5 text-[#97A3B0] shrink-0" strokeWidth={1.5} />
                <span className="truncate max-w-[110px]">{currentAccount.name}</span>
                <span aria-hidden="true" className="hidden sm:inline text-[#323C47]">|</span>
                <AnimatedNumber
                  value={currentAccount.xp}
                  suffix=" XP"
                  className="hidden sm:inline font-mono text-[11px] text-[#67D5CF]"
                />
              </button>
            </div>
          </div>
        </header>

        <AnimatePresence>
          {statusBanner && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.99 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
              className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4"
            >
              <div
                className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 border text-xs sm:text-sm ${
                  statusBanner.ok
                    ? 'bg-[#12241D] border-[#4CC38A]/35 text-[#D8F3E5]'
                    : 'bg-[#261418] border-[#F06469]/35 text-[#FADAD9]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  <span className="truncate">{statusBanner.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setStatusBanner(null)}
                  aria-label="Скрыть уведомление"
                  className="p-1 rounded-md hover:bg-white/[0.08] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <main className="flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: EASE_OUT }}
            >
              {activeTab === 'path' && (
                <LearningPath
                  account={currentAccount}
                  onStartLesson={(lesson) => setActiveLesson(lesson)}
                  onStartModuleExam={(mod) => setActiveExamModule(mod)}
                  onRetakePlacement={() => setRetakingPlacement(true)}
                  onExportSave={handleExportCurrent}
                  onImportSave={handleImportJson}
                />
              )}

              {activeTab === 'theory' && (
                <TheoryLibrary
                  completedLessonIds={currentAccount.lessonResults}
                  onOpenLesson={(lesson) => setActiveLesson(lesson)}
                />
              )}

              {activeTab === 'trainer' && (
                <CodeTrainerHub
                  account={currentAccount}
                  onSaveCode={handleSaveCode}
                  onChallengeSolved={handleChallengeSolved}
                  onRecordFipiAttempt={handleRecordFipiAttempt}
                />
              )}

              {activeTab === 'achievements' && <AchievementsView account={currentAccount} />}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Мобильная навигация"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#0E1217]/95 backdrop-blur-md border-t border-white/[0.08] h-14 px-2 flex items-center justify-around"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative min-h-[44px] min-w-[64px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                  active ? 'text-[#EDF2F5]' : 'text-[#7A8694]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-indicator"
                    transition={SPRING_SNAPPY}
                    className="absolute top-0 left-3 right-3 h-[2px] bg-[#67D5CF] rounded-full"
                  />
                )}
                <Icon className="w-4 h-4" strokeWidth={1.5} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {accountModalOpen && (
          <AccountModal
            account={currentAccount}
            onClose={() => setAccountModalOpen(false)}
            onRename={(newName) =>
              updateCurrentAccount((acc) => ({ ...acc, name: newName }))
            }
            onLogout={handleLogout}
            onExportCurrent={handleExportCurrent}
            onImportJson={handleImportJson}
            onRetakePlacement={() => setRetakingPlacement(true)}
          />
        )}
      </div>
    </MotionConfig>
  );
}
