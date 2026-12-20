import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Flame,
  HelpCircle,
  Lightbulb,
  Palette,
  Play,
  RotateCcw,
  ThumbsUp,
} from 'lucide-react';
import {
  BUBBLE_SHAPES,
  BUBBLE_SURFACES,
  CHARACTER_MODES,
  CHAT_WALLPAPERS,
  getBubbleClasses,
  useChatTheme,
} from '../data/chatTheme';
import { LessonTipPack } from '../data/lessonTips';
import { runPython } from '../engine/pythonRunner';
import { MascotMood, TheoryBlock } from '../types';
import {
  MiniFaceMood,
  PaitikChatAvatar,
  shouldShowChatCharacters,
  StudentChatAvatar,
} from './ChatBubbleChrome';
import { MascotSvg } from './Mascot';
import { EASE_OUT, SPRING_GENTLE, SPRING_SNAPPY, SpotlightCard } from './MotionPrimitives';

const CHAT_REACTIONS = [
  { id: 'fire', label: 'Интересно', icon: Flame },
  { id: 'like', label: 'Понятно', icon: ThumbsUp },
  { id: 'idea', label: 'Запомню', icon: Lightbulb },
] as const;

const TURN_LABELS = ['Идея', 'Разбор', 'Практика', 'Итог'] as const;

interface MascotDialogueProps {
  lessonTitle: string;
  block: TheoryBlock;
  blockIndex: number;
  totalBlocks: number;
  openingHook?: string;
  studentPrompts?: [string, string, string];
  mascotReactionOnRun?: string;
  tipPack?: LessonTipPack;
  canGoPrev?: boolean;
  onPrev?: () => void;
  onContinue: () => void;
}

