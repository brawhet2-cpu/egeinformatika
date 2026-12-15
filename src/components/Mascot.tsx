import { useState } from 'react';
import { motion } from 'motion/react';
import { MascotMood } from '../types';

const MASCOT_IMAGES: Record<MascotMood, string> = {
  idle: '/src/assets/images/mascot_pytik_idle_1797316014087.jpg',
  celebrate: '/src/assets/images/mascot_pytik_celebrate_1797316013932.jpg',
  thinking: '/src/assets/images/mascot_pytik_thinking_1797316014939.jpg',
};

interface MascotProps {
  mood?: MascotMood;
  size?: 'sm' | 'md' | 'lg';
  speech?: string;
  tone?: 'light' | 'dark' | 'mist';
  speaking?: boolean;
  className?: string;
}

export function Mascot({
  mood = 'idle',
  size = 'md',
  speech,
  tone = 'dark',
  speaking = false,
  className = '',
}: MascotProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-16 h-16'
      : size === 'lg'
      ? 'w-32 h-32 sm:w-40 sm:h-40'
      : 'w-24 h-24 sm:w-28 sm:h-28';

  const bubbleCls =
    tone === 'mist'
      ? 'bg-[#26373D]/95 border-[#9AC0C6]/40 text-[#EEF7F7]'
      : tone === 'light'
      ? 'bg-[#223136]/95 border-[#9AC0C6]/35 text-[#EEF7F7]'
      : 'bg-[#1D282C]/92 border-[#789FA7]/30 text-[#E2F0F1]';

  return (
    <div className={`flex items-center gap-4 ${className}`}>
      <motion.div
        key={mood}
        initial={{ scale: 0.92, opacity: 0.8 }}
        animate={
          mood === 'celebrate'
            ? {
                scale: [0.96, 1.07, 1],
                rotate: [0, -4, 4, 0],
                y: [0, -6, 0],
                opacity: 1,
              }
            : speaking
            ? {
                y: [0, -5, 0],
                rotate: [-1.5, 1.5, -1.5],
                scale: [1, 1.03, 1],
                opacity: 1,
              }
            : {
                y: [0, -3, 0],
                scale: 1,
                opacity: 1,
              }
        }
        transition={
          mood === 'celebrate'
            ? { duration: 0.55, ease: [0.16, 1, 0.3, 1] }
            : {
                repeat: Infinity,
                duration: speaking ? 1.5 : 3.2,
                ease: 'easeInOut',
              }
        }
        className={`${dims} shrink-0 rounded-2xl overflow-hidden bg-[#DCEEEF] ring-2 ${
          speaking ? 'ring-[#DCEEEF] shadow-lg shadow-[#9AC0C6]/25' : 'ring-[#789FA7]/55 shadow-lg shadow-black/30'
        } flex items-center justify-center p-1`}
      >
        {!imgFailed ? (
          <img
            src={MASCOT_IMAGES[mood]}
            alt="Пайтик — маскот курса ПитонЕГЭ"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain select-none rounded-xl"
          />
        ) : (
          <svg viewBox="0 0 80 80" className="w-4/5 h-4/5" aria-label="Пайтик">
            <circle cx="40" cy="40" r="32" fill="#46646C" />
            <circle cx="30" cy="34" r="7" fill="#EEF7F7" stroke="#161F22" strokeWidth="2.5" />
            <circle cx="50" cy="34" r="7" fill="#EEF7F7" stroke="#161F22" strokeWidth="2.5" />
            <circle cx="30" cy="34" r="3" fill="#161F22" />
            <circle cx="50" cy="34" r="3" fill="#161F22" />
            <line x1="37" y1="34" x2="43" y2="34" stroke="#161F22" strokeWidth="2.5" />
            <path d="M 30 50 Q 40 58 50 50" fill="none" stroke="#EEF7F7" strokeWidth="3" strokeLinecap="round" />
            <rect x="24" y="60" width="32" height="8" rx="4" fill="#9AC0C6" />
          </svg>
        )}
      </motion.div>

      {speech && (
        <motion.div
          key={speech}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className={`relative flex-1 border rounded-2xl px-4 py-3 text-sm leading-relaxed ${bubbleCls}`}
        >
          {speech}
        </motion.div>
      )}
    </div>
  );
}
