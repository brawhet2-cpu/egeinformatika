export type PlacementLevel = 1 | 2 | 3;

export type MascotMood =
  | 'idle'
  | 'talk'
  | 'celebrate'
  | 'thinking'
  | 'react'
  | 'encourage';

export type NavTab = 'path' | 'theory' | 'trainer' | 'achievements';

export type CoursePart = 'python' | 'ege';

export interface TheoryVisualStep {
  label: string;
  value: string;
}

export interface TheoryBlock {
  title: string;
  lead: string;
  explanation: string;
  visualSteps?: TheoryVisualStep[];
  code: string;
  takeaway: string;
}

export interface QuizQuestion {
  id: string;
  type: 'choice' | 'output' | 'fill';
  prompt: string;
  codeSnippet?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface PredictActivity {
  kind: 'predict';
  id: string;
  title: string;
  prompt: string;
  code: string;
  expectedOutput: string;
  hint: string;
  explanation: string;
}

export interface BugfixActivity {
  kind: 'bugfix';
  id: string;
  title: string;
  prompt: string;
  lines: string[];
  bugLineIndex: number;
  fixOptions: string[];
  correctFixIndex: number;
  explanation: string;
}

export interface OrderActivity {
  kind: 'order';
  id: string;
  title: string;
  prompt: string;
  correctLines: string[];
  explanation: string;
}

export interface MatchActivity {
  kind: 'match';
  id: string;
  title: string;
  prompt: string;
  pairs: { left: string; right: string }[];
  explanation: string;
}

export type InteractiveActivity =
  | PredictActivity
  | BugfixActivity
  | OrderActivity
  | MatchActivity;

export interface LessonDialogueConfig {
  openingHook: string;
  studentPrompts: [string, string, string];
  mascotReactionOnRun: string;
  formatLabel: string;
  activities: InteractiveActivity[];
  /** Custom step flow order using 'theory:0', 'theory:1', 'activity:0', 'activity:1', 'quiz:0', 'quiz:1', 'challenge' */
  flow?: string[];
}

export interface CodeTestCase {
  id: string;
  label: string;
  stdin?: string;
  expectedStdout: string;
}

export interface CodeChallenge {
  id: string;
  title: string;
  egeNumber?: number;
  difficulty: 'Базовый' | 'Средний' | 'ЕГЭ';
  description: string;
  starterCode: string;
  hint: string;
  solution: string;
  testCases: CodeTestCase[];
  xpReward: number;
}

export interface Lesson {
  id: string;
  moduleId: string;
  part: CoursePart;
  order: number;
  title: string;
  subtitle: string;
  egeTag?: string;
  durationMin: number;
  xpReward: number;
  theory: TheoryBlock[];
  quizzes: QuizQuestion[];
  challenge: CodeChallenge;
}

export interface CurriculumModule {
  id: string;
  order: number;
  part: CoursePart;
  title: string;
  subtitle: string;
  stageLabel: string;
  accentColor: 'teal' | 'blue' | 'violet' | 'amber' | 'indigo' | 'emerald' | 'rose';
  minLevelForAutoPass: PlacementLevel | null;
  lessons: Lesson[];
}

export interface PlacementQuestion {
  id: string;
  levelWeight: 1 | 2 | 3;
  topic: string;
  prompt: string;
  code?: string;
  options: string[];
  correctIndex: number;
}

export interface BadgeDef {
  id: string;
  title: string;
  description: string;
  icon: 'rocket' | 'compass' | 'layers' | 'binary' | 'cpu' | 'flame' | 'star' | 'code' | 'trophy' | 'shield';
  conditionText: string;
}

export interface LessonResult {
  lessonId: string;
  stars: 1 | 2 | 3;
  bestAccuracy: number;
  completedAt: string;
  viaPlacement?: boolean;
}

export interface StudentAccount {
  accessCode: string;
  name: string;
  placementCompleted: boolean;
  placementLevel: PlacementLevel;
  placementScore: number;
  xp: number;
  dailyXp: number;
  dailyGoal: number;
  streakDays: number;
  lastActiveDate: string;
  lessonResults: Record<string, LessonResult>;
  solvedPracticeIds: string[];
  unlockedBadges: string[];
  savedCode: Record<string, string>;
  createdAt: string;
}

export interface LocalDatabase {
  version: number;
  updatedAt: string;
  activeCode: string | null;
  accounts: Record<string, StudentAccount>;
}

export interface PythonRunResult {
  stdout: string;
  error: string | null;
  durationMs: number;
}

export interface TestCaseRunResult {
  testId: string;
  label: string;
  passed: boolean;
  expected: string;
  actual: string;
  error: string | null;
}
