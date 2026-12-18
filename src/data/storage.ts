import { ALL_LESSONS, CURRICULUM_MODULES } from './curriculum';
import {
  FipiAttempt,
  LessonResult,
  LocalDatabase,
  ModuleExamResult,
  PlacementLevel,
  StudentAccount,
} from '../types';

const STORAGE_KEY = 'pitonege_local_db_v1';
const FALLBACK_KEY = 'pitonege_session_backup_v1';

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function yesterdayISO(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function normalizeCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-ZА-ЯЁ0-9_-]/g, '').slice(0, 16);
  return cleaned || 'STUDENT';
}

export function createStudentAccount(accessCode: string, name: string): StudentAccount {
  const today = todayISO();
  const code = normalizeCode(accessCode);
  return {
    accessCode: code,
    name: name.trim() || 'Ученик',
    placementCompleted: false,
    placementLevel: 1,
    placementScore: 0,
    xp: 0,
    dailyXp: 0,
    dailyGoal: 120,
    streakDays: 1,
    lastActiveDate: today,
    lessonResults: {},
    examResults: {},
    solvedPracticeIds: [],
    solvedFipiIds: [],
    fipiAttempts: {},
    unlockedBadges: [],
    savedCode: {},
    createdAt: new Date().toISOString(),
  };
}

/**
 * Reconciles imported/stored lessonResults against the current ALL_LESSONS list
 * so progress from any save file version is never lost or reset to lesson 1.
 */
