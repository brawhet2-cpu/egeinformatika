import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  HelpCircle,
  Lightbulb,
  Palette,
  Play,
  RotateCcw,
  Sparkles,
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
import { BannerVectorArt } from './VectorShapes';

const CHAT_EMOJIS = ['🔥', '👍', '💡', '🤯'] as const;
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
    'А как это устроено подробнее?',
    'Покажи пример в коде!',
    'Понятно! Что важно запомнить?',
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
      ? 'Попробуй прямо здесь: можешь запустить пример или поменять числа в коде и посмотреть, что получится.'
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
    ? 'celebrate'
    : isTyping
    ? 'talk'
    : showSimpleAnalogy || turn === 1 || turn === 2
    ? 'thinking'
    : 'idle';

  const inDialogueThought = isTyping
    ? 'Рассказываю...'
    : snippetOut?.err
    ? 'Хм, давай посмотрим на строку с ошибкой.'
    : snippetOut
    ? hasEditedCode
      ? 'Классный эксперимент!'
      : 'Вот как работает этот фрагмент!'
    : showSimpleAnalogy
    ? 'Так намного нагляднее, правда?'
    : turn === 3
    ? 'Готово! Можно переходить к практике.'
    : turn === 2
    ? 'Запусти код — посмотрим вывод вместе.'
    : turn === 1
    ? 'Если что, разберём на простом примере.'
    : 'Разберём эту тему по шагам.';

  const triggerReaction = () => {
    setMascotWiggle(true);
    setImpulseNonce((n) => n + 1);
    if (wiggleTimerRef.current !== null) window.clearTimeout(wiggleTimerRef.current);
    wiggleTimerRef.current = window.setTimeout(() => setMascotWiggle(false), 1850);
  };

  const handleToggleEmoji = (msgIdx: number, emoji: string) => {
    setMsgReactions((prev) => {
      if (prev[msgIdx] === emoji) {
        const copy = { ...prev };
        delete copy[msgIdx];
        return copy;
      }
      return { ...prev, [msgIdx]: emoji };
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

  const renderEmojiBar = (msgIdx: number, extraAction?: ReactNode) => {
    const chosen = msgReactions[msgIdx];
    return (
      <div className="flex flex-wrap items-center gap-1.5 pl-1 pt-1">
        {CHAT_EMOJIS.map((emoji) => {
          const active = chosen === emoji;
          return (
            <button
              key={emoji}
              type="button"
              onClick={() => handleToggleEmoji(msgIdx, emoji)}
              aria-pressed={active}
              aria-label={`Реакция ${emoji}`}
              className={`h-7 px-2 rounded-full border text-xs inline-flex items-center gap-1 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#2D454D] border-[#BDD9DC]/70 text-[#EEF7F7] reaction-pop'
                  : 'bg-[#151F23]/90 border-[#789FA7]/25 text-[#9AC0C6] hover:bg-[#223238] hover:border-[#789FA7]/45'
              }`}
            >
              <span className="leading-none text-[13px]">{emoji}</span>
              {active && <span className="font-mono text-[11px] font-bold tabular-nums">1</span>}
            </button>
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
    <div className={`flex items-end gap-3 ${fullWidth ? 'w-full' : 'max-w-[96%]'}`}>
      {showChars && (
        <div className="shrink-0">
          <PaitikChatAvatar mood={faceMood} tiktok={isTikTok} />
        </div>
      )}
      <div className="flex-1 min-w-0 flex flex-col items-start gap-1.5">
        <span className="text-[11px] font-semibold text-[#8BB0B6] pl-1">{label}</span>
        <div className="w-full">{body}</div>
        {footer}
      </div>
    </div>
  );

  const renderStudentRow = (promptText: string) => (
    <div className="flex items-end justify-end gap-3">
      <div className={`max-w-[82%] px-4 py-2.5 text-xs sm:text-sm font-semibold ${bubbles.studentBubble}`}>
        {promptText}
      </div>
      {showChars && (
        <div className="shrink-0">
          <StudentChatAvatar tiktok={isTikTok} />
        </div>
      )}
    </div>
  );

  const codeLineCount = Math.max(3, editableCode.split('\n').length);
  const wallpaperClass = `chat-wp-${theme.wallpaper}`;

  return (
    <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Companion Participant Stage (Sticky on Desktop) */}
      <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
        <div className="relative overflow-hidden bg-gradient-to-b from-[#1E3138] via-[#17252A] to-[#131D21] border border-[#8BB0B6]/35 rounded-3xl p-5 glass-panel">
          <BannerVectorArt
            variant={blockIndex % 2 === 0 ? 'ribbons' : 'waves'}
            className="absolute -right-10 -top-6 w-52 opacity-35"
          />

          <div className="relative z-10 flex flex-row lg:flex-col items-center gap-4 lg:gap-3">
            <div
              onClick={triggerReaction}
              className="w-32 h-[136px] sm:w-36 sm:h-[152px] lg:w-full lg:max-w-[270px] lg:h-auto lg:aspect-[360/380] shrink-0 flex items-center justify-center cursor-pointer"
            >
              <MascotSvg
                mood={activeMood}
                speaking={isTyping}
                wiggling={mascotWiggle}
                impulseNonce={impulseNonce}
                roam
              />
            </div>

            <div className="min-w-0 flex-1 lg:w-full">
              <div className={`px-3.5 py-2.5 text-xs leading-relaxed ${bubbles.mascotBubble}`}>
                <div className="font-bold text-[#BDD9DC] mb-0.5">Пайтик</div>
                <div className="text-[#EEF7F7]">{inDialogueThought}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Helpful Lesson Tools on Desktop Sidebar */}
        {tipPack && (
          <div className="hidden lg:block bg-[#162024] border border-[#789FA7]/25 rounded-3xl p-4 space-y-2.5">
            <div className="text-xs font-semibold text-[#9AC0C6] px-1">Полезно по теме</div>

            <button
              type="button"
              onClick={() => setShowLifehack((v) => !v)}
              className={`w-full min-h-[40px] flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl border text-left text-xs font-semibold transition-colors cursor-pointer ${
                showLifehack
                  ? 'bg-[#DCEEEF] border-[#EEF7F7] text-[#131A1D]'
                  : 'bg-[#1D2A2F] border-[#789FA7]/30 text-[#EEF7F7] hover:bg-[#26383E]'
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{tipPack.lifehackTitle}</span>
              </span>
              <span className="text-[11px] opacity-75 shrink-0">
                {showLifehack ? 'Скрыть' : 'Открыть'}
              </span>
            </button>

            {showLifehack && (
              <div className="bg-[#121B1E] border border-[#9AC0C6]/30 rounded-2xl p-3.5 space-y-2 text-xs text-[#DCEEEF]">
                <p className="leading-relaxed text-[#C4DFE2]">{tipPack.lifehack}</p>
                <div className="bg-[#0B1114] border border-[#5B8088]/30 rounded-xl px-3 py-2 font-mono text-[11px] text-[#EEF7F7] overflow-x-auto">
                  {tipPack.quickFormula}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowPitfall((v) => !v)}
              className={`w-full min-h-[40px] flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl border text-left text-xs font-semibold transition-colors cursor-pointer ${
                showPitfall
                  ? 'bg-[#DCEEEF] border-[#EEF7F7] text-[#131A1D]'
                  : 'bg-[#1D2A2F] border-[#789FA7]/30 text-[#BDD9DC] hover:bg-[#26383E]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Частая ошибка</span>
              </span>
              <span className="text-[11px] opacity-75 shrink-0">
                {showPitfall ? 'Скрыть' : 'Открыть'}
              </span>
            </button>

            {showPitfall && (
              <div className="bg-[#121B1E] border border-[#789FA7]/30 rounded-2xl p-3.5 text-xs text-[#DCEEEF] leading-relaxed">
                {tipPack.pitfall}
              </div>
            )}
          </div>
        )}
      </aside>

      {/* Right Main Editorial Lesson Dialogue */}
      <div className="lg:col-span-8 bg-[#172226] border border-[#789FA7]/30 rounded-3xl overflow-hidden glass-panel">
        {/* Clean Editorial Header + Persistent Chat Appearance Button */}
        <div className="px-6 sm:px-8 pt-6 pb-5 border-b border-[#789FA7]/20 bg-[#1A262B]/75">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9AC0C6] mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-[#BDD9DC]">
                Теория · {blockIndex + 1} из {totalBlocks}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{lessonTitle}</span>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setShowThemePanel((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  showThemePanel
                    ? 'bg-[#DCEEEF] border-[#EEF7F7] text-[#131A1D]'
                    : 'bg-[#151F23] border-[#789FA7]/30 text-[#BDD9DC] hover:bg-[#223238] hover:text-white'
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Оформление</span>
              </button>

              {turn < 3 && (
                <button
                  type="button"
                  onClick={handleRevealAll}
                  className="text-[#DCEEEF] hover:text-white underline underline-offset-2 font-medium cursor-pointer"
                >
                  Показать сразу
                </button>
              )}
            </div>
          </div>

          <h1 className="font-display text-xl sm:text-2xl font-bold text-white leading-snug mb-4">
            {block.title}
          </h1>

          {/* 4-phase mini timeline inside the theory dialogue */}
          <div className="grid grid-cols-4 gap-2">
            {TURN_LABELS.map((label, idx) => {
              const reached = idx <= turn;
              const current = idx === turn;
              return (
                <div key={label} className="space-y-1.5">
                  <div
                    className={`h-1 rounded-full transition-colors ${
                      current ? 'bg-[#EEF7F7]' : reached ? 'bg-[#8BB0B6]' : 'bg-[#25363C]'
                    }`}
                  />
                  <div
                    className={`text-[11px] font-semibold transition-colors ${
                      current ? 'text-[#EEF7F7]' : reached ? 'text-[#9AC0C6]' : 'text-[#5B8088]'
                    }`}
                  >
                    {idx + 1}. {label}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Full Chat Theme Customizer: Wallpapers + Bubble Shapes + Surfaces + TikTok Characters */}
        {showThemePanel && (
          <div className="px-6 sm:px-8 py-4 bg-[#141E22] border-b border-[#789FA7]/25 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#EEF7F7]">
                Тема чата · сохраняется для всех уроков
              </span>
              <button
                type="button"
                onClick={() => setShowThemePanel(false)}
                className="text-xs font-semibold text-[#9AC0C6] hover:text-white cursor-pointer"
              >
                Готово
              </button>
            </div>

            {/* Wallpapers */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-[#9AC0C6]">Обои чата</div>
              <div className="flex flex-wrap gap-2">
                {CHAT_WALLPAPERS.map((wp) => {
                  const active = theme.wallpaper === wp.id;
                  return (
                    <button
                      key={wp.id}
                      type="button"
                      onClick={() => updateTheme({ wallpaper: wp.id })}
                      className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#273C44] border-[#DCEEEF] text-white'
                          : 'bg-[#19252A] border-[#789FA7]/25 text-[#BDD9DC] hover:bg-[#223238]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-4 h-4 rounded border border-[#9AC0C6]/45 shrink-0"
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
              {/* Bubble Shape */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[#9AC0C6]">Форма пузырей</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {BUBBLE_SHAPES.map((sh) => {
                    const active = theme.bubbleShape === sh.id;
                    return (
                      <button
                        key={sh.id}
                        type="button"
                        onClick={() => updateTheme({ bubbleShape: sh.id })}
                        className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#DCEEEF] border-[#EEF7F7] text-[#131A1D]'
                            : 'bg-[#19252A] border-[#789FA7]/25 text-[#BDD9DC] hover:bg-[#223238]'
                        }`}
                      >
                        {sh.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Surface Style */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[#9AC0C6]">Фактура</div>
                <div className="flex flex-wrap gap-1.5">
                  {BUBBLE_SURFACES.map((sf) => {
                    const active = theme.bubbleSurface === sf.id;
                    return (
                      <button
                        key={sf.id}
                        type="button"
                        onClick={() => updateTheme({ bubbleSurface: sf.id })}
                        className={`flex-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#DCEEEF] border-[#EEF7F7] text-[#131A1D]'
                            : 'bg-[#19252A] border-[#789FA7]/25 text-[#BDD9DC] hover:bg-[#223238]'
                        }`}
                      >
                        {sf.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* TikTok / Avatar Character Mode */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[#9AC0C6]">Персонажи в чате</div>
                <div className="flex flex-wrap gap-1.5">
                  {CHARACTER_MODES.map((cm) => {
                    const active = theme.characterMode === cm.id;
                    return (
                      <button
                        key={cm.id}
                        type="button"
                        onClick={() => updateTheme({ characterMode: cm.id })}
                        className={`flex-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#DCEEEF] border-[#EEF7F7] text-[#131A1D]'
                            : 'bg-[#19252A] border-[#789FA7]/25 text-[#BDD9DC] hover:bg-[#223238]'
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
        )}

        {/* Spacious Dialogue Thread with Custom Wallpaper, Shape, Surface & TikTok Characters */}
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
                <span className="inline-block w-1.5 h-4 bg-[#BDD9DC] ml-1 align-middle" />
              )}
            </div>,
            (turn > 0 || !isTyping) && renderEmojiBar(0)
          )}

          {/* Turn 1: Explanation + Visual Steps + Emoji Reactions + "Простыми словами" */}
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
                      <span className="inline-block w-1.5 h-4 bg-[#BDD9DC] ml-1 align-middle" />
                    )}
                  </p>

                  {block.visualSteps && block.visualSteps.length > 0 && (turn > 1 || !isTyping) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-4 pt-4 border-t border-[#789FA7]/20">
                      {block.visualSteps.map((vs, idx) => (
                        <div
                          key={idx}
                          className="bg-[#111A1E]/90 border border-[#789FA7]/25 rounded-xl px-3.5 py-2.5"
                        >
                          <div className="text-[11px] font-semibold text-[#9AC0C6] mb-1">
                            {vs.label}
                          </div>
                          <div className="font-mono text-xs sm:text-sm text-[#EEF7F7] font-medium break-words">
                            {vs.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>,
                <div className="w-full space-y-2">
                  {(turn > 1 || !isTyping) &&
                    renderEmojiBar(
                      1,
                      tipPack && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowSimpleAnalogy((v) => !v);
                            triggerReaction();
                          }}
                          className={`h-7 inline-flex items-center gap-1.5 px-2.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ml-1 ${
                            showSimpleAnalogy
                              ? 'bg-[#DCEEEF] border-[#EEF7F7] text-[#131A1D]'
                              : 'bg-[#151F23]/90 border-[#789FA7]/30 text-[#BDD9DC] hover:bg-[#223238] hover:text-white'
                          }`}
                        >
                          <HelpCircle className="w-3.5 h-3.5" />
                          <span>Простыми словами</span>
                        </button>
                      )
                    )}

                  {showSimpleAnalogy && tipPack && (
                    <div
                      className={`px-4 py-3 text-xs sm:text-sm leading-relaxed w-full ${bubbles.analogyBubble}`}
                    >
                      <span className="font-bold text-[#BDD9DC] mr-1.5">Простыми словами:</span>
                      {tipPack.simpleAnalogy}
                    </div>
                  )}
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
                  <p className="text-sm leading-relaxed opacity-95">
                    {turn === 2
                      ? currentMascotText.slice(0, typedChars)
                      : 'Попробуй прямо здесь: можешь запустить пример или поменять числа в коде и посмотреть, что получится.'}
                  </p>

                  <div className="bg-[#0C1215] rounded-2xl overflow-hidden border border-[#5B8088]/45">
                    <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[#5B8088]/25 bg-[#131C20]">
                      <span className="font-mono text-xs text-[#9AC0C6]">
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
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[#9AC0C6] hover:text-white text-xs font-medium cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Сбросить</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleRunSnippet}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#DCEEEF] hover:bg-white text-[#131A1D] text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Запустить</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex">
                      <div
                        aria-hidden="true"
                        className="py-3.5 px-3 text-right select-none font-mono text-xs text-[#46646C] leading-6 bg-[#090F12] border-r border-[#5B8088]/20 tabular-nums"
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
                        className="code-input flex-1 w-full bg-transparent text-[#EEF7F7] p-3.5 text-xs sm:text-sm leading-6 resize-none focus:outline-none"
                      />
                    </div>

                    {snippetOut && (
                      <div className="border-t border-[#5B8088]/25 bg-[#090E11] px-4 py-3 font-mono text-xs">
                        <div className="text-[#789FA7] mb-1">Вывод:</div>
                        <div
                          className={
                            snippetOut.err
                              ? 'text-rose-300'
                              : 'text-emerald-300 whitespace-pre-wrap'
                          }
                        >
                          {snippetOut.err || snippetOut.out || '(пусто)'}
                        </div>
                      </div>
                    )}
                  </div>

                  {snippetOut && !snippetOut.err && (
                    <div className="flex items-start gap-2.5 text-xs sm:text-sm text-emerald-200 bg-emerald-950/45 border border-emerald-400/35 rounded-xl px-4 py-2.5">
                      <Sparkles className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                      <span>
                        {hasEditedCode
                          ? 'Круто, что поэкспериментировал с кодом! Свои пробы запоминаются лучше всего.'
                          : mascotReactionOnRun}
                      </span>
                    </div>
                  )}
                </div>,
                (turn > 2 || !isTyping) && renderEmojiBar(2),
                true
              )}
            </>
          )}

          {/* Turn 3: Sculptural Key Takeaway Card */}
          {turn >= 3 && (
            <>
              {renderStudentRow(studentPrompts[2])}

              {renderMascotRow(
                'proud',
                'Пайтик · Главное',
                <div
                  className={`px-5 py-4 text-sm sm:text-[15px] font-medium leading-relaxed w-full ${bubbles.takeawayBubble}`}
                >
                  {`Главное правило: ${block.takeaway}`.slice(0, typedChars)}
                </div>,
                <div className="w-full space-y-2.5">
                  {!isTyping && renderEmojiBar(3)}

                  {/* Mobile-only Lifehack & Pitfall toggles */}
                  {tipPack && (
                    <div className="lg:hidden w-full space-y-2.5 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowLifehack((v) => !v)}
                          className={`min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                            showLifehack
                              ? 'bg-[#DCEEEF] border-[#EEF7F7] text-[#131A1D]'
                              : 'bg-[#1B282D] border-[#789FA7]/35 text-[#DCEEEF] hover:bg-[#26383E]'
                          }`}
                        >
                          <Lightbulb className="w-3.5 h-3.5" />
                          <span>Лайфхак: {tipPack.lifehackTitle}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowPitfall((v) => !v)}
                          className={`min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                            showPitfall
                              ? 'bg-[#DCEEEF] border-[#EEF7F7] text-[#131A1D]'
                              : 'bg-[#1B282D] border-[#789FA7]/35 text-[#BDD9DC] hover:bg-[#26383E]'
                          }`}
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Частая ошибка</span>
                        </button>
                      </div>

                      {showLifehack && (
                        <div className="bg-[#1C2C32] border border-[#9AC0C6]/40 rounded-2xl p-4 space-y-2 text-xs sm:text-sm text-[#EEF7F7]">
                          <div className="font-bold text-[#DCEEEF]">{tipPack.lifehackTitle}</div>
                          <p className="text-[#C4DFE2] leading-relaxed">{tipPack.lifehack}</p>
                          <div className="bg-[#0F1619] border border-[#5B8088]/35 rounded-xl px-3 py-2 font-mono text-xs text-[#EEF7F7] overflow-x-auto">
                            {tipPack.quickFormula}
                          </div>
                        </div>
                      )}

                      {showPitfall && (
                        <div className="bg-[#1A252A] border border-[#789FA7]/40 rounded-2xl p-4 text-xs sm:text-sm text-[#DCEEEF] leading-relaxed">
                          <span className="font-bold text-[#EEF7F7]">На что обратить внимание: </span>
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

        {/* Clean Action Bar */}
        <div className="px-5 sm:px-7 py-4 bg-[#162024] border-t border-[#789FA7]/20 flex flex-wrap items-center justify-between gap-3">
          {canGoPrev && onPrev ? (
            <button
              type="button"
              onClick={onPrev}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-[#BDD9DC] bg-[#1D2A2F] hover:bg-[#27383F] border border-[#789FA7]/30 rounded-xl transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Назад</span>
            </button>
          ) : (
            <div className="text-xs text-[#8BB0B6] font-medium tabular-nums">
              Этап {turn + 1} из 4
            </div>
          )}

          {turn < 3 ? (
            <button
              type="button"
              onClick={handleAdvanceTurn}
              className="min-h-[46px] inline-flex items-center gap-2 px-5 py-2.5 bg-[#DCEEEF] hover:bg-white text-[#131A1D] font-bold text-xs sm:text-sm rounded-xl transition-colors cursor-pointer"
            >
              <span>{isTyping ? 'Далее' : studentPrompts[turn]}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onContinue}
              className="min-h-[46px] inline-flex items-center gap-2 px-6 py-2.5 bg-[#DCEEEF] hover:bg-white text-[#131A1D] font-bold text-xs sm:text-sm rounded-xl transition-colors cursor-pointer"
            >
              <span>Далее</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
