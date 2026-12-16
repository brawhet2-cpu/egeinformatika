import { useCallback, useEffect, useState } from 'react';

export type ChatWallpaperId = 'waves' | 'grid' | 'aurora' | 'doodles' | 'minimal';
export type BubbleShapeId = 'classic' | 'pill' | 'comic' | 'sharp';
export type BubbleSurfaceId = 'solid' | 'glass' | 'outline';
export type ChatCharacterMode = 'none' | 'avatars' | 'tiktok';

export interface ChatThemeConfig {
  wallpaper: ChatWallpaperId;
  bubbleShape: BubbleShapeId;
  bubbleSurface: BubbleSurfaceId;
  characterMode: ChatCharacterMode;
}

export const DEFAULT_CHAT_THEME: ChatThemeConfig = {
  wallpaper: 'waves',
  bubbleShape: 'classic',
  bubbleSurface: 'solid',
  characterMode: 'tiktok',
};

export const CHAT_WALLPAPERS: { id: ChatWallpaperId; label: string; previewBg: string }[] = [
  { id: 'waves', label: 'Волны', previewBg: 'linear-gradient(135deg, #121C20 0%, #243A42 55%, #142025 100%)' },
  { id: 'doodles', label: 'Пайтик-арт', previewBg: 'linear-gradient(135deg, #131E23 0%, #1C2E35 100%)' },
  { id: 'grid', label: 'Код-сетка', previewBg: 'radial-gradient(rgba(154,192,198,0.34) 1px, #121B1F 1px)' },
  { id: 'aurora', label: 'Сияние', previewBg: 'radial-gradient(circle at 22% 22%, #355660 0%, #131E22 74%)' },
  { id: 'minimal', label: 'Графит', previewBg: '#121A1D' },
];

export const BUBBLE_SHAPES: { id: BubbleShapeId; label: string }[] = [
  { id: 'classic', label: 'Классика' },
  { id: 'pill', label: 'Капля' },
  { id: 'comic', label: 'Комикс' },
  { id: 'sharp', label: 'Строгий' },
];

export const BUBBLE_SURFACES: { id: BubbleSurfaceId; label: string }[] = [
  { id: 'solid', label: 'Матовый' },
  { id: 'glass', label: 'Глянец' },
  { id: 'outline', label: 'Контур' },
];

export const CHARACTER_MODES: { id: ChatCharacterMode; label: string }[] = [
  { id: 'tiktok', label: 'ТикТок-чат' },
  { id: 'avatars', label: 'Аватарки' },
  { id: 'none', label: 'Без иконок' },
];

const STORAGE_KEY = 'pitonege_chat_theme_v2';
const THEME_EVENT = 'pitonege-chat-theme-change';

export function loadChatTheme(): ChatThemeConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CHAT_THEME;
    const parsed = JSON.parse(raw) as Partial<ChatThemeConfig>;
    return {
      wallpaper: CHAT_WALLPAPERS.some((w) => w.id === parsed.wallpaper)
        ? (parsed.wallpaper as ChatWallpaperId)
        : DEFAULT_CHAT_THEME.wallpaper,
      bubbleShape: BUBBLE_SHAPES.some((s) => s.id === parsed.bubbleShape)
        ? (parsed.bubbleShape as BubbleShapeId)
        : DEFAULT_CHAT_THEME.bubbleShape,
      bubbleSurface: BUBBLE_SURFACES.some((s) => s.id === parsed.bubbleSurface)
        ? (parsed.bubbleSurface as BubbleSurfaceId)
        : DEFAULT_CHAT_THEME.bubbleSurface,
      characterMode: CHARACTER_MODES.some((c) => c.id === parsed.characterMode)
        ? (parsed.characterMode as ChatCharacterMode)
        : DEFAULT_CHAT_THEME.characterMode,
    };
  } catch {
    return DEFAULT_CHAT_THEME;
  }
}

export function saveChatTheme(next: ChatThemeConfig): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: next }));
  } catch {
    // Ignore storage restrictions
  }
}

export function useChatTheme() {
  const [theme, setTheme] = useState<ChatThemeConfig>(() => loadChatTheme());

  useEffect(() => {
    const onExternal = (e: Event) => {
      const detail = (e as CustomEvent<ChatThemeConfig>).detail;
      if (detail) setTheme(detail);
    };
    window.addEventListener(THEME_EVENT, onExternal);
    return () => window.removeEventListener(THEME_EVENT, onExternal);
  }, []);

  const updateTheme = useCallback((patch: Partial<ChatThemeConfig>) => {
    setTheme((prev) => {
      const next = { ...prev, ...patch };
      saveChatTheme(next);
      return next;
    });
  }, []);

  return { theme, updateTheme };
}