function sanitizeAccount(raw: Partial<StudentAccount>, fallbackCode = 'STUDENT'): StudentAccount {
  const code = normalizeCode(raw.accessCode || fallbackCode);
  const base = createStudentAccount(code, raw.name || 'Ученик');
  const validLessonIds = new Set(ALL_LESSONS.map((l) => l.id));
  const challengeToLesson = new Map(ALL_LESSONS.map((l) => [l.challenge.id, l.id]));

  const nextResults: Record<string, LessonResult> = {};
  const unknownResults: LessonResult[] = [];

  if (raw.lessonResults && typeof raw.lessonResults === 'object') {
    for (const [key, val] of Object.entries(raw.lessonResults)) {
      if (!val || typeof val !== 'object') continue;
      const item = val as Partial<LessonResult>;
      const lessonId = validLessonIds.has(key)
        ? key
        : item.lessonId && validLessonIds.has(item.lessonId)
        ? item.lessonId
        : null;

      const normalizedResult: LessonResult = {
        lessonId: lessonId || key,
        stars: (item.stars === 1 || item.stars === 2 || item.stars === 3 ? item.stars : 3) as 1 | 2 | 3,
        bestAccuracy: typeof item.bestAccuracy === 'number' ? item.bestAccuracy : 100,
        completedAt: typeof item.completedAt === 'string' ? item.completedAt : new Date().toISOString(),
        viaPlacement: Boolean(item.viaPlacement),
      };

      if (lessonId) {
        nextResults[lessonId] = { ...normalizedResult, lessonId };
      } else {
        unknownResults.push(normalizedResult);
      }
    }
  }

  // If a save file came from an earlier lesson-ID schema, map those completions sequentially
  if (unknownResults.length > 0) {
    let cursor = 0;
    for (const orphan of unknownResults) {
      while (cursor < ALL_LESSONS.length && nextResults[ALL_LESSONS[cursor].id]) {
        cursor++;
      }
      if (cursor < ALL_LESSONS.length) {
        const mappedId = ALL_LESSONS[cursor].id;
        nextResults[mappedId] = { ...orphan, lessonId: mappedId };
        cursor++;
      }
    }
  }

  const solvedPracticeIds = Array.isArray(raw.solvedPracticeIds)
    ? raw.solvedPracticeIds.filter((x): x is string => typeof x === 'string')
    : [];

  // Ensure any solved lesson challenge also marks its parent lesson as completed
  for (const chId of solvedPracticeIds) {
    const lid = challengeToLesson.get(chId);
    if (lid && !nextResults[lid]) {
      nextResults[lid] = {
        lessonId: lid,
        stars: 3,
        bestAccuracy: 100,
        completedAt: new Date().toISOString(),
        viaPlacement: false,
      };
    }
  }

  const placementLevel: PlacementLevel =
    raw.placementLevel === 1 || raw.placementLevel === 2 || raw.placementLevel === 3
      ? raw.placementLevel
      : 1;

  const nextExamResults: Record<string, ModuleExamResult> = {};
  if (raw.examResults && typeof raw.examResults === 'object') {
    for (const [modId, val] of Object.entries(raw.examResults)) {
      if (!val || typeof val !== 'object') continue;
      const item = val as Partial<ModuleExamResult>;
      nextExamResults[modId] = {
        moduleId: item.moduleId || modId,
        passed: Boolean(item.passed),
        score: typeof item.score === 'number' ? item.score : 0,
        total: typeof item.total === 'number' && item.total > 0 ? item.total : 5,
        bestPercent: typeof item.bestPercent === 'number' ? item.bestPercent : 0,
        attempts: typeof item.attempts === 'number' && item.attempts > 0 ? item.attempts : 1,
        completedAt: typeof item.completedAt === 'string' ? item.completedAt : new Date().toISOString(),
      };
    }
  }

  const solvedFipiIds = Array.isArray(raw.solvedFipiIds)
    ? Array.from(new Set(raw.solvedFipiIds.filter((x): x is string => typeof x === 'string')))
    : [];

  const nextFipiAttempts: Record<string, FipiAttempt> = {};
  if (raw.fipiAttempts && typeof raw.fipiAttempts === 'object') {
    for (const [taskId, val] of Object.entries(raw.fipiAttempts)) {
      if (!val || typeof val !== 'object') continue;
      const item = val as Partial<FipiAttempt>;
      nextFipiAttempts[taskId] = {
        attempts: typeof item.attempts === 'number' && item.attempts > 0 ? item.attempts : 1,
        solved: Boolean(item.solved) || solvedFipiIds.includes(taskId),
        solvedAt: typeof item.solvedAt === 'string' ? item.solvedAt : undefined,
        lastAnswer: typeof item.lastAnswer === 'string' ? item.lastAnswer : undefined,
      };
    }
  }

  const hasAnyProgress =
    Object.keys(nextResults).length > 0 ||
    Object.keys(nextExamResults).length > 0 ||
    solvedPracticeIds.length > 0 ||
    solvedFipiIds.length > 0 ||
    (typeof raw.xp === 'number' && raw.xp > 0);

  const account: StudentAccount = {
    ...base,
    ...raw,
    accessCode: code,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : base.name,
    placementCompleted: Boolean(raw.placementCompleted) || hasAnyProgress,
    placementLevel,
    placementScore: typeof raw.placementScore === 'number' ? raw.placementScore : 0,
    xp: typeof raw.xp === 'number' ? raw.xp : 0,
    dailyXp: typeof raw.dailyXp === 'number' ? raw.dailyXp : 0,
    dailyGoal: typeof raw.dailyGoal === 'number' && raw.dailyGoal > 0 ? raw.dailyGoal : 120,
    streakDays: typeof raw.streakDays === 'number' && raw.streakDays >= 1 ? raw.streakDays : 1,
    lastActiveDate: typeof raw.lastActiveDate === 'string' ? raw.lastActiveDate : base.lastActiveDate,
    lessonResults: nextResults,
    examResults: nextExamResults,
    solvedPracticeIds,
    solvedFipiIds,
    fipiAttempts: nextFipiAttempts,
    unlockedBadges: Array.isArray(raw.unlockedBadges) ? raw.unlockedBadges : [],
    savedCode: raw.savedCode && typeof raw.savedCode === 'object' ? raw.savedCode : {},
  };

  account.unlockedBadges = computeUnlockedBadges(account);
  return account;
}

export function loadDatabase(): LocalDatabase {
  const tryRead = (storage: Storage | undefined, key: string): LocalDatabase | null => {
    if (!storage) return null;
    try {
      const raw = storage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as LocalDatabase;
      if (parsed && typeof parsed === 'object' && parsed.accounts && typeof parsed.accounts === 'object') {
        const sanitizedAccounts: Record<string, StudentAccount> = {};
        for (const [k, v] of Object.entries(parsed.accounts)) {
          if (v && typeof v === 'object') {
            const acc = sanitizeAccount(v, k);
            sanitizedAccounts[acc.accessCode] = acc;
          }
        }
        const codes = Object.keys(sanitizedAccounts);
        const activeCode =
          parsed.activeCode && sanitizedAccounts[normalizeCode(parsed.activeCode)]
            ? normalizeCode(parsed.activeCode)
            : codes[0] || null;
        return {
          version: 2,
          updatedAt: parsed.updatedAt || new Date().toISOString(),
          activeCode,
          accounts: sanitizedAccounts,
        };
      }
    } catch {
      return null;
    }
    return null;
  };

  const fromLocal = tryRead(typeof localStorage !== 'undefined' ? localStorage : undefined, STORAGE_KEY);
  if (fromLocal && Object.keys(fromLocal.accounts).length > 0) return fromLocal;

  const fromSession = tryRead(typeof sessionStorage !== 'undefined' ? sessionStorage : undefined, FALLBACK_KEY);
  if (fromSession && Object.keys(fromSession.accounts).length > 0) return fromSession;

  return {
    version: 2,
    updatedAt: new Date().toISOString(),
    activeCode: null,
    accounts: {},
  };
}