export function MascotDialogue({
  lessonTitle,
  block,
  blockIndex,
  totalBlocks,
  openingHook,
  studentPrompts = [
    'Как это устроено подробнее?',
    'Покажи пример в коде',
    'Что здесь важно запомнить?',
  ],
  mascotReactionOnRun = 'Код выполнился без ошибок — обрати внимание на вывод в консоли.',
  tipPack,
  canGoPrev = false,
  onPrev,
  onContinue,
}: MascotDialogueProps) {
  const { theme, updateTheme } = useChatTheme();
  const bubbles = getBubbleClasses(theme.bubbleShape, theme.bubbleSurface);
  const showChars = shouldShowChatCharacters(theme.characterMode);
  const isTikTok = theme.characterMode === 'tiktok';

  const [turn, setTurn] = useState(0);
  const [typedChars, setTypedChars] = useState(0);
  const [editableCode, setEditableCode] = useState(block.code);
  const [snippetOut, setSnippetOut] = useState<{ out: string; err: string | null } | null>(null);
  const [hasEditedCode, setHasEditedCode] = useState(false);

  const [msgReactions, setMsgReactions] = useState<Record<number, string>>({});
  const [showSimpleAnalogy, setShowSimpleAnalogy] = useState(false);
  const [showLifehack, setShowLifehack] = useState(false);
  const [showPitfall, setShowPitfall] = useState(false);
  const [showThemePanel, setShowThemePanel] = useState(false);
  const [mascotWiggle, setMascotWiggle] = useState(false);
  const [impulseNonce, setImpulseNonce] = useState(0);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const wiggleTimerRef = useRef<number | null>(null);

  const hookText =
    blockIndex === 0 && openingHook ? `${openingHook} ${block.lead}` : block.lead;

  const currentMascotText =
    turn === 0
      ? hookText
      : turn === 1
      ? block.explanation
      : turn === 2
      ? 'Попробуй прямо здесь: запусти пример или поменяй числа в коде и посмотри на вывод.'
      : `Главное правило: ${block.takeaway}`;

  const isTyping = typedChars < currentMascotText.length;

  useEffect(() => {
    setTurn(0);
    setTypedChars(0);
    setEditableCode(block.code);
    setHasEditedCode(false);
    setSnippetOut(null);
    setMsgReactions({});
    setShowSimpleAnalogy(false);
    setShowLifehack(false);
    setShowPitfall(false);
  }, [block.title, block.code, blockIndex]);

  useEffect(() => {
    return () => {
      if (wiggleTimerRef.current !== null) window.clearTimeout(wiggleTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setTypedChars(0);
    const total = currentMascotText.length;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTypedChars(total);
      return;
    }
    const id = window.setInterval(() => {
      setTypedChars((prev) => {
        if (prev >= total) {
          window.clearInterval(id);
          return total;
        }
        return Math.min(total, prev + 8);
      });
    }, 42);
    return () => window.clearInterval(id);
  }, [turn, currentMascotText]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [turn, snippetOut, showSimpleAnalogy]);

  const activeMood: MascotMood = snippetOut?.err
    ? 'encourage'
    : snippetOut && !snippetOut.err
    ? 'react'
    : turn === 3 && !isTyping
    ? 'react'
    : isTyping
    ? 'talk'
    : showSimpleAnalogy || turn === 1 || turn === 2
    ? 'thinking'
    : 'idle';

  const triggerReaction = () => {
    setMascotWiggle(true);
    setImpulseNonce((n) => n + 1);
    if (wiggleTimerRef.current !== null) window.clearTimeout(wiggleTimerRef.current);
    wiggleTimerRef.current = window.setTimeout(() => setMascotWiggle(false), 1850);
  };

  const handleToggleReaction = (msgIdx: number, reactionId: string) => {
    setMsgReactions((prev) => {
      if (prev[msgIdx] === reactionId) {
        const copy = { ...prev };
        delete copy[msgIdx];
        return copy;
      }
      return { ...prev, [msgIdx]: reactionId };
    });
    triggerReaction();
  };

  const handleRunSnippet = () => {
    const res = runPython(editableCode);
    setSnippetOut({ out: res.stdout, err: res.error });
    if (!res.error) triggerReaction();
  };

  const handleAdvanceTurn = () => {
    if (isTyping) {
      setTypedChars(currentMascotText.length);
      return;
    }
    if (turn < 3) {
      setTurn((t) => t + 1);
    } else {
      onContinue();
    }
  };

  const handleRevealAll = () => {
    setTurn(3);
    setTypedChars(block.takeaway.length + 40);
  };

  const renderReactionBar = (msgIdx: number, extraAction?: ReactNode) => {
    const chosen = msgReactions[msgIdx];
    return (
      <div className="flex flex-wrap items-center gap-1.5 pl-0.5 pt-1">
        {CHAT_REACTIONS.map((item) => {
          const ReactionIcon = item.icon;
          const active = chosen === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              onClick={() => handleToggleReaction(msgIdx, item.id)}
              whileTap={{ scale: 0.94 }}
              transition={SPRING_SNAPPY}
              aria-pressed={active}
              aria-label={item.label}
              title={item.label}
              className={`h-7 px-2 rounded-lg border text-xs inline-flex items-center gap-1 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#15282C] border-[#67D5CF]/50 text-[#67D5CF]'
                  : 'bg-[#141A21] border-white/[0.08] text-[#7A8694] hover:text-[#EDF2F5] hover:bg-[#1B232C]'
              }`}
            >
              <ReactionIcon className="w-3.5 h-3.5" strokeWidth={1.5} />
              {active && <span className="font-mono text-[11px] tabular-nums">1</span>}
            </motion.button>
          );
        })}
        {extraAction}
      </div>
    );
  };

  const renderMascotRow = (
    faceMood: MiniFaceMood,
    label: string,
    body: ReactNode,
    footer?: ReactNode,
    fullWidth = false
  ) => (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={SPRING_GENTLE}
      className={`flex items-end gap-3 ${fullWidth ? 'w-full' : 'max-w-[96%]'}`}
    >
      {showChars && (
        <div className="shrink-0">
          <PaitikChatAvatar mood={faceMood} tiktok={isTikTok} />
        </div>
      )}
      <div className="flex-1 min-w-0 flex flex-col items-start gap-1.5">
        <span className="text-[11px] font-medium text-[#7A8694] pl-0.5">{label}</span>
        <div className="w-full">{body}</div>
        {footer}
      </div>
    </motion.div>
  );

  const renderStudentRow = (promptText: string) => (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.24, ease: EASE_OUT }}
      className="flex items-end justify-end gap-3"
    >
      <div className={`max-w-[82%] px-4 py-2.5 text-xs sm:text-sm font-medium ${bubbles.studentBubble}`}>
        {promptText}
      </div>
      {showChars && (
        <div className="shrink-0">
          <StudentChatAvatar tiktok={isTikTok} />
        </div>
      )}
    </motion.div>
  );

  const codeLineCount = Math.max(3, editableCode.split('\n').length);
  const wallpaperClass = `chat-wp-${theme.wallpaper}`;

  return (
    <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Companion Stage — Paitik CRT Monitor Frame */}
      <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
        <SpotlightCard className="rounded-2xl overflow-hidden">
          <div className="px-4 py-2.5 bg-[#181F28] border-b border-white/[0.08] flex items-center justify-between text-[11px] font-mono text-[#7A8694]">
            <span>Пайтик</span>
            <span className="tabular-nums">Этап {turn + 1} / 4</span>
          </div>
          <div className="crt-stage px-4 pt-4 pb-5">
            <div className="flex flex-col items-center">
              <div
                onClick={triggerReaction}
                className="w-40 h-[168px] sm:w-44 sm:h-[185px] lg:w-full lg:max-w-[260px] lg:h-auto lg:aspect-[360/380] flex items-center justify-center cursor-pointer"
              >
                <MascotSvg
                  mood={activeMood}
                  speaking={isTyping}
                  wiggling={mascotWiggle}
                  impulseNonce={impulseNonce}
                  roam
                />
              </div>

              <div className="w-full pt-3.5 mt-1 border-t border-white/[0.08] grid grid-cols-4 gap-1.5">
                {TURN_LABELS.map((label, idx) => {
                  const reached = idx <= turn;
                  const current = idx === turn;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        if (idx > turn) {
                          setTurn(idx);
                        }
                      }}
                      className="text-center space-y-1.5 cursor-pointer group"
                    >
                      <div
                        className={`h-1 rounded-full transition-colors ${
                          current
                            ? 'bg-[#EDF2F5]'
                            : reached
                            ? 'bg-[#67D5CF]'
                            : 'bg-[#1B232C] group-hover:bg-[#2A3543]'
                        }`}
                      />
                      <div
                        className={`text-[11px] transition-colors ${
                          current
                            ? 'text-[#EDF2F5] font-medium'
                            : reached
                            ? 'text-[#97A3B0]'
                            : 'text-[#525C68] group-hover:text-[#97A3B0]'
                        }`}
                      >
                        {label}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </SpotlightCard>

        {/* Helpful Lesson Tools on Desktop Sidebar */}
        {tipPack && (
          <div className="hidden lg:block surface-card rounded-2xl p-4 space-y-2">
            <div className="text-xs text-[#97A3B0] px-1">Полезно по теме</div>

            <button
              type="button"
              onClick={() => setShowLifehack((v) => !v)}
              className={`w-full h-10 flex items-center justify-between gap-2 px-3 rounded-lg border text-left text-xs font-medium cursor-pointer transition-colors ${
                showLifehack
                  ? 'bg-[#EDF2F5] border-[#EDF2F5] text-[#0E1217]'
                  : 'bg-[#181F28] border-white/[0.08] text-[#EDF2F5] hover:bg-[#1F2833]'
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Lightbulb className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                <span className="truncate">{tipPack.lifehackTitle}</span>
              </span>
              <span className="text-[11px] opacity-70 shrink-0">
                {showLifehack ? 'Скрыть' : 'Открыть'}
              </span>
            </button>

            <AnimatePresence>
              {showLifehack && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.22, ease: EASE_OUT }}
                  className="overflow-hidden"
                >
                  <div className="bg-[#0F151B] border border-white/[0.08] rounded-xl p-3.5 space-y-2 text-xs text-[#D8E1E8]">
                    <p className="leading-relaxed text-[#97A3B0]">{tipPack.lifehack}</p>
                    <div className="bg-[#090C10] border border-white/[0.08] rounded-lg px-3 py-2 font-mono text-[11px] text-[#EDF2F5] overflow-x-auto">
                      {tipPack.quickFormula}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={() => setShowPitfall((v) => !v)}
              className={`w-full h-10 flex items-center justify-between gap-2 px-3 rounded-lg border text-left text-xs font-medium cursor-pointer transition-colors ${
                showPitfall
                  ? 'bg-[#EDF2F5] border-[#EDF2F5] text-[#0E1217]'
                  : 'bg-[#181F28] border-white/[0.08] text-[#EDF2F5] hover:bg-[#1F2833]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                <span>Частая ошибка</span>
              </span>
              <span className="text-[11px] opacity-70 shrink-0">
                {showPitfall ? 'Скрыть' : 'Открыть'}
              </span>
            </button>

            <AnimatePresence>
              {showPitfall && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.22, ease: EASE_OUT }}
                  className="overflow-hidden"
                >
                  <div className="bg-[#0F151B] border border-white/[0.08] rounded-xl p-3.5 text-xs text-[#D8E1E8] leading-relaxed">
                    {tipPack.pitfall}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </aside>

      {/* Right Main Editorial Lesson Dialogue */}
      <div className="lg:col-span-8 surface-card rounded-2xl overflow-hidden">
        {/* Header — starts directly with H1 */}
        <div className="px-5 sm:px-7 py-5 border-b border-white/[0.08] bg-[#181F28]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <h1 className="text-xl sm:text-2xl font-medium tracking-[-0.015em] text-[#EDF2F5] leading-snug">
                {block.title}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#97A3B0]">
                <span className="font-mono text-[#67D5CF] tabular-nums">
                  Теория · {blockIndex + 1} / {totalBlocks}
                </span>
                <span aria-hidden="true" className="text-[#525C68]">·</span>
                <span className="truncate">{lessonTitle}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setShowThemePanel((v) => !v)}
                className={`h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                  showThemePanel
                    ? 'bg-[#EDF2F5] border-[#EDF2F5] text-[#0E1217]'
                    : 'bg-[#141A21] border-white/[0.08] text-[#97A3B0] hover:text-[#EDF2F5] hover:bg-[#1B232C]'
                }`}
              >
                <Palette className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Оформление</span>
              </button>

              {turn < 3 && (
                <button
                  type="button"
                  onClick={handleRevealAll}
                  className="text-xs text-[#97A3B0] hover:text-[#EDF2F5] underline underline-offset-4 cursor-pointer"
                >
                  Показать сразу
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Chat Appearance Customizer */}
        <AnimatePresence>
          {showThemePanel && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.24, ease: EASE_OUT }}
              className="overflow-hidden bg-[#10151B] border-b border-white/[0.08]"
            >
              <div className="px-5 sm:px-7 py-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#EDF2F5]">
                    Тема чата · сохраняется для всех уроков
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowThemePanel(false)}
                    className="text-xs text-[#97A3B0] hover:text-[#EDF2F5] cursor-pointer"
                  >
                    Готово
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] text-[#97A3B0]">Фон чата</div>
                  <div className="flex flex-wrap gap-2">
                    {CHAT_WALLPAPERS.map((wp) => {
                      const active = theme.wallpaper === wp.id;
                      return (
                        <button
                          key={wp.id}
                          type="button"
                          onClick={() => updateTheme({ wallpaper: wp.id })}
                          className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#1B232C] border-[#67D5CF] text-[#EDF2F5]'
                              : 'bg-[#141A21] border-white/[0.08] text-[#97A3B0] hover:text-[#EDF2F5]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="w-3.5 h-3.5 rounded border border-white/[0.18] shrink-0"
                            style={{
                              background: wp.previewBg,
                              backgroundSize: wp.id === 'grid' ? '7px 7px' : 'cover',
                            }}
                          />
                          <span>{wp.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <div className="text-[11px] text-[#97A3B0]">Форма пузырей</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {BUBBLE_SHAPES.map((sh) => {
                        const active = theme.bubbleShape === sh.id;
                        return (
                          <button
                            key={sh.id}
                            type="button"
                            onClick={() => updateTheme({ bubbleShape: sh.id })}
                            className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#EDF2F5] border-[#EDF2F5] text-[#0E1217]'
                                : 'bg-[#141A21] border-white/[0.08] text-[#97A3B0] hover:text-[#EDF2F5]'
                            }`}
                          >
                            {sh.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] text-[#97A3B0]">Фактура</div>
                    <div className="flex flex-wrap gap-1.5">
                      {BUBBLE_SURFACES.map((sf) => {
                        const active = theme.bubbleSurface === sf.id;
                        return (
                          <button
                            key={sf.id}
                            type="button"
                            onClick={() => updateTheme({ bubbleSurface: sf.id })}
                            className={`flex-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                              active
                                ? 'bg-[#EDF2F5] border-[#EDF2F5] text-[#0E1217]'
                                : 'bg-[#141A21] border-white/[0.08] text-[#97A3B0] hover:text-[#EDF2F5]'
                            }`}
                          >
                            {sf.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] text-[#97A3B0]">Аватары в чате</div>
                    <div className="flex flex-wrap gap-1.5">
                      {CHARACTER_MODES.map((cm) => {
                        const active = theme.characterMode === cm.id;
                        return (
                          <button
                            key={cm.id}
                            type="button"
                            onClick={() => updateTheme({ characterMode: cm.id })}
                            className={`flex-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                              active
                                ? 'bg-[#EDF2F5] border-[#EDF2F5] text-[#0E1217]'
                                : 'bg-[#141A21] border-white/[0.08] text-[#97A3B0] hover:text-[#EDF2F5]'
                            }`}
                          >
                            {cm.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Dialogue Thread */}
        <div className={`p-5 sm:p-7 space-y-5 ${wallpaperClass}`}>
          {/* Turn 0 */}
          {renderMascotRow(
            'curious',
            'Пайтик',
            <div
              onClick={() => isTyping && turn === 0 && setTypedChars(currentMascotText.length)}
              className={`px-4 sm:px-5 py-3.5 text-sm sm:text-[15px] leading-relaxed ${bubbles.mascotBubble}`}
            >
              {turn === 0 ? hookText.slice(0, typedChars) : hookText}
              {turn === 0 && isTyping && (
                <span className="inline-block w-1.5 h-4 bg-[#67D5CF] ml-1 align-middle" />
              )}
            </div>,
            (turn > 0 || !isTyping) && renderReactionBar(0)
          )}

          {/* Turn 1 */}
          {turn >= 1 && (
            <>
              {renderStudentRow(studentPrompts[0])}

              {renderMascotRow(
                'explain',
                'Пайтик',
                <div
                  onClick={() => isTyping && turn === 1 && setTypedChars(currentMascotText.length)}
                  className={`px-4 sm:px-5 py-4 text-sm sm:text-[15px] leading-relaxed w-full ${bubbles.mascotBubble}`}
                >
                  <p>
                    {turn === 1 ? block.explanation.slice(0, typedChars) : block.explanation}
                    {turn === 1 && isTyping && (
                      <span className="inline-block w-1.5 h-4 bg-[#67D5CF] ml-1 align-middle" />
                    )}
                  </p>

                  {block.visualSteps && block.visualSteps.length > 0 && (turn > 1 || !isTyping) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-4 pt-4 border-t border-white/[0.08]">
                      {block.visualSteps.map((vs, idx) => (
                        <div
                          key={idx}
                          className="bg-[#0F151B] border border-white/[0.08] rounded-xl px-3.5 py-2.5"
                        >
                          <div className="text-[11px] text-[#97A3B0] mb-1">{vs.label}</div>
                          <div className="font-mono text-xs sm:text-sm text-[#EDF2F5] break-words">
                            {vs.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>,
                <div className="w-full space-y-2">
                  {(turn > 1 || !isTyping) &&
                    renderReactionBar(
                      1,
                      tipPack && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowSimpleAnalogy((v) => !v);
                            triggerReaction();
                          }}
                          className={`h-7 inline-flex items-center gap-1.5 px-2.5 rounded-lg border text-xs font-medium cursor-pointer ml-1 transition-colors ${
                            showSimpleAnalogy
                              ? 'bg-[#EDF2F5] border-[#EDF2F5] text-[#0E1217]'
                              : 'bg-[#141A21] border-white/[0.08] text-[#97A3B0] hover:text-[#EDF2F5] hover:bg-[#1B232C]'
                          }`}
                        >
                          <HelpCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                          <span>Простыми словами</span>
                        </button>
                      )
                    )}

                  <AnimatePresence>
                    {showSimpleAnalogy && tipPack && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.22, ease: EASE_OUT }}
                        className={`px-4 py-3 text-xs sm:text-sm leading-relaxed w-full ${bubbles.analogyBubble}`}
                      >
                        <span className="font-medium text-[#67D5CF] mr-1.5">Простыми словами:</span>
                        {tipPack.simpleAnalogy}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>,
                true
              )}
            </>
          )}

          {/* Turn 2: Interactive Editable Mini Python Studio */}
          {turn >= 2 && (
            <>
              {renderStudentRow(studentPrompts[1])}

              {renderMascotRow(
                'code',
                'Пайтик',
                <div className={`p-4 sm:p-5 w-full space-y-3.5 ${bubbles.mascotBubble}`}>
                  <p className="text-sm leading-relaxed text-[#D8E1E8]">
                    {turn === 2
                      ? currentMascotText.slice(0, typedChars)
                      : 'Попробуй прямо здесь: запусти пример или поменяй числа в коде и посмотри на вывод.'}
                  </p>

                  <div className="bg-[#090C10] rounded-xl overflow-hidden border border-white/[0.08]">
                    <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-white/[0.08] bg-[#10151B]">
                      <span className="font-mono text-xs text-[#97A3B0]">
                        example.py{hasEditedCode ? ' · изменено' : ''}
                      </span>
                      <div className="flex items-center gap-2">
                        {hasEditedCode && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditableCode(block.code);
                              setHasEditedCode(false);
                              setSnippetOut(null);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[#97A3B0] hover:text-[#EDF2F5] text-xs cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                            <span>Сбросить</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleRunSnippet}
                          className="btn-tactile h-7 inline-flex items-center gap-1.5 px-3 rounded-md bg-[#EDF2F5] hover:bg-white text-[#0E1217] text-xs font-medium cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current" strokeWidth={1.5} />
                          <span>Запустить</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex">
                      <div
                        aria-hidden="true"
                        className="py-3.5 px-3 text-right select-none font-mono text-xs text-[#525C68] leading-6 bg-[#070A0D] border-r border-white/[0.06] tabular-nums"
                      >
                        {Array.from({ length: codeLineCount }, (_, i) => (
                          <div key={i}>{i + 1}</div>
                        ))}
                      </div>
                      <textarea
                        value={editableCode}
                        onChange={(e) => {
                          setEditableCode(e.target.value);
                          setHasEditedCode(e.target.value !== block.code);
                        }}
                        rows={codeLineCount}
                        spellCheck={false}
                        autoCapitalize="off"
                        autoCorrect="off"
                        aria-label="Интерактивный пример кода Python"
                        className="code-input flex-1 w-full bg-transparent text-[#EDF2F5] p-3.5 text-xs sm:text-sm leading-6 resize-none focus:outline-none"
                      />
                    </div>

                    <AnimatePresence>
                      {snippetOut && (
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
                                snippetOut.err
                                  ? 'text-[#F06469]'
                                  : 'text-[#4CC38A] whitespace-pre-wrap'
                              }
                            >
                              {snippetOut.err || snippetOut.out || '(пусто)'}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <AnimatePresence>
                    {snippetOut && !snippetOut.err && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.22, ease: EASE_OUT }}
                        className="flex items-start gap-2 text-xs sm:text-sm text-[#D8F3E5] bg-[#12241D] border border-[#4CC38A]/30 rounded-xl px-4 py-2.5"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#4CC38A] shrink-0 mt-0.5" strokeWidth={1.5} />
                        <span>
                          {hasEditedCode
                            ? 'Отлично, что проверил свой вариант кода — собственные пробы запоминаются лучше.'
                            : mascotReactionOnRun}
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>,
                (turn > 2 || !isTyping) && renderReactionBar(2),
                true
              )}
            </>
          )}

          {/* Turn 3: Key Takeaway */}
          {turn >= 3 && (
            <>
              {renderStudentRow(studentPrompts[2])}

              {renderMascotRow(
                'proud',
                'Пайтик · Главное',
                <div
                  className={`px-5 py-4 text-sm sm:text-[15px] leading-relaxed w-full ${bubbles.takeawayBubble}`}
                >
                  {`Главное правило: ${block.takeaway}`.slice(0, typedChars)}
                </div>,
                <div className="w-full space-y-2.5">
                  {!isTyping && renderReactionBar(3)}

                  {/* Mobile-only Lifehack & Pitfall toggles */}
                  {tipPack && (
                    <div className="lg:hidden w-full space-y-2.5 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowLifehack((v) => !v)}
                          className={`h-9 inline-flex items-center gap-1.5 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                            showLifehack
                              ? 'bg-[#EDF2F5] border-[#EDF2F5] text-[#0E1217]'
                              : 'bg-[#141A21] border-white/[0.08] text-[#EDF2F5] hover:bg-[#1B232C]'
                          }`}
                        >
                          <Lightbulb className="w-3.5 h-3.5" strokeWidth={1.5} />
                          <span>{tipPack.lifehackTitle}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowPitfall((v) => !v)}
                          className={`h-9 inline-flex items-center gap-1.5 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                            showPitfall
                              ? 'bg-[#EDF2F5] border-[#EDF2F5] text-[#0E1217]'
                              : 'bg-[#141A21] border-white/[0.08] text-[#97A3B0] hover:text-[#EDF2F5] hover:bg-[#1B232C]'
                          }`}
                        >
                          <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.5} />
                          <span>Частая ошибка</span>
                        </button>
                      </div>

                      {showLifehack && (
                        <div className="bg-[#141A21] border border-white/[0.08] rounded-xl p-4 space-y-2 text-xs sm:text-sm text-[#EDF2F5]">
                          <div className="font-medium text-[#67D5CF]">{tipPack.lifehackTitle}</div>
                          <p className="text-[#97A3B0] leading-relaxed">{tipPack.lifehack}</p>
                          <div className="bg-[#090C10] border border-white/[0.08] rounded-lg px-3 py-2 font-mono text-xs text-[#EDF2F5] overflow-x-auto">
                            {tipPack.quickFormula}
                          </div>
                        </div>
                      )}

                      {showPitfall && (
                        <div className="bg-[#141A21] border border-white/[0.08] rounded-xl p-4 text-xs sm:text-sm text-[#D8E1E8] leading-relaxed">
                          <span className="font-medium text-[#EDF2F5]">На что обратить внимание: </span>
                          {tipPack.pitfall}
                        </div>
                      )}
                    </div>
                  )}
                </div>,
                true
              )}
            </>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Action Bar */}
        <div className="px-5 sm:px-7 py-4 bg-[#10151B] border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          {canGoPrev && onPrev ? (
            <button
              type="button"
              onClick={onPrev}
              className="h-10 inline-flex items-center gap-1.5 px-4 text-xs sm:text-sm font-medium text-[#EDF2F5] bg-[#1B232C] hover:bg-[#232D39] border border-white/[0.08] rounded-lg cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
              <span>Назад</span>
            </button>
          ) : (
            <div className="text-xs text-[#97A3B0] font-mono tabular-nums">
              Этап {turn + 1} / 4
            </div>
          )}

          {turn < 3 ? (
            <button
              type="button"
              onClick={handleAdvanceTurn}
              className="btn-tactile h-10 inline-flex items-center gap-2 px-5 bg-[#EDF2F5] hover:bg-white text-[#0E1217] font-medium text-xs sm:text-sm rounded-lg cursor-pointer"
            >
              <span>{isTyping ? 'Далее' : studentPrompts[turn]}</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </button>
          ) : (
            <button
              type="button"
              onClick={onContinue}
              className="btn-tactile h-10 inline-flex items-center gap-2 px-6 bg-[#EDF2F5] hover:bg-white text-[#0E1217] font-medium text-xs sm:text-sm rounded-lg cursor-pointer"
            >
              <span>Далее</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
