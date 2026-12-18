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

export interface FillBlanksActivity {
  kind: 'fill_blanks';
  id: string;
  title: string;
  prompt: string;
  /** Code template where each {{0}}, {{1}}, ... marks an interactive slot */
  template: string;
  /** Exact correct token for each slot index */
  answers: string[];
  /** Extra distractor tokens mixed into the chip bank */
  distractors: string[];
  hint: string;
  explanation: string;
  /** Optional stdin when user runs the completed code */
  runStdin?: string;
}

export interface TraceCell {
  value: string;
  editable?: boolean;
}

export interface TraceRow {
  step: string;
  cells: TraceCell[];
}

export interface TraceActivity {
  kind: 'trace';
  id: string;
  title: string;
  prompt: string;
  code: string;
  columns: string[];
  rows: TraceRow[];
  hint: string;
  explanation: string;
}

export interface TrueFalseStatement {
  text: string;
  isTrue: boolean;
  reason: string;
}

export interface TrueFalseActivity {
  kind: 'true_false';
  id: string;
  title: string;
  prompt: string;
  statements: TrueFalseStatement[];
  explanation: string;
}

export interface ClassifyItem {
  id: string;
  label: string;
  bucketId: string;
}

export interface ClassifyActivity {
  kind: 'classify';
  id: string;
  title: string;
  prompt: string;
  buckets: { id: string; label: string; hint?: string }[];
  items: ClassifyItem[];
  explanation: string;
}

export interface SpotDiffActivity {
  kind: 'spot_diff';
  id: string;
  title: string;
  prompt: string;
  optionA: { label: string; code: string };
  optionB: { label: string; code: string };
  correctSide: 'A' | 'B';
  hint: string;
  explanation: string;
  runStdin?: string;
}

export type InteractiveActivity =
  | PredictActivity
  | BugfixActivity
  | OrderActivity
  | MatchActivity
  | FillBlanksActivity
  | TraceActivity
  | TrueFalseActivity
  | ClassifyActivity
  | SpotDiffActivity;

export interface BlockDialogueCopy {
  studentPrompts: [string, string, string];
  mascotReactionOnRun: string;
}

export interface LessonDialogueConfig {
  openingHook: string;
  studentPrompts: [string, string, string];
  mascotReactionOnRun: string;
  /** Per-theory-block overrides indexed by theory blockIndex (0, 1, ...) */
  blockDialogues?: BlockDialogueCopy[];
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

export interface ModuleExamResult {
  moduleId: string;
  passed: boolean;
  score: number;
  total: number;
  bestPercent: number;
  attempts: number;
  completedAt: string;
}

export interface ModuleExamChoiceQuestion {
  kind: 'choice' | 'code_choice';
  id: string;
  topicTag: string;
  prompt: string;
  codeSnippet?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ModuleExamShortAnswerQuestion {
  kind: 'short_answer';
  id: string;
  topicTag: string;
  prompt: string;
  codeSnippet?: string;
  acceptedAnswers: string[];
  placeholder?: string;
  explanation: string;
}

export interface ModuleExamCodeQuestion {
  kind: 'code';
  id: string;
  topicTag: string;
  prompt: string;
  challenge: CodeChallenge;
  explanation: string;
}

export type ModuleExamQuestion =
  | ModuleExamChoiceQuestion
  | ModuleExamShortAnswerQuestion
  | ModuleExamCodeQuestion;

export interface ModuleExam {
  moduleId: string;
  title: string;
  subtitle: string;
  durationMin: number;
  passPercent: number;
  xpReward: number;
  questions: ModuleExamQuestion[];
}

export type FipiDifficulty = 'Базовый' | 'Повышенный' | 'Высокий';

export type FipiVisual =
  | {
      kind: 'truth_table';
      headers: string[];
      rows: string[][];
      caption?: string;
    }
  | {
      kind: 'algorithm';
      title: string;
      lines: string[];
    }
  | {
      kind: 'graph';
      nodes: { id: string; x: number; y: number }[];
      edges: [string, string][];
      matrixHeaders: string[];
      matrixRows: string[][];
      caption?: string;
    }
  | {
      kind: 'code_table';
      headers: string[];
      rows: string[][];
      caption?: string;
    }
  | {
      kind: 'dataset';
      label: string;
      preview: string;
      note?: string;
    };

export interface FipiTask {
  id: string;
  egeNumber: number;
  fipiCode: string;
  title: string;
  topic: string;
  difficulty: FipiDifficulty;
  estimatedMin: number;
  xpReward: number;
  statement: string[];
  visual?: FipiVisual;
  answerPrompt: string;
  answerPlaceholder: string;
  acceptedAnswers: string[];
  hint: string;
  explanation: string[];
  starterCode: string;
  solutionCode?: string;
}

export interface FipiAttempt {
  attempts: number;
  solved: boolean;
  solvedAt?: string;
  lastAnswer?: string;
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
  examResults: Record<string, ModuleExamResult>;
  solvedPracticeIds: string[];
  solvedFipiIds: string[];
  fipiAttempts: Record<string, FipiAttempt>;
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
