import { ChatCharacterMode } from '../data/chatTheme';

export type MiniFaceMood = 'curious' | 'explain' | 'code' | 'proud';

/**
 * Retro CRT monitor + sleeping sea-glass snake mini-avatar matching the main Paitik mascot.
 * Displays crisp glowing phosphor mini expressions per dialogue turn.
 */
export function PaitikChatAvatar({
  mood = 'curious',
  tiktok = false,
}: {
  mood?: MiniFaceMood;
  tiktok?: boolean;
}) {
  return (
    <div
      className={
        tiktok
          ? 'w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#16242A] border-2 border-[#789FA7]/55 shadow-[3px_3px_0_#0A1114] flex items-center justify-center shrink-0 overflow-hidden'
          : 'w-9 h-9 rounded-full bg-[#16242A] border border-[#789FA7]/45 flex items-center justify-center shrink-0 overflow-hidden'
      }
      aria-hidden="true"
    >
      <svg viewBox="0 0 56 56" fill="none" className="w-full h-full">
        {/* Subtle holographic levitation ring underneath mini CRT */}
        <ellipse cx="28" cy="50.5" rx="11.5" ry="2.2" stroke="#9EF2F7" strokeOpacity="0.7" strokeWidth="1.5" />

        {/* Retro CRT outer casing */}
        <rect
          x="8.5"
          y="16"
          width="39"
          height="30.5"
          rx="6.5"
          fill="#BDD9DC"
          stroke="#131C20"
          strokeWidth="2.1"
        />
        {/* Subtle right shading */}
        <path
          d="M 43 18.5 C 45.5 19.5, 46.5 21, 46.5 24 L 46.5 40 C 46.5 43.5, 44.5 45.5, 41 45.5"
          stroke="#789FA7"
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* Dark curved CRT screen */}
        <rect
          x="13"
          y="20.5"
          width="30"
          height="20.5"
          rx="4"
          fill="#1B2E34"
          stroke="#131C20"
          strokeWidth="1.6"
        />

        {/* Power dot & tiny LEDs on bezel */}
        <circle cx="14.5" cy="43.7" r="1.05" fill="#131C20" />
        <circle cx="17.8" cy="43.7" r="1.05" fill="#131C20" />
        <circle cx="40.5" cy="43.7" r="1.6" fill="#9EF2F7" stroke="#131C20" strokeWidth="1" />

        {/* Cozy sleeping sea-glass snake curled on top of CRT */}
        <path
          d="M 15 16.5 C 14.5 11.5, 19.5 8.5, 26.5 9.5 C 33 8, 40.5 10.5, 41.5 16 C 42 19, 41.5 22.5, 40 24.5 C 39.5 21.5, 39.5 18.5, 37.5 16.5 Z"
          fill="#78A8AF"
          stroke="#131C20"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        {/* Cute sleeping closed eye on mini snake */}
        <path d="M 19.2 13.4 Q 21 14.6 22.6 13.1" stroke="#131C20" strokeWidth="1.4" strokeLinecap="round" />

        {/* Glowing CRT phosphor expression per dialogue turn */}
        {mood === 'proud' ? (
          <>
            <path d="M 18.5 29.5 Q 21.8 25.5 25 29.5" stroke="#DDFDFD" strokeWidth="2.1" strokeLinecap="round" />
            <path d="M 31 29.5 Q 34.2 25.5 37.5 29.5" stroke="#DDFDFD" strokeWidth="2.1" strokeLinecap="round" />
            <path d="M 22.5 33.5 Q 28 38.5 33.5 33.5 Z" fill="#DDFDFD" />
          </>
        ) : mood === 'explain' ? (
          <>
            <circle cx="22" cy="27.8" r="2.6" fill="#C9FAFC" />
            <circle cx="34" cy="27.8" r="2.6" fill="#C9FAFC" />
            {/* Mini glowing oscilloscope waveform mouth */}
            <path
              d="M 18.5 35 L 21.5 33 L 24.5 37 L 28 32.2 L 31.5 37 L 34.5 33 L 37.5 35"
              stroke="#DDFDFD"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        ) : mood === 'code' ? (
          <>
            <path d="M 18.5 26.5 L 22 29 L 18.5 31.5" stroke="#DDFDFD" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="24.5" y1="31.5" x2="29.5" y2="31.5" stroke="#DDFDFD" strokeWidth="2" strokeLinecap="round" />
            <circle cx="35.5" cy="28.5" r="2.2" fill="#C9FAFC" />
            <path d="M 23 36 Q 28 38.5 33 36" stroke="#C9FAFC" strokeWidth="1.7" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="22" cy="28" r="2.6" fill="#C9FAFC" />
            <circle cx="34" cy="28" r="2.6" fill="#C9FAFC" />
            {/* Iconic wavy :3 smile */}
            <path
              d="M 20.5 34.5 Q 24 37.5 28 34.8 Q 32 37.5 35.5 34.5"
              stroke="#DDFDFD"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
          </>
        )}
      </svg>
    </div>
  );
}

/**
 * Clean illustrated student coder avatar for TikTok-style & avatar chats.
 */
export function StudentChatAvatar({ tiktok = false }: { tiktok?: boolean }) {
  return (
    <div
      className={
        tiktok
          ? 'w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#22353C] border-2 border-[#9AC0C6]/50 shadow-[-3px_3px_0_#0A1114] flex items-center justify-center shrink-0 overflow-hidden'
          : 'w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#22353C] border border-[#9AC0C6]/45 flex items-center justify-center shrink-0 overflow-hidden'
      }
      aria-hidden="true"
    >
      <svg viewBox="0 0 56 56" fill="none" className="w-full h-full">
        {/* Hoodie shoulders */}
        <path
          d="M 10 56 C 11 43, 18 38, 28 38 C 38 38, 45 43, 46 56 Z"
          fill="#3B5B64"
          stroke="#131C20"
          strokeWidth="2.3"
        />
        {/* Head */}
        <circle cx="28" cy="24" r="11.5" fill="#DCEEEF" stroke="#131C20" strokeWidth="2.3" />
        {/* Hair */}
        <path
          d="M 16.5 23 C 17 14, 25 11, 34 13 C 39 14.5, 40.5 19, 39.5 22 C 36 18, 29 17, 22 19.5 C 19 20.5, 17.5 22, 16.5 23 Z"
          fill="#273D44"
          stroke="#131C20"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Headphones in TikTok mode */}
        {tiktok && (
          <>
            <path d="M 15.5 24 C 15.5 12, 40.5 12, 40.5 24" stroke="#9AC0C6" strokeWidth="2.3" strokeLinecap="round" />
            <rect x="13" y="21" width="4.4" height="8" rx="2.2" fill="#BDD9DC" stroke="#131C20" strokeWidth="1.6" />
            <rect x="38.6" y="21" width="4.4" height="8" rx="2.2" fill="#BDD9DC" stroke="#131C20" strokeWidth="1.6" />
          </>
        )}
        {/* Eyes & smile */}
        <circle cx="24" cy="25" r="1.7" fill="#131C20" />
        <circle cx="32" cy="25" r="1.7" fill="#131C20" />
        <path d="M 24.5 29.8 Q 28 32.3 31.5 29.8" stroke="#131C20" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function shouldShowChatCharacters(mode: ChatCharacterMode): boolean {
  return mode === 'avatars' || mode === 'tiktok';
}