export function saveDatabase(db: LocalDatabase): void {
  const payload = JSON.stringify({
    ...db,
    version: 2,
    updatedAt: new Date().toISOString(),
  });
  try {
    localStorage.setItem(STORAGE_KEY, payload);
  } catch {
    // Ignore storage quota errors
  }
  try {
    sessionStorage.setItem(FALLBACK_KEY, payload);
  } catch {
    // Ignore sessionStorage errors
  }
}

export function touchActivity(account: StudentAccount, addedXp: number): StudentAccount {
  const today = todayISO();
  const yesterday = yesterdayISO();
  let streakDays = account.streakDays;
  let dailyXp = account.dailyXp;

  if (account.lastActiveDate !== today) {
    dailyXp = 0;
    if (account.lastActiveDate === yesterday) {
      streakDays = account.streakDays + 1;
    } else if (account.lastActiveDate < yesterday) {
      streakDays = 1;
    }
  }

  return {
    ...account,
    xp: account.xp + addedXp,
    dailyXp: dailyXp + addedXp,
    streakDays,
    lastActiveDate: today,
  };
}

export function computeUnlockedBadges(account: StudentAccount): string[] {
  const set = new Set<string>(account.unlockedBadges);
  const completedIds = Object.keys(account.lessonResults);
  const realCompleted = Object.values(account.lessonResults).filter((r) => !r.viaPlacement);

  if (account.placementCompleted) set.add('b-placement');
  if (realCompleted.length >= 1) set.add('b-first-lesson');
  if (realCompleted.some((r) => r.bestAccuracy === 100 && r.stars === 3)) set.add('b-perfect');

  const isModuleDone = (modId: string) => {
    const mod = CURRICULUM_MODULES.find((m) => m.id === modId);
    return mod ? mod.lessons.every((l) => Boolean(account.lessonResults[l.id])) : false;
  };

  if (
    isModuleDone('mod-1') &&
    isModuleDone('mod-2') &&
    isModuleDone('mod-3') &&
    isModuleDone('mod-4')
  ) {
    set.add('b-basics');
  }
  if (isModuleDone('mod-5')) set.add('b-binary');
  if (isModuleDone('mod-6')) set.add('b-logic');
  if (account.solvedPracticeIds.length >= 5) set.add('b-coder-5');
  if (account.streakDays >= 3) set.add('b-streak-3');
  if (account.xp >= 500) set.add('b-xp-500');
  if (completedIds.length >= ALL_LESSONS.length) set.add('b-ege-master');

  const passedExamsCount = Object.values(account.examResults || {}).filter((e) => e.passed).length;
  if (passedExamsCount >= 1) set.add('b-exam-first');
  if (passedExamsCount >= 3) set.add('b-exam-3');
  if ((account.solvedFipiIds || []).length >= 5) set.add('b-fipi-5');

  return Array.from(set);
}

export function applyPlacementResult(
  account: StudentAccount,
  level: PlacementLevel,
  score: number,
  skipAutoCredit = false
): StudentAccount {
  const nextResults = { ...account.lessonResults };
  const now = new Date().toISOString();

  if (!skipAutoCredit) {
    for (const mod of CURRICULUM_MODULES) {
      if (mod.minLevelForAutoPass !== null && level >= mod.minLevelForAutoPass) {
        for (const lesson of mod.lessons) {
          if (!nextResults[lesson.id]) {
            nextResults[lesson.id] = {
              lessonId: lesson.id,
              stars: 3,
              bestAccuracy: 100,
              completedAt: now,
              viaPlacement: true,
            };
          }
        }
      }
    }
  }

  const withXp = touchActivity(
    {
      ...account,
      placementCompleted: true,
      placementLevel: level,
      placementScore: score,
      lessonResults: nextResults,
    },
    account.placementCompleted ? 0 : 40
  );

  return {
    ...withXp,
    unlockedBadges: computeUnlockedBadges(withXp),
  };
}

