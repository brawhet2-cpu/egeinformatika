import { useEffect, useState } from 'react';
import { Award, BookOpen, CheckCircle2, Code2, Map, User, X } from 'lucide-react';
import { AccountModal } from './components/AccountModal';
import { AchievementsView } from './components/AchievementsView';
import { AuthGate } from './components/AuthGate';
import { CodeTrainerHub } from './components/CodeTrainerHub';
import { LearningPath } from './components/LearningPath';
import { LessonPlayer } from './components/LessonPlayer';
import { ModuleExamPlayer } from './components/ModuleExamPlayer';
import { PlacementTest } from './components/PlacementTest';
import { TheoryLibrary } from './components/TheoryLibrary';
import { VectorBackdrop } from './components/VectorShapes';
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
      <AuthGate
        db={db}
        onLogin={handleLogin}
        onImportJson={handleImportJson}
      />
    );
  }

  if (!currentAccount.placementCompleted || retakingPlacement) {
    return (
      <PlacementTest
        studentName={currentAccount.name}
        onFinish={handlePlacementFinish}
        onSkipToBeginner={handleSkipPlacement}
      />
    );
  }

  if (activeLesson) {
    return (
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
    );
  }

  if (activeExamModule && MODULE_EXAMS[activeExamModule.id]) {
    const exam = MODULE_EXAMS[activeExamModule.id];
    return (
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
    );
  }

  const navItems: { id: NavTab; label: string; icon: typeof Map }[] = [
    { id: 'path', label: 'Дорожка', icon: Map },
    { id: 'theory', label: 'Теория', icon: BookOpen },
    { id: 'trainer', label: 'Тренажёр', icon: Code2 },
    { id: 'achievements', label: 'Награды', icon: Award },
  ];

  return (
    <div className="min-h-screen app-canvas relative flex flex-col pb-16 md:pb-0">
      <VectorBackdrop />

      {/* Solid Deep Petrol-Slate Top Bar (no expensive backdrop-blur) */}
      <header className="sticky top-0 z-30 bg-[#12191C]/98 text-[#EEF7F7] border-b border-[#789FA7]/25 shadow-lg shadow-black/25">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('path')}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Питон<span className="text-[#9AC0C6]">ЕГЭ</span>
          </button>

          <nav className="hidden md:flex items-center gap-7" aria-label="Основная навигация">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-[#EEF7F7]' : 'text-[#8BB0B6] hover:text-[#DCEEEF]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="spring-pop absolute left-0 right-0 -bottom-[17px] h-[3px] bg-gradient-to-r from-[#5B8088] via-[#BDD9DC] to-[#DCEEEF] rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              className="min-h-[40px] flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#EEF7F7] bg-[#223035] hover:bg-[#30454C] border border-[#789FA7]/35 rounded-xl transition-colors whitespace-nowrap shrink-0 max-w-[180px] cursor-pointer"
            >
              <User className="w-3.5 h-3.5 text-[#BDD9DC] shrink-0" />
              <span className="truncate">{currentAccount.name}</span>
            </button>
          </div>
        </div>
      </header>

      {statusBanner && (
        <div className="spring-pop relative z-20 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 border text-xs sm:text-sm font-medium ${
              statusBanner.ok
                ? 'bg-emerald-950/85 border-emerald-400/45 text-emerald-100'
                : 'bg-rose-950/85 border-rose-400/45 text-rose-100'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="truncate">{statusBanner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              aria-label="Скрыть уведомление"
              className="p-1 rounded-lg hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main key={activeTab} className="spring-enter relative z-10 flex-1">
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
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Мобильная навигация"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#12191C]/98 border-t border-[#789FA7]/25 h-14 px-2 flex items-center justify-around"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[44px] min-w-[64px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                active ? 'text-[#EEF7F7]' : 'text-[#789FA7]'
              }`}
            >
              <Icon className="w-5 h-5" />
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
  );
}
