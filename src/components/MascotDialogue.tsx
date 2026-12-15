import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeft, ArrowRight, MessageCircle, Play, Sparkles } from 'lucide-react';
import { runPython } from '../engine/pythonRunner';
import { MascotMood, TheoryBlock } from '../types';
import { BannerVectorArt } from './VectorShapes';

const MASCOT_IMAGES: Record<MascotMood, string> = {
  idle: '/src/assets/images/mascot_pytik_idle_1797316014087.jpg',
  celebrate: '/src/assets/images/mascot_pytik_celebrate_1797316013932.jpg',
  thinking: '/src/assets/images/mascot_pytik_thinking_1797316014939.jpg',
};

interface MascotDialogueProps {
  lessonTitle: string;
  block: TheoryBlock;
  blockIndex: number;
  totalBlocks: number;
  openingHook?: string;
  studentPrompts?: [string, string, string];
  mascotReactionOnRun?: string;
  formatLabel?: string;
  canGoPrev?: boolean;
  onPrev?: () => void;
  onContinue: () => void;
  continueLabel: string;
}

export function MascotDialogue({
  lessonTitle,
  block,
  blockIndex,
  totalBlocks,
  openingHook,
  studentPrompts = [
    'А как это устроено подробнее?',
    'Покажи на живом примере Python!',
    'Понятно, запомнил! Что дальше?',
  ],
  mascotReactionOnRun = 'Вот так! Код выполнился без ошибок — обрати внимание на результат в консоли.',
  formatLabel,
  canGoPrev = false,
  onPrev,
  onContinue,
  continueLabel,
}: MascotDialogueProps) {
  // Turn 0: greeting + lead; Turn 1: explanation + visualSteps; Turn 2: code example; Turn 3: takeaway
  const [turn, setTurn] = useState(0);
  const [typedChars, setTypedChars] = useState(0);
  const [snippetOut, setSnippetOut] = useState<{ out: string; err: string | null } | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const hookText =
    blockIndex === 0 && openingHook
      ? `${openingHook} ${block.lead}`
      : block.lead;

  const currentMascotText =
    turn === 0
      ? hookText
      : turn === 1
      ? block.explanation
      : turn === 2
      ? 'Смотри, как это выглядит в настоящем коде. Нажми «Запустить» прямо в диалоге, чтобы увидеть вывод!'
      : `Главное правило этого шага: ${block.takeaway}`;

  const isTyping = typedChars < currentMascotText.length;

  // Reset dialogue state when moving to a new theory block
  useEffect(() => {
    setTurn(0);
    setTypedChars(0);
    setSnippetOut(null);
  }, [block.title, blockIndex]);

  // Smooth typewriter reveal for the active mascot replica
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
        return Math.min(total, prev + 3);
      });
    }, 16);
    return () => window.clearInterval(id);
  }, [turn, currentMascotText]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [turn, snippetOut]);

  const activeMood: MascotMood =
    snippetOut && !snippetOut.err
      ? 'celebrate'
      : turn === 3
      ? 'celebrate'
      : turn === 1 || turn === 2
      ? 'thinking'
      : 'idle';

  const handleRunSnippet = () => {
    const res = runPython(block.code);
    setSnippetOut({ out: res.stdout, err: res.error });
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

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="bg-[#1B2529]/95 border border-[#789FA7]/35 rounded-3xl overflow-hidden shadow-2xl shadow-black/35">
        {/* Top Mascot Stage Header */}
        <div className="relative overflow-hidden bg-gradient-to-r from-[#1D2D32] via-[#2D454C] to-[#3C5C64] px-6 sm:px-8 py-5 border-b border-[#9AC0C6]/25">
          <BannerVectorArt
            variant={blockIndex % 2 === 0 ? 'ribbons' : 'waves'}
            className="absolute -right-6 -bottom-4 w-60 opacity-65"
          />

          <div className="relative z-10 flex items-center gap-4 sm:gap-5">
            {/* Animated Mascot Avatar with Speaking Rings */}
            <div className="relative shrink-0">
              {isTyping && (
                <motion.div
                  aria-hidden="true"
                  animate={{ scale: [1, 1.14, 1], opacity: [0.45, 0.1, 0.45] }}
                  transition={{ repeat: Infinity, duration: 1.2, ease: 'easeInOut' }}
                  className="absolute -inset-1.5 rounded-[22px] border-2 border-[#DCEEEF]"
                />
              )}
              <motion.div
                key={activeMood}
                animate={
                  activeMood === 'celebrate'
                    ? { y: [0, -6, 0], rotate: [0, -4, 4, 0] }
                    : isTyping
                    ? { y: [0, -4, 0], rotate: [-2, 2, -2] }
                    : { y: [0, -3, 0] }
                }
                transition={
                  activeMood === 'celebrate'
                    ? { duration: 0.55, ease: 'easeOut' }
                    : { repeat: Infinity, duration: isTyping ? 0.9 : 2.8, ease: 'easeInOut' }
                }
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-[#DCEEEF] ring-2 ring-[#BDD9DC]/70 shadow-lg shadow-black/30 p-1 flex items-center justify-center"
              >
                {!imgFailed ? (
                  <img
                    src={MASCOT_IMAGES[activeMood]}
                    alt="Пайтик объясняет теорию"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-contain select-none rounded-xl"
                  />
                ) : (
                  <MessageCircle className="w-8 h-8 text-[#1D282C]" />
                )}
              </motion.div>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#BDD9DC] mb-1">
                <span>
                  Диалог с Пайтиком · Часть {blockIndex + 1} из {totalBlocks}
                  {formatLabel ? ` · ${formatLabel}` : ''}
                </span>
                {turn < 3 && (
                  <button
                    type="button"
                    onClick={handleRevealAll}
                    className="text-[#DCEEEF] hover:text-white underline underline-offset-2 cursor-pointer"
                  >
                    Показать весь диалог
                  </button>
                )}
              </div>
              <h1 className="font-display text-lg sm:text-2xl font-bold text-white leading-snug">
                {block.title}
              </h1>
              <div className="text-xs text-[#9AC0C6] mt-0.5 truncate">{lessonTitle}</div>
            </div>
          </div>
        </div>

        {/* Interactive Chat Thread */}
        <div className="p-5 sm:p-7 space-y-4 bg-[#161F22]/75">
          {/* Turn 0: Mascot opening */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-start max-w-[92%]"
          >
            <span className="text-[11px] font-semibold text-[#8BB0B6] ml-1 mb-1">Пайтик</span>
            <div
              onClick={() => isTyping && turn === 0 && setTypedChars(currentMascotText.length)}
              className="bg-[#233339] border border-[#789FA7]/35 rounded-2xl rounded-tl-sm px-4 py-3.5 text-sm sm:text-base text-[#EEF7F7] leading-relaxed shadow-sm"
            >
              {turn === 0 ? hookText.slice(0, typedChars) : hookText}
              {turn === 0 && isTyping && (
                <span className="inline-block w-1.5 h-4 bg-[#BDD9DC] ml-1 align-middle animate-pulse" />
              )}
            </div>
          </motion.div>

          {/* Turn 1: Student reply + Mascot detailed explanation & visual breakdown */}
          <AnimatePresence>
            {turn >= 1 && (
              <>
                <motion.div
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex justify-end"
                >
                  <div className="bg-[#46646C] text-[#EEF7F7] border border-[#9AC0C6]/35 rounded-2xl rounded-tr-sm px-4 py-2.5 text-xs sm:text-sm font-semibold max-w-[82%]">
                    {studentPrompts[0]}
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col items-start max-w-[95%] space-y-3"
                >
                  <span className="text-[11px] font-semibold text-[#8BB0B6] ml-1">Пайтик</span>
                  <div
                    onClick={() => isTyping && turn === 1 && setTypedChars(currentMascotText.length)}
                    className="bg-[#233339] border border-[#789FA7]/35 rounded-2xl rounded-tl-sm px-4 py-3.5 text-sm sm:text-base text-[#DCEEEF] leading-relaxed w-full"
                  >
                    <p>
                      {turn === 1 ? block.explanation.slice(0, typedChars) : block.explanation}
                      {turn === 1 && isTyping && (
                        <span className="inline-block w-1.5 h-4 bg-[#BDD9DC] ml-1 align-middle animate-pulse" />
                      )}
                    </p>

                    {block.visualSteps && block.visualSteps.length > 0 && (turn > 1 || !isTyping) && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-4"
                      >
                        {block.visualSteps.map((vs, idx) => (
                          <div
                            key={idx}
                            className="bg-[#182327] border border-[#789FA7]/30 rounded-xl px-3.5 py-2.5"
                          >
                            <div className="text-[11px] font-semibold text-[#9AC0C6] mb-0.5">
                              {vs.label}
                            </div>
                            <div className="font-mono text-xs sm:text-sm text-[#EEF7F7] font-medium break-words">
                              {vs.value}
                            </div>
                          </div>
                        ))}
                      </motion.div>
                    )}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>

          {/* Turn 2: Student asks for live code + Mascot interactive Python example */}
          <AnimatePresence>
            {turn >= 2 && (
              <>
                <motion.div
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex justify-end"
                >
                  <div className="bg-[#46646C] text-[#EEF7F7] border border-[#9AC0C6]/35 rounded-2xl rounded-tr-sm px-4 py-2.5 text-xs sm:text-sm font-semibold max-w-[82%]">
                    {studentPrompts[1]}
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col items-start w-full space-y-2.5"
                >
                  <span className="text-[11px] font-semibold text-[#8BB0B6] ml-1">Пайтик</span>
                  <div className="bg-[#233339] border border-[#789FA7]/35 rounded-2xl rounded-tl-sm p-4 w-full space-y-3">
                    <p className="text-sm text-[#DCEEEF]">
                      {turn === 2 ? currentMascotText.slice(0, typedChars) : 'Смотри, как это выглядит в настоящем коде. Нажми «Запустить» прямо в диалоге, чтобы увидеть вывод!'}
                    </p>

                    <div className="bg-[#0F1619] rounded-xl overflow-hidden border border-[#5B8088]/40">
                      <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#5B8088]/25 bg-[#151F23]">
                        <span className="font-mono text-xs text-[#9AC0C6]">example.py</span>
                        <button
                          type="button"
                          onClick={handleRunSnippet}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#BDD9DC] hover:bg-[#DCEEEF] text-[#131A1D] text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Запустить</span>
                        </button>
                      </div>
                      <pre className="p-3.5 text-xs sm:text-sm font-mono text-[#EEF7F7] overflow-x-auto leading-relaxed">
                        <code>{block.code}</code>
                      </pre>
                      {snippetOut && (
                        <div className="border-t border-[#5B8088]/25 bg-[#0C1214] px-3.5 py-2.5 font-mono text-xs">
                          <div className="text-[#789FA7] mb-1">Вывод Python:</div>
                          <div
                            className={
                              snippetOut.err
                                ? 'text-rose-300'
                                : 'text-emerald-300 whitespace-pre-wrap'
                            }
                          >
                            {snippetOut.err || snippetOut.out}
                          </div>
                        </div>
                      )}
                    </div>

                    {snippetOut && !snippetOut.err && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex items-start gap-2 text-xs text-emerald-200 bg-emerald-950/50 border border-emerald-400/35 rounded-xl px-3.5 py-2.5"
                      >
                        <Sparkles className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                        <span>{mascotReactionOnRun}</span>
                      </motion.div>
                    )}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>

          {/* Turn 3: Student confirms + Mascot crisp takeaway */}
          <AnimatePresence>
            {turn >= 3 && (
              <>
                <motion.div
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex justify-end"
                >
                  <div className="bg-[#46646C] text-[#EEF7F7] border border-[#9AC0C6]/35 rounded-2xl rounded-tr-sm px-4 py-2.5 text-xs sm:text-sm font-semibold max-w-[82%]">
                    {studentPrompts[2]}
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col items-start max-w-[95%]"
                >
                  <span className="text-[11px] font-semibold text-[#BDD9DC] ml-1 mb-1">
                    Пайтик · Шпаргалка
                  </span>
                  <div className="bg-[#2D454C] border border-[#BDD9DC]/45 rounded-2xl rounded-tl-sm px-4 py-3.5 text-sm sm:text-base text-white font-medium leading-relaxed shadow-md">
                    {`Главное правило этого шага: ${block.takeaway}`.slice(0, typedChars)}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>

          <div ref={bottomRef} />
        </div>

        {/* Dialogue Response Bar */}
        <div className="px-5 sm:px-7 py-4 bg-[#141D20] border-t border-[#789FA7]/25 flex flex-wrap items-center justify-between gap-3">
          {canGoPrev && onPrev ? (
            <button
              type="button"
              onClick={onPrev}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-[#BDD9DC] bg-[#1D282C] hover:bg-[#27373D] border border-[#789FA7]/30 rounded-xl transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Назад</span>
            </button>
          ) : (
            <div className="text-xs text-[#789FA7] font-mono tabular-nums">
              Реплика {turn + 1} / 4
            </div>
          )}

          {turn < 3 ? (
            <button
              type="button"
              onClick={handleAdvanceTurn}
              className="min-h-[46px] inline-flex items-center gap-2 px-5 py-2.5 bg-[#DCEEEF] hover:bg-white text-[#131A1D] font-bold text-xs sm:text-sm rounded-xl transition-colors shadow-md cursor-pointer"
            >
              <span>
                {isTyping ? 'Дочитать реплику' : studentPrompts[turn]}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onContinue}
              className="min-h-[46px] inline-flex items-center gap-2 px-6 py-2.5 bg-[#DCEEEF] hover:bg-white text-[#131A1D] font-bold text-xs sm:text-sm rounded-xl transition-colors shadow-md cursor-pointer"
            >
              <span>{continueLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