export function recordLessonCompletion(
  account: StudentAccount,
  lessonId: string,
  accuracy: number,
  xpEarned: number,
  challengeId: string
): { updated: StudentAccount; newlyUnlockedBadges: string[] } {
  const prevBadges = new Set(account.unlockedBadges);
  const stars: 1 | 2 | 3 = accuracy >= 95 ? 3 : accuracy >= 70 ? 2 : 1;
  const prev = account.lessonResults[lessonId];

  const lessonResults = {
    ...account.lessonResults,
    [lessonId]: {
      lessonId,
      stars: prev && !prev.viaPlacement ? (Math.max(prev.stars, stars) as 1 | 2 | 3) : stars,
      bestAccuracy: prev && !prev.viaPlacement ? Math.max(prev.bestAccuracy, accuracy) : accuracy,
      completedAt: new Date().toISOString(),
      viaPlacement: false,
    },
  };

  const solvedPracticeIds = account.solvedPracticeIds.includes(challengeId)
    ? account.solvedPracticeIds
    : [...account.solvedPracticeIds, challengeId];

  const withXp = touchActivity(
    {
      ...account,
      lessonResults,
      solvedPracticeIds,
    },
    xpEarned
  );

  const unlockedBadges = computeUnlockedBadges(withXp);
  const newlyUnlockedBadges = unlockedBadges.filter((b) => !prevBadges.has(b));

  return {
    updated: {
      ...withXp,
      unlockedBadges,
    },
    newlyUnlockedBadges,
  };
}

export function recordModuleExamResult(
  account: StudentAccount,
  moduleId: string,
  score: number,
  total: number,
  passed: boolean,
  xpReward: number
): { updated: StudentAccount; newlyUnlockedBadges: string[] } {
  const prevBadges = new Set(account.unlockedBadges);
  const prev = account.examResults?.[moduleId];
  const percent = total > 0 ? Math.round((score / total) * 100) : 0;
  const alreadyPassed = Boolean(prev?.passed);

  const examResults: Record<string, ModuleExamResult> = {
    ...(account.examResults || {}),
    [moduleId]: {
      moduleId,
      passed: alreadyPassed || passed,
      score: prev ? Math.max(prev.score, score) : score,
      total,
      bestPercent: prev ? Math.max(prev.bestPercent, percent) : percent,
      attempts: (prev?.attempts || 0) + 1,
      completedAt: new Date().toISOString(),
    },
  };

  const earnedXp = passed ? (alreadyPassed ? 25 : xpReward) : Math.max(10, score * 5);
  const withXp = touchActivity(
    {
      ...account,
      examResults,
    },
    earnedXp
  );

  const unlockedBadges = computeUnlockedBadges(withXp);
  const newlyUnlockedBadges = unlockedBadges.filter((b) => !prevBadges.has(b));

  return {
    updated: {
      ...withXp,
      unlockedBadges,
    },
    newlyUnlockedBadges,
  };
}

export function recordFipiAttempt(
  account: StudentAccount,
  taskId: string,
  isCorrect: boolean,
  answerText: string,
  xpReward: number
): { updated: StudentAccount; newlyUnlockedBadges: string[]; earnedXp: number } {
  const prevBadges = new Set(account.unlockedBadges);
  const prevSolved = (account.solvedFipiIds || []).includes(taskId);
  const prevAttempt = account.fipiAttempts?.[taskId];

  const solvedFipiIds =
    isCorrect && !prevSolved
      ? [...(account.solvedFipiIds || []), taskId]
      : account.solvedFipiIds || [];

  const fipiAttempts: Record<string, FipiAttempt> = {
    ...(account.fipiAttempts || {}),
    [taskId]: {
      attempts: (prevAttempt?.attempts || 0) + 1,
      solved: prevSolved || isCorrect,
      solvedAt: isCorrect ? prevAttempt?.solvedAt || new Date().toISOString() : prevAttempt?.solvedAt,
      lastAnswer: answerText,
    },
  };

  const earnedXp = isCorrect ? (prevSolved ? 5 : xpReward) : 0;
  const withXp = touchActivity(
    {
      ...account,
      solvedFipiIds,
      fipiAttempts,
    },
    earnedXp
  );

  const unlockedBadges = computeUnlockedBadges(withXp);
  const newlyUnlockedBadges = unlockedBadges.filter((b) => !prevBadges.has(b));

  return {
    updated: {
      ...withXp,
      unlockedBadges,
    },
    newlyUnlockedBadges,
    earnedXp,
  };
}