export interface BubbleThemeClasses {
  mascotBubble: string;
  studentBubble: string;
  takeawayBubble: string;
  analogyBubble: string;
}

/**
 * Clean, seam-free messenger bubble styles (zero detached SVG tails, 100% opaque fills
 * so chat wallpapers never bleed through message text).
 */
export function getBubbleClasses(
  shape: BubbleShapeId,
  surface: BubbleSurfaceId
): BubbleThemeClasses {
  const mascotRadius =
    shape === 'pill'
      ? 'rounded-[24px] rounded-bl-[6px]'
      : shape === 'comic'
      ? 'rounded-2xl rounded-bl-none'
      : shape === 'sharp'
      ? 'rounded-lg border-l-[3px] border-l-[#9AC0C6]'
      : 'rounded-2xl rounded-bl-[4px]';

  const studentRadius =
    shape === 'pill'
      ? 'rounded-[24px] rounded-br-[6px]'
      : shape === 'comic'
      ? 'rounded-2xl rounded-br-none'
      : shape === 'sharp'
      ? 'rounded-lg border-r-[3px] border-r-[#DCEEEF]'
      : 'rounded-2xl rounded-br-[4px]';

  const borderW =
    shape === 'comic'
      ? 'border-2'
      : surface === 'outline'
      ? 'border-[1.5px]'
      : 'border';

  const mascotShadow =
    shape === 'comic'
      ? surface === 'glass'
        ? 'shadow-[inset_0_1px_0_rgba(238,247,247,0.2),4px_4px_0_#0A1114]'
        : 'shadow-[4px_4px_0_#0A1114]'
      : surface === 'glass'
      ? 'shadow-[inset_0_1px_0_rgba(238,247,247,0.18),0_10px_24px_-14px_rgba(5,10,12,0.7)]'
      : 'shadow-[0_8px_20px_-14px_rgba(5,10,12,0.65)]';

  const studentShadow =
    shape === 'comic'
      ? surface === 'glass'
        ? 'shadow-[inset_0_1px_0_rgba(238,247,247,0.24),-4px_4px_0_#0A1114]'
        : 'shadow-[-4px_4px_0_#0A1114]'
      : surface === 'glass'
      ? 'shadow-[inset_0_1px_0_rgba(238,247,247,0.22),0_10px_24px_-14px_rgba(5,10,12,0.7)]'
      : 'shadow-[0_8px_20px_-14px_rgba(5,10,12,0.65)]';

  if (surface === 'glass') {
    return {
      mascotBubble: `${mascotRadius} ${borderW} bg-gradient-to-br from-[#233840] to-[#17252B] border-[#9AC0C6]/50 text-[#EEF7F7] ${mascotShadow}`,
      studentBubble: `${studentRadius} ${borderW} bg-gradient-to-br from-[#375862] to-[#264048] border-[#DCEEEF]/50 text-[#EEF7F7] ${studentShadow}`,
      takeawayBubble: `${mascotRadius} ${borderW} bg-gradient-to-br from-[#2C4A54] to-[#1D3138] border-[#DCEEEF]/65 text-white ${mascotShadow}`,
      analogyBubble: `${mascotRadius} border bg-gradient-to-br from-[#1E323A] to-[#152328] border-[#9AC0C6]/45 text-[#EEF7F7]`,
    };
  }

  if (surface === 'outline') {
    return {
      mascotBubble: `${mascotRadius} ${borderW} bg-[#121C20] border-[#8BB0B6]/70 text-[#EEF7F7] ${mascotShadow}`,
      studentBubble: `${studentRadius} ${borderW} bg-[#18282E] border-[#DCEEEF]/75 text-[#EEF7F7] ${studentShadow}`,
      takeawayBubble: `${mascotRadius} ${borderW} bg-[#16262C] border-[#EEF7F7]/80 text-white ${mascotShadow}`,
      analogyBubble: `${mascotRadius} border border-dashed bg-[#131E23] border-[#9AC0C6]/65 text-[#EEF7F7]`,
    };
  }

  // solid
  return {
    mascotBubble: `${mascotRadius} ${borderW} bg-[#1C2B31] border-[#6E959E]/35 text-[#EEF7F7] ${mascotShadow}`,
    studentBubble: `${studentRadius} ${borderW} bg-[#2B464F] border-[#9AC0C6]/40 text-[#EEF7F7] ${studentShadow}`,
    takeawayBubble: `${mascotRadius} ${borderW} bg-[#22363E] border-[#BDD9DC]/55 text-white ${mascotShadow}`,
    analogyBubble: `${mascotRadius} border bg-[#17252B] border-[#789FA7]/40 text-[#DCEEEF]`,
  };
}
