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
  wallpaper: 'minimal',
  bubbleShape: 'classic',
  bubbleSurface: 'solid',
  characterMode: 'avatars',
};

export const CHAT_WALLPAPERS: { id: ChatWallpaperId; label: string; previewBg: string }[] = [
  { id: 'minimal', label: 'Графит', previewBg: '#131518' },
  { id: 'grid', label: 'Сетка', previewBg: 'radial-gradient(rgba(236,238,240,0.22) 1px, #121417 1px)' },
  { id: 'waves', label: 'Кольца', previewBg: 'linear-gradient(135deg, #131518 0%, #1C2025 100%)' },
  { id: 'doodles', label: 'Штрихи', previewBg: 'linear-gradient(135deg, #131518 0%, #1A1D22 100%)' },
  { id: 'aurora', label: 'Оттенок', previewBg: 'linear-gradient(180deg, #1A2326 0%, #131518 100%)' },
];

export const BUBBLE_SHAPES: { id: BubbleShapeId; label: string }[] = [
  { id: 'classic', label: 'Классика' },
  { id: 'pill', label: 'Мягкий' },
  { id: 'comic', label: 'Комикс' },
  { id: 'sharp', label: 'Строгий' },
];

export const BUBBLE_SURFACES: { id: BubbleSurfaceId; label: string }[] = [
  { id: 'solid', label: 'Матовый' },
  { id: 'glass', label: 'Контраст' },
  { id: 'outline', label: 'Контур' },
];

export const CHARACTER_MODES: { id: ChatCharacterMode; label: string }[] = [
  { id: 'avatars', label: 'Аватарки' },
  { id: 'tiktok', label: 'Карточки' },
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
 * Clean graphite-neutral messenger bubbles with crisp 1px hairlines and zero overlapping shadows.
 */
export function getBubbleClasses(
  shape: BubbleShapeId,
  surface: BubbleSurfaceId
): BubbleThemeClasses {
  const mascotRadius =
    shape === 'pill'
      ? 'rounded-2xl rounded-bl-md'
      : shape === 'comic'
      ? 'rounded-xl rounded-bl-none'
      : shape === 'sharp'
      ? 'rounded-lg border-l-2 border-l-[#79C2C4]'
      : 'rounded-xl rounded-bl-[4px]';

  const studentRadius =
    shape === 'pill'
      ? 'rounded-2xl rounded-br-md'
      : shape === 'comic'
      ? 'rounded-xl rounded-br-none'
      : shape === 'sharp'
      ? 'rounded-lg border-r-2 border-r-[#ECEEF0]/40'
      : 'rounded-xl rounded-br-[4px]';

  const borderW = shape === 'comic' ? 'border-[1.5px]' : 'border';

  const comicShadow =
    shape === 'comic' ? 'shadow-[2px_2px_0_#0A0B0D]' : '';

  if (surface === 'glass') {
    return {
      mascotBubble: `${mascotRadius} ${borderW} bg-[#1E2126] border-white/[0.12] text-[#ECEEF0] ${comicShadow}`,
      studentBubble: `${studentRadius} ${borderW} bg-[#272B31] border-white/[0.16] text-[#ECEEF0] ${comicShadow}`,
      takeawayBubble: `${mascotRadius} ${borderW} bg-[#1B2225] border-[#79C2C4]/35 text-[#ECEEF0] ${comicShadow}`,
      analogyBubble: `${mascotRadius} border bg-[#191C20] border-white/[0.10] text-[#ECEEF0]`,
    };
  }

  if (surface === 'outline') {
    return {
      mascotBubble: `${mascotRadius} ${borderW} bg-[#131518] border-white/[0.14] text-[#ECEEF0] ${comicShadow}`,
      studentBubble: `${studentRadius} ${borderW} bg-[#17191C] border-white/[0.22] text-[#ECEEF0] ${comicShadow}`,
      takeawayBubble: `${mascotRadius} ${borderW} bg-[#14191C] border-[#79C2C4]/45 text-[#ECEEF0] ${comicShadow}`,
      analogyBubble: `${mascotRadius} border border-dashed bg-[#131518] border-white/[0.16] text-[#ECEEF0]`,
    };
  }

  // solid
  return {
    mascotBubble: `${mascotRadius} ${borderW} bg-[#1B1E23] border-white/[0.08] text-[#ECEEF0] ${comicShadow}`,
    studentBubble: `${studentRadius} ${borderW} bg-[#24282F] border-white/[0.10] text-[#ECEEF0] ${comicShadow}`,
    takeawayBubble: `${mascotRadius} ${borderW} bg-[#1A2124] border-[#79C2C4]/30 text-[#ECEEF0] ${comicShadow}`,
    analogyBubble: `${mascotRadius} border bg-[#16191D] border-white/[0.08] text-[#D8DDE2]`,
  };
}