export function isLessonUnlocked(account: StudentAccount, lessonIndex: number): boolean {
  if (lessonIndex === 0) return true;
  const lesson = ALL_LESSONS[lessonIndex];
  if (account.lessonResults[lesson.id]) return true;
  const prevLesson = ALL_LESSONS[lessonIndex - 1];
  return Boolean(account.lessonResults[prevLesson.id]);
}

export function getNextRecommendedLessonId(account: StudentAccount): string {
  for (const lesson of ALL_LESSONS) {
    if (!account.lessonResults[lesson.id]) return lesson.id;
  }
  return ALL_LESSONS[ALL_LESSONS.length - 1].id;
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportAccountPayload(account: StudentAccount) {
  return {
    app: 'PitonEGE',
    version: 2,
    exportedAt: new Date().toISOString(),
    activeCode: account.accessCode,
    account,
    accounts: { [account.accessCode]: account },
  };
}

function accountProgressScore(acc: StudentAccount): number {
  return (
    Object.keys(acc.lessonResults).length * 1000 +
    Object.keys(acc.examResults || {}).length * 500 +
    (acc.solvedFipiIds || []).length * 150 +
    acc.solvedPracticeIds.length * 100 +
    acc.xp
  );
}

/**
 * Imports any PitonEGE JSON save file (v1 multi-account, v2 single-account, or raw StudentAccount),
 * restores all progress, sets the restored profile as active, and persists synchronously.
 */
export function mergeImportedSave(
  rawJson: string,
  currentDb: LocalDatabase
): { ok: true; db: LocalDatabase; account: StudentAccount; message: string } | { ok: false; message: string } {
  try {
    const cleanJson = rawJson.replace(/^\uFEFF/, '').trim();
    const parsed = JSON.parse(cleanJson);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, message: 'Файл не является сохранением ПитонЕГЭ.' };
    }

    const candidates: StudentAccount[] = [];

    // Format A: v2 explicit `account` object
    if (parsed.account && typeof parsed.account === 'object') {
      candidates.push(sanitizeAccount(parsed.account, parsed.activeCode || 'STUDENT'));
    }

    // Format B: v1/v2 `accounts` map
    if (parsed.accounts && typeof parsed.accounts === 'object') {
      for (const [rawCode, acc] of Object.entries(parsed.accounts)) {
        if (acc && typeof acc === 'object') {
          candidates.push(sanitizeAccount(acc as Partial<StudentAccount>, rawCode));
        }
      }
    }

    // Format C: Direct raw StudentAccount JSON
    if (
      candidates.length === 0 &&
      ('lessonResults' in parsed || 'xp' in parsed || 'accessCode' in parsed)
    ) {
      candidates.push(sanitizeAccount(parsed as Partial<StudentAccount>, 'STUDENT'));
    }

    if (candidates.length === 0) {
      return { ok: false, message: 'В файле не найден профиль с прогрессом.' };
    }

    // Pick the activeCode match if it has progress, otherwise the richest profile in the file
    const preferredCode = parsed.activeCode ? normalizeCode(String(parsed.activeCode)) : null;
    const sortedByProgress = [...candidates].sort(
      (a, b) => accountProgressScore(b) - accountProgressScore(a)
    );
    const preferredMatch = preferredCode
      ? candidates.find((c) => c.accessCode === preferredCode)
      : undefined;

    const chosen =
      preferredMatch && accountProgressScore(preferredMatch) >= accountProgressScore(sortedByProgress[0])
        ? preferredMatch
        : sortedByProgress[0];

    const nextAccounts: Record<string, StudentAccount> = { ...currentDb.accounts };
    for (const c of candidates) {
      nextAccounts[c.accessCode] = c;
    }

    const nextDb: LocalDatabase = {
      version: 2,
      updatedAt: new Date().toISOString(),
      activeCode: chosen.accessCode,
      accounts: nextAccounts,
    };

    // Persist immediately so even an instant refresh keeps the restored profile
    saveDatabase(nextDb);

    const lessonsDone = Object.keys(chosen.lessonResults).length;
    return {
      ok: true,
      db: nextDb,
      account: chosen,
      message: `Прогресс загружен: ${chosen.name} · пройдено ${lessonsDone} из ${ALL_LESSONS.length} уроков · ${chosen.xp} XP`,
    };
  } catch {
    return { ok: false, message: 'Не удалось прочитать файл сохранения. Проверьте формат JSON.' };
  }
}
