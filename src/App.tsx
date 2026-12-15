import { useEffect, useState } from 'react';
import { Award, BookOpen, Code2, Map, User } from 'lucide-react';
import { AccountModal } from './components/AccountModal';
import { AchievementsView } from './components/AchievementsView';
import { AuthGate } from './components/AuthGate';
import { CodeTrainerHub } from './components/CodeTrainerHub';
import { LearningPath } from './components/LearningPath';
import { LessonPlayer } from './components/LessonPlayer';
import { PlacementTest } from './components/PlacementTest';
import { TheoryLibrary } from './components/TheoryLibrary';
import { VectorBackdrop } from './components/VectorShapes';
import {
  MAX_STUDENTS,
  applyPlacementResult,
  computeUnlockedBadges,
  createStudentAccount,
  decodePortableCode,
  downloadJsonFile,
  exportDatabasePayload,
  loadDatabase,
  mergeImportedSave,
  normalizeCode,
  recordLessonCompletion,
  saveDatabase,
  touchActivity,
} from './data/storage';
import { Lesson, LocalDatabase, NavTab, PlacementLevel, StudentAccount } from './types';

export default function App() {
  const [db, setDb] = useState<LocalDatabase>(() => loadDatabase());
  const [activeTab, setActiveTab] = useState<NavTab>('path');
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [retakingPlacement, setRetakingPlacement] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);

  useEffect(() => {
    saveDatabase(db);
  }, [db]);

  const currentAccount: StudentAccount | null =
    db.activeCode && db.accounts[db.activeCode] ? db.accounts[db.activeCode] : null;

  const updateCurrentAccount = (updater: (acc: StudentAccount) => StudentAccount) => {
    setDb((prev) => {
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

  const handleLogin = (rawCode: string, name: string): string | null => {
    const code = normalizeCode(rawCode);
    if (!code) return 'Введите корректный код доступа.';

    if (db.accounts[code]) {
      setDb((prev) => ({
        ...prev,
        activeCode: code,
        accounts: {
          ...prev.accounts,
          [code]: touchActivity(prev.accounts[code], 0),
        },
      }));
      setRetakingPlacement(false);
      return null;
    }

    if (Object.keys(db.accounts).length >= MAX_STUDENTS) {
      return `Достигнут лимит группы (${MAX_STUDENTS} учеников). Войдите по существующему коду или освободите место.`;
    }

    const created = createStudentAccount(code, name);
    setDb((prev) => ({
      ...prev,
      activeCode: code,
      accounts: {
        ...prev.accounts,
        [code]: created,
      },
    }));
    setRetakingPlacement(false);
    return null;
  };

  const handleLogout = () => {
    setAccountModalOpen(false);
    setActiveLesson(null);
    setRetakingPlacement(false);
    setDb((prev) => ({ ...prev, activeCode: null }));
  };

  const handleDeleteAccount = (code: string) => {
    setDb((prev) => {
      if (code === prev.activeCode) return prev;
      const nextAccounts = { ...prev.accounts };
      delete nextAccounts[code];
      return { ...prev, accounts: nextAccounts };
    });
  };

  const handleImportJson = (raw: string) => {
    const res = mergeImportedSave(raw, db);
    if (res.ok) {
      setDb(res.db);
      return { ok: true, message: res.message };
    }
    return { ok: false, message: res.message };
  };

  const handleImportToken = (token: string) => {
    const decoded = decodePortableCode(token);
    if (!decoded) {
      return { ok: false, message: 'Неверный формат кода переноса. Ожидается строка PYEGE1:...' };
    }
    const exists = Boolean(db.accounts[decoded.accessCode]);
    if (!exists && Object.keys(db.accounts).length >= MAX_STUDENTS) {
      return { ok: false, message: `Достигнут лимит ${MAX_STUDENTS} профилей на этом устройстве.` };
    }
    setDb((prev) => ({
      ...prev,
      activeCode: decoded.accessCode,
      accounts: {
        ...prev.accounts,
        [decoded.accessCode]: decoded,
      },
    }));
    return { ok: true, message: `Профиль ${decoded.name} (${decoded.accessCode}) загружен!` };
  };

  const handleExportCurrent = () => {
    if (!currentAccount) return;
    const payload = exportDatabasePayload(db, currentAccount.accessCode);
    downloadJsonFile(`pitonege-${currentAccount.accessCode.toLowerCase()}.json`, payload);
  };

  const handleExportClass = () => {
    const payload = exportDatabasePayload(db);
    downloadJsonFile('pitonege-group-save.json', payload);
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

  if (!currentAccount) {
    return (
      <AuthGate
        db={db}
        onLogin={handleLogin}
        onImportJson={handleImportJson}
        onImportCode={handleImportToken}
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
          setDb((prev) => ({
            ...prev,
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

  const navItems: { id: NavTab; label: string; icon: typeof Map }[] = [
    { id: 'path', label: 'Дорожка', icon: Map },
    { id: 'theory', label: 'Теория', icon: BookOpen },
    { id: 'trainer', label: 'Тренажёр', icon: Code2 },
    { id: 'achievements', label: 'Награды', icon: Award },
  ];

  return (
    <div className="min-h-screen app-canvas relative flex flex-col pb-16 md:pb-0">
      <VectorBackdrop />

      {/* Deep Petrol-Slate Top Bar: Strict 3-Zone Contract */}
      <header className="sticky top-0 z-30 bg-[#12191C]/92 backdrop-blur-md text-[#EEF7F7] border-b border-[#789FA7]/25 shadow-lg shadow-black/25">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('path')}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Питон<span className="text-[#9AC0C6]">ЕГЭ</span>
          </button>

          {/* Zone 2: 4 clean single-line text nav links */}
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
                    <span className="absolute left-0 right-0 -bottom-[17px] h-[3px] bg-gradient-to-r from-[#5B8088] via-[#BDD9DC] to-[#DCEEEF] rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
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

      <main className="relative z-10 flex-1">
        {activeTab === 'path' && (
          <LearningPath
            account={currentAccount}
            onStartLesson={(lesson) => setActiveLesson(lesson)}
            onRetakePlacement={() => setRetakingPlacement(true)}
            onExportSave={handleExportCurrent}
            onOpenAccountModal={() => setAccountModalOpen(true)}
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
          />
        )}

        {activeTab === 'achievements' && (
          <AchievementsView account={currentAccount} db={db} />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Мобильная навигация"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#12191C]/95 backdrop-blur-md border-t border-[#789FA7]/25 h-14 px-2 flex items-center justify-around"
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
          db={db}
          account={currentAccount}
          onClose={() => setAccountModalOpen(false)}
          onRename={(newName) =>
            updateCurrentAccount((acc) => ({ ...acc, name: newName }))
          }
          onSwitchAccount={(code, name) => handleLogin(code, name || '')}
          onDeleteAccount={handleDeleteAccount}
          onLogout={handleLogout}
          onExportCurrent={handleExportCurrent}
          onExportClass={handleExportClass}
          onImportJson={handleImportJson}
          onImportToken={handleImportToken}
          onRetakePlacement={() => setRetakingPlacement(true)}
        />
      )}
    </div>
  );
}
