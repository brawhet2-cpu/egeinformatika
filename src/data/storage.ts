import { ALL_LESSONS, CURRICULUM_MODULES } from './curriculum';
import { LocalDatabase, PlacementLevel, StudentAccount } from '../types';

export const MAX_STUDENTS = 20;
const STORAGE_KEY = 'pitonege_local_db_v1';

export const PRESET_ACCESS_CODES: string[] = Array.from(
  { length: MAX_STUDENTS },
  (_, i) => `PY-${String(i + 1).padStart(2, '0')}`
);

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
  return raw.trim().toUpperCase().replace(/[^A-ZА-ЯЁ0-9_-]/g, '').slice(0, 16);
}

export function createStudentAccount(accessCode: string, name: string): StudentAccount {
  const today = todayISO();
  return {
    accessCode,
    name: name.trim() || `Ученик ${accessCode}`,
    placementCompleted: false,
    placementLevel: 1,
    placementScore: 0,
    xp: 0,
    dailyXp: 0,
    dailyGoal: 120,
    streakDays: 1,
    lastActiveDate: today,
    lessonResults: {},
    solvedPracticeIds: [],
    unlockedBadges: [],
    savedCode: {},
    createdAt: new Date().toISOString(),
  };
}

export function loadDatabase(): LocalDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalDatabase;
      if (parsed && typeof parsed === 'object' && parsed.accounts && typeof parsed.accounts === 'object') {
        return parsed;
      }
    }
  } catch {
    // Ignore corrupted storage and initialize fresh DB
  }
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    activeCode: null,
    accounts: {},
  };
}

export function saveDatabase(db: LocalDatabase): void {
  try {
    const updated: LocalDatabase = {
      ...db,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Storage quota exceeded or unavailable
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
  URL.revokeObjectURL(url);
}

export function exportDatabasePayload(db: LocalDatabase, singleCode?: string) {
  if (singleCode && db.accounts[singleCode]) {
    return {
      app: 'PitonEGE',
      version: 1,
      exportedAt: new Date().toISOString(),
      scope: 'student',
      accounts: { [singleCode]: db.accounts[singleCode] },
      activeCode: singleCode,
    };
  }
  return {
    app: 'PitonEGE',
    version: 1,
    exportedAt: new Date().toISOString(),
    scope: 'class',
    accounts: db.accounts,
    activeCode: db.activeCode,
  };
}

export function mergeImportedSave(
  rawJson: string,
  currentDb: LocalDatabase
): { ok: true; db: LocalDatabase; message: string } | { ok: false; message: string } {
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object' || !parsed.accounts || typeof parsed.accounts !== 'object') {
      return { ok: false, message: 'Файл не похож на сохранение ПитонЕГЭ.' };
    }
    const mergedAccounts: Record<string, StudentAccount> = { ...currentDb.accounts };
    let importedCount = 0;
    let lastCode: string | null = null;

    for (const [rawCode, acc] of Object.entries(parsed.accounts)) {
      const code = normalizeCode(rawCode);
      if (!code || !acc || typeof acc !== 'object') continue;
      if (!(code in mergedAccounts) && Object.keys(mergedAccounts).length >= MAX_STUDENTS) {
        continue;
      }
      const candidate = acc as Partial<StudentAccount>;
      const base = createStudentAccount(code, candidate.name || `Ученик ${code}`);
      mergedAccounts[code] = {
        ...base,
        ...candidate,
        accessCode: code,
        lessonResults: candidate.lessonResults && typeof candidate.lessonResults === 'object' ? candidate.lessonResults : {},
        solvedPracticeIds: Array.isArray(candidate.solvedPracticeIds) ? candidate.solvedPracticeIds : [],
        unlockedBadges: Array.isArray(candidate.unlockedBadges) ? candidate.unlockedBadges : [],
        savedCode: candidate.savedCode && typeof candidate.savedCode === 'object' ? candidate.savedCode : {},
      };
      importedCount++;
      lastCode = code;
    }

    if (importedCount === 0) {
      return { ok: false, message: 'Не удалось найти профили учеников в этом файле (или достигнут лимит 20).' };
    }

    const nextActive =
      parsed.activeCode && mergedAccounts[normalizeCode(parsed.activeCode)]
        ? normalizeCode(parsed.activeCode)
        : lastCode || currentDb.activeCode;

    return {
      ok: true,
      db: {
        version: 1,
        updatedAt: new Date().toISOString(),
        activeCode: nextActive,
        accounts: mergedAccounts,
      },
      message: `Загружено профилей: ${importedCount}. Прогресс восстановлен!`,
    };
  } catch {
    return { ok: false, message: 'Ошибка чтения файла JSON. Проверьте формат файла.' };
  }
}

export function encodePortableCode(account: StudentAccount): string {
  const payload = JSON.stringify({
    c: account.accessCode,
    n: account.name,
    p: account.placementCompleted ? 1 : 0,
    l: account.placementLevel,
    s: account.placementScore,
    x: account.xp,
    d: account.streakDays,
    r: account.lessonResults,
    pr: account.solvedPracticeIds,
    b: account.unlockedBadges,
  });
  const bytes = new TextEncoder().encode(payload);
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return 'PYEGE1:' + btoa(bin);
}

export function decodePortableCode(token: string): StudentAccount | null {
  try {
    const clean = token.trim();
    if (!clean.startsWith('PYEGE1:')) return null;
    const bin = atob(clean.slice(7));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    const code = normalizeCode(String(parsed.c || ''));
    if (!code) return null;
    const base = createStudentAccount(code, String(parsed.n || ''));
    return {
      ...base,
      placementCompleted: Boolean(parsed.p),
      placementLevel: ([1, 2, 3].includes(parsed.l) ? parsed.l : 1) as PlacementLevel,
      placementScore: Number(parsed.s) || 0,
      xp: Number(parsed.x) || 0,
      streakDays: Math.max(1, Number(parsed.d) || 1),
      lessonResults: parsed.r && typeof parsed.r === 'object' ? parsed.r : {},
      solvedPracticeIds: Array.isArray(parsed.pr) ? parsed.pr : [],
      unlockedBadges: Array.isArray(parsed.b) ? parsed.b : [],
    };
  } catch {
    return null;
  }
}
