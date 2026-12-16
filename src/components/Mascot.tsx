import { useEffect, useRef, useState } from 'react';
import { MascotMood } from '../types';
import { MASCOT_TAP_QUIPS } from '../data/lessonTips';
import { getBubbleClasses, useChatTheme } from '../data/chatTheme';
import { SnakeCanvas } from './SnakeCanvas';

interface MascotSpriteProps {
  mood?: MascotMood;
  speaking?: boolean;
  wiggling?: boolean;
  roam?: boolean;
  impulseNonce?: number;
  className?: string;
}

/**
 * Renders Paitik via the 60 FPS continuous serpentine kinematics engine
 * (fluid traveling S-wave body + rigid pivoted head + smooth mood transitions).
 */
export function MascotSvg({
  mood = 'idle',
  speaking = false,
  wiggling = false,
  roam = false,
  impulseNonce = 0,
  className = 'w-full h-full',
}: MascotSpriteProps) {
  const resolvedMood: MascotMood = wiggling
    ? 'react'
    : speaking
    ? 'talk'
    : mood;

  return (
    <SnakeCanvas
      mood={resolvedMood}
      roam={roam}
      impulseNonce={impulseNonce}
      className={className}
    />
  );
}

interface MascotProps {
  mood?: MascotMood;
  size?: 'sm' | 'md' | 'lg';
  speech?: string;
  tone?: 'light' | 'dark' | 'mist';
  speaking?: boolean;
  roam?: boolean;
  interactive?: boolean;
  className?: string;
}

export function Mascot({
  mood = 'idle',
  size = 'md',
  speech,
  tone = 'dark',
  speaking = false,
  roam = false,
  interactive = true,
  className = '',
}: MascotProps) {
  const { theme } = useChatTheme();
  const [reacting, setReacting] = useState(false);
  const [impulseNonce, setImpulseNonce] = useState(0);
  const [quipIndex, setQuipIndex] = useState<number | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  // Exact ~360:380 aspect ratio matching the hovering CRT monitor + 3 levitation rings stage
  const dims =
    size === 'sm'
      ? 'w-28 h-[118px]'
      : size === 'lg'
      ? 'w-48 h-[202px] sm:w-56 sm:h-[236px]'
      : 'w-36 h-[152px] sm:w-40 sm:h-[168px]';

  const themedBubble = getBubbleClasses(theme.bubbleShape, theme.bubbleSurface).mascotBubble;
  const bubbleCls =
    tone === 'mist'
      ? `${themedBubble} border-[#9AC0C6]/45`
      : themedBubble;

  const handleTapMascot = () => {
    if (!interactive) return;
    setReacting(true);
    setImpulseNonce((n) => n + 1);
    setQuipIndex((prev) =>
      prev === null
        ? Math.floor(Math.random() * MASCOT_TAP_QUIPS.length)
        : (prev + 1) % MASCOT_TAP_QUIPS.length
    );
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setReacting(false), 1850);
  };

  const displayedSpeech = quipIndex !== null && speech ? MASCOT_TAP_QUIPS[quipIndex] : speech;

  return (
    <div className={`flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 ${className}`}>
      <button
        type="button"
        onClick={handleTapMascot}
        aria-label="Пайтик"
        className={`${dims} shrink-0 self-center flex items-center justify-center bg-transparent border-0 p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BDD9DC] rounded-2xl transition-transform hover:scale-[1.03] ${
          interactive ? 'cursor-pointer' : 'cursor-default'
        }`}
      >
        <MascotSvg
          mood={mood}
          speaking={speaking}
          wiggling={reacting}
          roam={roam}
          impulseNonce={impulseNonce}
        />
      </button>

      {displayedSpeech && (
        <div
          className={`relative flex-1 px-4 py-3 text-sm leading-relaxed glass-panel ${bubbleCls}`}
        >
          <span className="relative z-10">{displayedSpeech}</span>
        </div>
      )}
    </div>
  );
}
