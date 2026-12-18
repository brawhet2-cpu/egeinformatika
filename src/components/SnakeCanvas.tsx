import { useEffect, useRef } from 'react';
import { MascotMood } from '../types';

const MOOD_ALT: Record<MascotMood, string> = {
  idle: 'Пайтик',
  talk: 'Пайтик объясняет тему',
  celebrate: 'Пайтик радуется, а змейка просыпается и шипит',
  thinking: 'Пайтик размышляет',
  react: 'Пайтик в восторге',
  encourage: 'Пайтик поддерживает',
};

const STAGE_W = 360;
const STAGE_H = 380;

// Logical reference coordinate system (matches original 640x616 layout math, even though PNGs are optimized 440x424)
const ART_W = 640;
const ART_H = 616;

const BASE_IMG_SRC = '/assets/mascot/paitik-crt-base.png';
const HEADLESS_IMG_SRC = '/assets/mascot/paitik-crt-headless.png';
const SNAKE_UPPER_SRC = '/assets/mascot/paitik-snake-upper.png';
const SNAKE_JAW_SRC = '/assets/mascot/paitik-snake-jaw.png';

// Exact scaled size of the 220x140 head/jaw cutouts mapped into 640x616 logical artwork space
const HEAD_SPRITE_W = (220 * ART_W) / 440; // 320
const HEAD_SPRITE_H = (140 * ART_H) / 424; // ~203.4

// Monitor draw rect inside the 360x380 stage (clean levitation gap above rings at every frame)
const DRAW_W = 282;
const DRAW_H = Math.round((DRAW_W * ART_H) / ART_W); // 271px
const DRAW_X = Math.round((STAGE_W - DRAW_W) / 2); // 39px
const DRAW_Y = 8;

// Cap frame rate at ~32 FPS for super-lightweight CPU/GPU usage while staying silky smooth
const FRAME_INTERVAL_MS = 1000 / 32;

interface HoverParams {
  floatAmp: number;
  floatSpeed: number;
  tiltAmp: number;
  ringPulseSpeed: number;
  ringGlow: number;
  waveRingStrength: number;
}

const MOOD_HOVER: Record<MascotMood, HoverParams> = {
  idle: {
    floatAmp: 5.5,
    floatSpeed: 1.75,
    tiltAmp: 0.015,
    ringPulseSpeed: 1.9,
    ringGlow: 0.72,
    waveRingStrength: 0,
  },
  talk: {
    floatAmp: 6.5,
    floatSpeed: 2.3,
    tiltAmp: 0.024,
    ringPulseSpeed: 2.9,
    ringGlow: 0.88,
    waveRingStrength: 0.5,
  },
  celebrate: {
    floatAmp: 8.5,
    floatSpeed: 2.8,
    tiltAmp: 0.03,
    ringPulseSpeed: 3.5,
    ringGlow: 1.0,
    waveRingStrength: 1.0,
  },
  thinking: {
    floatAmp: 4.0,
    floatSpeed: 1.2,
    tiltAmp: 0.018,
    ringPulseSpeed: 1.35,
    ringGlow: 0.65,
    waveRingStrength: 0,
  },
  react: {
    floatAmp: 8.0,
    floatSpeed: 2.9,
    tiltAmp: 0.028,
    ringPulseSpeed: 3.4,
    ringGlow: 0.96,
    waveRingStrength: 0.85,
  },
  encourage: {
    floatAmp: 4.8,
    floatSpeed: 1.5,
    tiltAmp: 0.016,
    ringPulseSpeed: 1.65,
    ringGlow: 0.78,
    waveRingStrength: 0.12,
  },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

// Module-level shared image cache (decoded once across the whole app)
interface CachedSprite {
  img: HTMLImageElement;
  loaded: boolean;
}

const spriteCache: Record<string, CachedSprite> = {};

function getSprite(src: string, onLoad: () => void): CachedSprite {
  let entry = spriteCache[src];
  if (!entry) {
    const img = new Image();
    entry = { img, loaded: false };
    spriteCache[src] = entry;
    img.onload = () => {
      entry.loaded = true;
      onLoad();
    };
    img.src = src;
  } else if (!entry.loaded) {
    entry.img.addEventListener('load', onLoad, { once: true });
  }
  return entry;
}

interface SnakeCanvasProps {
  mood: MascotMood;
  roam?: boolean;
  impulseNonce?: number;
  className?: string;
}

/**
 * Optimized (~32 FPS, zero shadowBlur) CRT monitor + sea-glass python mascot.
 * Reproduces the user's artwork & video animations:
 * - Idle: pie-cut eyes, blinking, wavy :3 smile, sleeping snake
 * - Talk: live neon cyan audio oscilloscope waveform mouth + blinking LEDs
 * - Celebrate (lesson end): happy ^ ^ eyes + /// blush + D-smile + bursting sparks
 *   + levitation waveform ring + WAKE-UP & HISSING SNAKE on top of the monitor!
 */
export function SnakeCanvas({
  mood,
  roam = false,
  impulseNonce = 0,
  className = 'w-full h-full',
}: SnakeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const moodRef = useRef<MascotMood>(mood);
  const roamRef = useRef<boolean>(roam);
  const impulseTimeRef = useRef<number>(-10);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  useEffect(() => {
    roamRef.current = roam;
  }, [roam]);

  useEffect(() => {
    if (impulseNonce > 0) {
      impulseTimeRef.current = performance.now() / 1000;
    }
  }, [impulseNonce]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    // Cap DPR at 1.5 for crisp visuals with ~45% less GPU fill-rate than dpr=2
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(STAGE_W * dpr);
    canvas.height = Math.round(STAGE_H * dpr);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let isVisible = true;
    let isPageVisible = !document.hidden;
    let lastDrawMs = 0;
    let lastNow = performance.now() / 1000;

    const cur: HoverParams = { ...MOOD_HOVER[moodRef.current] };
    let floatPhase = 0;
    let ringPhase = 0;

    let nextBlinkAt = lastNow + 2.5 + Math.random() * 2.2;
    let blinkStart = -10;

    let lookX = 0;
    let lookY = 0;

    // Pre-cache static gradients ONCE (zero per-frame gradient allocation!)
    const cxRing = STAGE_W * 0.49;
    const beamGrad = ctx.createLinearGradient(cxRing, 286, cxRing, 366);
    beamGrad.addColorStop(0, 'rgba(148, 232, 240, 0.14)');
    beamGrad.addColorStop(0.55, 'rgba(116, 212, 224, 0.08)');
    beamGrad.addColorStop(1, 'rgba(116, 212, 224, 0)');

    const screenGlowIdle = ctx.createRadialGradient(274, 356, 10, 274, 356, 152);
    screenGlowIdle.addColorStop(0, 'rgba(128, 238, 246, 0.11)');
    screenGlowIdle.addColorStop(1, 'rgba(128, 238, 246, 0)');

    const screenGlowBright = ctx.createRadialGradient(274, 356, 12, 274, 356, 165);
    screenGlowBright.addColorStop(0, 'rgba(128, 238, 246, 0.19)');
    screenGlowBright.addColorStop(1, 'rgba(128, 238, 246, 0)');

    // Fast zero-shadowBlur two-pass phosphor stroke (10x faster than ctx.shadowBlur!)
    const phosphorStroke = (drawPath: () => void, coreWidth: number, alpha = 1) => {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.globalAlpha = 0.28 * alpha;
      ctx.strokeStyle = '#74E8F2';
      ctx.lineWidth = coreWidth * 2.45;
      drawPath();
      ctx.stroke();

      ctx.globalAlpha = 0.98 * alpha;
      ctx.strokeStyle = '#E4FFFF';
      ctx.lineWidth = coreWidth;
      drawPath();
      ctx.stroke();
      ctx.restore();
    };

    const drawLevitationRings = (t: number, hoverY: number, joySwell: number) => {
      const baseTopY = 296 + hoverY * 0.2;
      const glow = cur.ringGlow + joySwell * 0.18;
      const waveAmt = clamp(cur.waveRingStrength + joySwell * 0.85, 0, 1);

      ctx.save();

      // Vertical holo-beam glow
      ctx.globalAlpha = clamp(glow, 0.5, 1);
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(cxRing - 68, baseTopY - 10);
      ctx.lineTo(cxRing + 68, baseTopY - 10);
      ctx.lineTo(cxRing + 26, baseTopY + 64);
      ctx.lineTo(cxRing - 26, baseTopY + 64);
      ctx.closePath();
      ctx.fill();

      const rings = [
        { dy: 12, rx: 66, ry: 12, phaseOff: 0, alpha: 0.95, lw: 3.0 },
        { dy: 38, rx: 44, ry: 8.5, phaseOff: 1.15, alpha: 0.82, lw: 2.4 },
        { dy: 59, rx: 23, ry: 5.0, phaseOff: 2.3, alpha: 0.68, lw: 1.9 },
      ];

      for (let idx = 0; idx < rings.length; idx++) {
        const rg = rings[idx];
        const pulse = reducedMotion ? 0 : Math.sin(ringPhase - rg.phaseOff);
        const rx = rg.rx * (1 + pulse * 0.042 + joySwell * 0.045);
        const ry = rg.ry * (1 + pulse * 0.045);
        const y = baseTopY + rg.dy + pulse * 2.0;
        const a = clamp(rg.alpha * (0.82 + pulse * 0.12) * glow, 0.25, 1);

        // Outer soft glow pass
        ctx.globalAlpha = a * 0.28;
        ctx.strokeStyle = '#6CE6F0';
        ctx.lineWidth = rg.lw * 3.1;
        ctx.beginPath();
        ctx.ellipse(cxRing, y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Crisp bright cyan core ring
        ctx.globalAlpha = a * 0.92;
        ctx.strokeStyle = '#DDFDFD';
        ctx.lineWidth = rg.lw * 0.85;
        ctx.beginPath();
        ctx.ellipse(cxRing, y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Video 00:07 signature: glowing audio waveform pulsing across the top levitation ring!
        if (idx === 0 && waveAmt > 0.06 && !reducedMotion) {
          const pts = 24;
          const span = rx * 1.54;
          phosphorStroke(
            () => {
              ctx.beginPath();
              for (let i = 0; i <= pts; i++) {
                const u = i / pts;
                const env = Math.sin(u * Math.PI);
                const x = cxRing - span * 0.5 + u * span;
                const w =
                  (Math.sin(u * Math.PI * 7 - t * 13) * 0.65 +
                    Math.sin(u * Math.PI * 13 + t * 8.5) * 0.35) *
                  9.5 *
                  waveAmt *
                  env;
                const py = y + w;
                if (i === 0) ctx.moveTo(x, py);
                else ctx.lineTo(x, py);
              }
            },
            1.7,
            waveAmt * 0.9
          );
        }
      }

      ctx.restore();
    };

    // Classic retro pie-cut eye matching the photo cleanly (zero shadowBlur!)
    const drawPieEye = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      blinkScaleY: number,
      gazeX: number,
      gazeY: number
    ) => {
      ctx.save();
      ctx.translate(cx + gazeX, cy + gazeY);

      if (blinkScaleY < 0.24) {
        phosphorStroke(
          () => {
            ctx.beginPath();
            ctx.moveTo(-rx * 0.9, 2);
            ctx.quadraticCurveTo(0, -4, rx * 0.9, 2);
          },
          3.4,
          0.95
        );
        ctx.restore();
        return;
      }

      ctx.scale(1, blinkScaleY);

      const traceDome = () => {
        ctx.beginPath();
        ctx.moveTo(-rx, ry * 0.84);
        ctx.bezierCurveTo(-rx * 1.04, -ry * 1.06, rx * 1.04, -ry * 1.06, rx, ry * 0.84);
        ctx.quadraticCurveTo(0, ry * 0.64, -rx, ry * 0.84);
        ctx.closePath();
      };

      // Filled inner phosphor pie-cut iris
      ctx.save();
      traceDome();
      ctx.clip();

      ctx.fillStyle = '#C9FAFC';
      ctx.beginPath();
      const ix = clamp(gazeX * 0.38, -3.5, 3.5);
      const iy = clamp(gazeY * 0.35, -3, 3);
      ctx.moveTo(ix + 1, iy + 2);
      ctx.arc(ix + 1, iy + 2, rx * 0.94, 0.3, Math.PI * 2 - 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      phosphorStroke(traceDome, 2.8, 0.96);

      // Cute lower eyelid flourish
      phosphorStroke(
        () => {
          ctx.beginPath();
          ctx.moveTo(-rx * 1.1, ry * 0.94);
          ctx.quadraticCurveTo(0, ry * 0.66, rx * 1.1, ry * 0.94);
        },
        2.4,
        0.9
      );

      ctx.restore();
    };

    // Happy curved smiling eyes (^ ^) with cute outer eyelashes (matching video 00:07!)
    const drawHappyArchEye = (
      cx: number,
      cy: number,
      w: number,
      h: number,
      side: -1 | 1,
      withWing = false
    ) => {
      if (withWing) {
        ctx.save();
        ctx.fillStyle = '#E0FFFF';
        ctx.beginPath();
        ctx.moveTo(cx - w, cy + h * 0.38);
        ctx.quadraticCurveTo(cx, cy - h * 0.95, cx + w, cy + h * 0.38);
        ctx.quadraticCurveTo(cx, cy - h * 0.25, cx - w, cy + h * 0.38);
        ctx.closePath();
        // Soft outer glow fill
        ctx.globalAlpha = 0.26;
        ctx.strokeStyle = '#6CE6F0';
        ctx.lineWidth = 9;
        ctx.stroke();
        ctx.globalAlpha = 0.98;
        ctx.fill();

        // Cute outer eyelash flick
        const wx = cx + side * (w * 0.88);
        const wy = cy + h * 0.08;
        phosphorStroke(
          () => {
            ctx.beginPath();
            ctx.moveTo(wx, wy);
            ctx.lineTo(wx + side * 12, wy - 9);
          },
          3.4,
          0.95
        );
        ctx.restore();
      } else {
        phosphorStroke(
          () => {
            ctx.beginPath();
            ctx.moveTo(cx - w, cy + h * 0.35);
            ctx.quadraticCurveTo(cx, cy - h, cx + w, cy + h * 0.35);
          },
          4.5,
          1
        );
      }
    };

    const drawBlush = (cx: number, cy: number) => {
      phosphorStroke(
        () => {
          ctx.beginPath();
          for (let k = -1; k <= 1; k++) {
            const ox = cx + k * 8.5;
            ctx.moveTo(ox + 3, cy - 6.5);
            ctx.lineTo(ox - 3, cy + 6.5);
          }
        },
        2.3,
        0.88
      );
    };

    /**
     * Authentic hand-painted wake-up & hiss animation matching the reference video:
     * Uses the real artwork's upper head & lower jaw cutouts (paitik-snake-upper.png &
     * paitik-snake-jaw.png) so line weight, sea-glass cel-shading, and proportions stay
     * 100% seamless with the rest of the illustration.
     */
    const drawAwakeHissingSnakeHead = (t: number) => {
      const upperSprite = spriteCache[SNAKE_UPPER_SRC];
      const jawSprite = spriteCache[SNAKE_JAW_SRC];
      if (!upperSprite?.loaded || !jawSprite?.loaded) return;

      // Smooth organic ~3.3s cycle: calm rest -> soft lift & open hiss -> gentle close
      const cycle = reducedMotion ? 0.44 : (t * 0.30) % 1.0;
      let hiss = 0;
      if (cycle >= 0.10 && cycle <= 0.80) {
        const u = (cycle - 0.10) / 0.70;
        // Smooth bell curve with gentle plateau during hiss
        hiss = Math.pow(Math.sin(u * Math.PI), 1.1);
      }

      // Subtle, restrained motion matching the original video (no exaggerated bobbing)
      const breath = reducedMotion ? 0 : Math.sin(t * 2.6) * 0.9;
      const liftY = -hiss * 5.2 + breath * 0.5;
      const upperRot = hiss * 0.145; // ~8.3 deg gentle upward head tilt
      const jawRot = -hiss * 0.295;  // ~16.9 deg smooth lower jaw drop

      // Key landmarks in 640x616 logical artwork space (aligned pixel-for-pixel with base PNG)
      const neckX = 216;
      const neckY = 76;
      const jawX = 177;
      const jawY = 113;

      ctx.save();

      // 1) Seamless painted-tone neck bridge tucked behind neck joint when head tilts up
      if (hiss > 0.02) {
        ctx.save();
        ctx.fillStyle = '#89B5B3';
        ctx.beginPath();
        ctx.moveTo(226, 46);
        ctx.quadraticCurveTo(210, 44 + liftY * 0.6, 192, 50 + liftY);
        ctx.lineTo(192, 112 + liftY);
        ctx.quadraticCurveTo(212, 110, 224, 108);
        ctx.closePath();
        ctx.fill();

        // Matching dark-teal top ink contour
        ctx.strokeStyle = '#243A40';
        ctx.lineWidth = 3.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(224, 46);
        ctx.quadraticCurveTo(210, 45 + liftY * 0.6, 194, 50 + liftY);
        ctx.stroke();
        ctx.restore();
      }

      // 2) Head pivot group anchored cleanly at the neck joint
      ctx.translate(neckX, neckY + liftY);
      ctx.rotate(upperRot);
      ctx.translate(-neckX, -neckY);

      // 3) Dark plum inner mouth interior tucked neatly between upper lip & hinged jaw
      if (hiss > 0.03) {
        // Compute front of rotated lower chin so mouth fill fits snugly with zero overhang
        const dx = 114 - jawX;
        const dy = 140 - jawY;
        const cosJ = Math.cos(jawRot);
        const sinJ = Math.sin(jawRot);
        const chinX = jawX + dx * cosJ - dy * sinJ;
        const chinY = jawY + dx * sinJ + dy * cosJ;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(jawX + 2, jawY - 1);
        ctx.quadraticCurveTo(142, 134, 107, 131);
        ctx.quadraticCurveTo(108, (131 + chinY) * 0.5 + 3, chinX, chinY - 2);
        ctx.quadraticCurveTo((chinX + jawX) * 0.52, (chinY + jawY) * 0.54 + 4, jawX + 2, jawY + 2);
        ctx.closePath();
        ctx.fillStyle = '#4B2B36';
        ctx.fill();

        // Soft warm inner throat highlight matching video color palette
        ctx.fillStyle = '#6A3D4C';
        ctx.beginPath();
        ctx.ellipse(
          (126 + chinX) * 0.5 + 8,
          (134 + chinY) * 0.5 + 1,
          14 * hiss,
          6 * hiss,
          -0.25,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.restore();
      }

      // 4) Real hand-painted lower jaw hinging smoothly down around the mouth corner
      ctx.save();
      ctx.translate(jawX, jawY);
      ctx.rotate(jawRot);
      ctx.translate(-jawX, -jawY);
      ctx.drawImage(jawSprite.img, 0, 0, HEAD_SPRITE_W, HEAD_SPRITE_H);
      ctx.restore();

      // 5) Graceful slender dusty-pink forked tongue gliding smoothly out (matching video row 3)
      if (hiss > 0.18) {
        const rawT = clamp((hiss - 0.18) / 0.62, 0, 1);
        const tAmt = 1 - Math.pow(1 - rawT, 2);
        const flick = reducedMotion ? 0 : Math.sin(t * 18) * 2.6 * tAmt;
        const reachX = 36 * tAmt;
        const reachY = 34 * tAmt;

        const startX = 140;
        const startY = 138;
        const cp1X = 118 - reachX * 0.35;
        const cp1Y = 140 + reachY * 0.25 + flick * 0.4;
        const cp2X = 104 - reachX * 0.85;
        const cp2Y = 146 + reachY * 0.65 + flick * 0.75;
        const tipX = 104 - reachX;
        const tipY = 146 + reachY + flick;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const traceTongue = () => {
          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.bezierCurveTo(cp1X, cp1Y, cp2X, cp2Y, tipX, tipY);
        };

        // Crisp dark-teal ink outline matching the illustration line weight
        ctx.strokeStyle = '#243A40';
        ctx.lineWidth = 6.8;
        traceTongue();
        ctx.stroke();

        // Muted dusty-rose tongue core matching the video
        ctx.strokeStyle = '#D98092';
        ctx.lineWidth = 3.5;
        traceTongue();
        ctx.stroke();

        // Delicate forked tips
        if (tAmt > 0.35) {
          const fAmt = (tAmt - 0.35) / 0.65;
          const fx1 = tipX - 6.5 * fAmt;
          const fy1 = tipY + 9.5 * fAmt;
          const fx2 = tipX + 4.5 * fAmt;
          const fy2 = tipY + 9.0 * fAmt;

          ctx.strokeStyle = '#243A40';
          ctx.lineWidth = 4.6;
          ctx.beginPath();
          ctx.moveTo(tipX, tipY);
          ctx.lineTo(fx1, fy1);
          ctx.moveTo(tipX, tipY);
          ctx.lineTo(fx2, fy2);
          ctx.stroke();

          ctx.strokeStyle = '#D98092';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(tipX, tipY);
          ctx.lineTo(fx1, fy1);
          ctx.moveTo(tipX, tipY);
          ctx.lineTo(fx2, fy2);
          ctx.stroke();
        }

        ctx.restore();
      }

      // 6) Tiny delicate painted upper fang tucked neatly under the upper lip (video row 3)
      if (hiss > 0.24) {
        const fAlpha = clamp((hiss - 0.24) / 0.35, 0, 1);
        ctx.save();
        ctx.globalAlpha = fAlpha;
        ctx.fillStyle = '#F2FAFA';
        ctx.strokeStyle = '#243A40';
        ctx.lineWidth = 2.2;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(114, 130);
        ctx.lineTo(118, 139);
        ctx.lineTo(123, 131);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 7) Real hand-painted upper head drawn seamlessly on top
      ctx.drawImage(upperSprite.img, 0, 0, HEAD_SPRITE_W, HEAD_SPRITE_H);

      // 8) Subtle cohesive awake eye glint right along the painted eyelid curve (zero cartoonish bulge!)
      if (hiss > 0.16) {
        const eyeAmt = clamp((hiss - 0.16) / 0.4, 0, 1);
        ctx.save();
        ctx.globalAlpha = eyeAmt * 0.92;
        // Soft sea-glass highlight + sleek dark almond glint nestled cleanly on the eyelid
        ctx.fillStyle = '#21363B';
        ctx.beginPath();
        ctx.ellipse(167, 89.5, 6.2, 4.2 * eyeAmt, -0.35, 0, Math.PI * 2);
        ctx.fill();

        // Tiny crisp phosphor catchlight inside the sleek dark eye
        ctx.fillStyle = '#E8FAFA';
        ctx.beginPath();
        ctx.arc(165, 88.2, 1.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    };

    // Draw CRT screen faces & waking snake in unified 640x616 artwork coordinate space
    const drawCrtOverlay = (
      t: number,
      m: MascotMood,
      blinkScaleY: number,
      joySwell: number
    ) => {
      ctx.save();
      const sx = DRAW_W / ART_W;
      const sy = DRAW_H / ART_H;
      ctx.translate(DRAW_X, DRAW_Y);
      ctx.scale(sx, sy);

      // 1) Wake-up & hissing snake head on top of monitor during `celebrate`!
      if (m === 'celebrate') {
        drawAwakeHissingSnakeHead(t);
      }

      // 2) Clip strictly inside CRT glass screen
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(118, 224);
      ctx.quadraticCurveTo(274, 212, 434, 226);
      ctx.quadraticCurveTo(454, 354, 434, 480);
      ctx.quadraticCurveTo(274, 496, 118, 480);
      ctx.quadraticCurveTo(96, 354, 118, 224);
      ctx.closePath();
      ctx.clip();

      // Cached ambient radial phosphor glow
      ctx.fillStyle = m === 'celebrate' || m === 'react' ? screenGlowBright : screenGlowIdle;
      ctx.fillRect(92, 210, 368, 290);

      // Subtle CRT horizontal scan-bar sweep (lightweight solid translucent strip, zero gradient alloc)
      if (!reducedMotion) {
        const sweepY = 212 + ((t * 44) % 288);
        ctx.fillStyle = 'rgba(154, 240, 246, 0.045)';
        ctx.fillRect(94, sweepY - 14, 364, 28);
      }

      const leftEyeX = 202;
      const rightEyeX = 346;
      const eyeY = 330;
      const mouthX = 274;
      const mouthY = 412;

      const gazeX = lookX * 8 + (m === 'thinking' ? Math.sin(t * 1.1) * 10 : 0);
      const gazeY = lookY * 5.5 + (m === 'thinking' ? -8 : 0);

      if (m === 'celebrate' || m === 'react') {
        // === VIDEO 00:07: Happy ^ ^ winged eyes + /// blush + big open D-smile + bursting sparks ===
        const bounce = reducedMotion ? 0 : Math.sin(t * 7.0) * 3.0;

        drawHappyArchEye(leftEyeX, eyeY - 4 + bounce * 0.45, 38, 32, -1, true);
        drawHappyArchEye(rightEyeX, eyeY - 4 + bounce * 0.45, 38, 32, 1, true);

        drawBlush(leftEyeX - 38, eyeY + 34 + bounce * 0.35);
        drawBlush(rightEyeX + 38, eyeY + 34 + bounce * 0.35);

        // Big joyful filled D-smile with inner lower sheen (matching video 00:07!)
        const openScale = m === 'celebrate' ? 1.0 : 0.88 + joySwell * 0.14;
        const mw = 54 * openScale;
        const mh = 43 * openScale;
        const my = mouthY - 12 + bounce * 0.3;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(mouthX - mw, my);
        ctx.quadraticCurveTo(mouthX, my + 10, mouthX + mw, my);
        ctx.bezierCurveTo(mouthX + mw * 0.88, my + mh + 12, mouthX - mw * 0.88, my + mh + 12, mouthX - mw, my);
        ctx.closePath();

        // Outer soft bloom stroke (fast, zero shadowBlur!)
        ctx.globalAlpha = 0.28;
        ctx.strokeStyle = '#6CE6F0';
        ctx.lineWidth = 10;
        ctx.stroke();

        ctx.globalAlpha = 0.96;
        ctx.fillStyle = '#D6FCFD';
        ctx.fill();

        // Soft inner lower mouth shade (like video 00:07!)
        ctx.clip();
        ctx.fillStyle = 'rgba(72, 146, 156, 0.42)';
        ctx.beginPath();
        ctx.ellipse(mouthX, my + mh + 6, mw * 0.72, mh * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Radial bursting cyan sparks around the face (video 00:07)
        if (!reducedMotion) {
          const sparkAngles = [-2.6, -2.1, -1.55, -1.0, -0.5, 0.28, 0.78, 2.38, 2.86];
          for (let idx = 0; idx < sparkAngles.length; idx++) {
            const ang = sparkAngles[idx];
            const cyc = (t * 1.1 + idx * 0.27) % 1.0;
            const life = Math.sin(cyc * Math.PI);
            const rInner = 110 + cyc * 30;
            const rOuter = rInner + 12 * life;
            phosphorStroke(
              () => {
                ctx.beginPath();
                ctx.moveTo(mouthX + Math.cos(ang) * rInner, 360 + Math.sin(ang) * rInner * 0.74);
                ctx.lineTo(mouthX + Math.cos(ang) * rOuter, 360 + Math.sin(ang) * rOuter * 0.74);
              },
              2.6,
              life * 0.92
            );
          }
        }
      } else if (m === 'encourage') {
        drawHappyArchEye(leftEyeX, eyeY - 2, 34, 24, -1, false);
        drawHappyArchEye(rightEyeX, eyeY - 2, 34, 24, 1, false);

        phosphorStroke(
          () => {
            ctx.beginPath();
            ctx.moveTo(mouthX - 64, mouthY - 8);
            ctx.quadraticCurveTo(mouthX, mouthY + 32, mouthX + 64, mouthY - 8);
          },
          4.3,
          0.98
        );
      } else if (m === 'talk') {
        // === VIDEO 00:03..00:04: Pie-cut eyes + live neon oscilloscope waveform mouth! ===
        drawPieEye(leftEyeX, eyeY, 32, 40, blinkScaleY, gazeX * 0.7, gazeY * 0.7);
        drawPieEye(rightEyeX, eyeY, 32, 40, blinkScaleY, gazeX * 0.7, gazeY * 0.7);

        const pts = 32;
        const span = 166;
        const amp = reducedMotion
          ? 13
          : 14 + 10 * Math.abs(Math.sin(t * 7.0)) + 4.5 * Math.sin(t * 15.5);

        // Ghost wave
        phosphorStroke(
          () => {
            ctx.beginPath();
            for (let i = 0; i <= pts; i++) {
              const u = i / pts;
              const env = Math.pow(Math.sin(u * Math.PI), 0.78);
              const x = mouthX - span * 0.5 + u * span;
              const y =
                mouthY +
                (Math.sin(u * Math.PI * 6 + t * 17) * 0.55 +
                  Math.sin(u * Math.PI * 11 - t * 12) * 0.45) *
                  amp *
                  0.62 *
                  env;
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
          },
          1.9,
          0.52
        );

        // Main vocal waveform
        phosphorStroke(
          () => {
            ctx.beginPath();
            for (let i = 0; i <= pts; i++) {
              const u = i / pts;
              const env = Math.pow(Math.sin(u * Math.PI), 0.68);
              const x = mouthX - span * 0.5 + u * span;
              const y =
                mouthY +
                (Math.sin(u * Math.PI * 5 - t * 19.5) * 0.62 +
                  Math.sin(u * Math.PI * 9 + t * 14) * 0.38) *
                  amp *
                  env;
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
          },
          3.4,
          1.0
        );
      } else if (m === 'thinking') {
        drawPieEye(leftEyeX, eyeY - 4, 31, 38, blinkScaleY, gazeX, gazeY);
        drawPieEye(rightEyeX, eyeY - 4, 31, 38, blinkScaleY, gazeX, gazeY);

        phosphorStroke(
          () => {
            ctx.beginPath();
            ctx.moveTo(mouthX - 40, mouthY + 2);
            ctx.bezierCurveTo(
              mouthX - 16,
              mouthY - 8,
              mouthX + 16,
              mouthY + 12,
              mouthX + 40,
              mouthY - 2
            );
          },
          3.6,
          0.94
        );

        for (let k = 0; k < 3; k++) {
          const pulse = reducedMotion ? 0.7 : 0.35 + 0.65 * Math.max(0, Math.sin(t * 3.4 - k * 0.85));
          ctx.save();
          ctx.globalAlpha = pulse;
          ctx.fillStyle = '#DDFDFD';
          ctx.beginPath();
          ctx.arc(386 + k * 14, 254, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else {
        // === IDLE (exact match to photo): Pie-cut eyes + cute wavy :3 mouth ===
        drawPieEye(leftEyeX, eyeY, 32, 40, blinkScaleY, gazeX, gazeY);
        drawPieEye(rightEyeX, eyeY, 32, 40, blinkScaleY, gazeX, gazeY);

        const breath = reducedMotion ? 0 : Math.sin(t * 2.0) * 2.2;
        phosphorStroke(
          () => {
            ctx.beginPath();
            ctx.moveTo(mouthX - 76, mouthY - 8 + breath * 0.4);
            ctx.bezierCurveTo(
              mouthX - 55,
              mouthY + 18 + breath,
              mouthX - 22,
              mouthY + 15 + breath,
              mouthX,
              mouthY - 1 + breath * 0.3
            );
            ctx.bezierCurveTo(
              mouthX + 22,
              mouthY + 15 + breath,
              mouthX + 55,
              mouthY + 18 + breath,
              mouthX + 76,
              mouthY - 8 + breath * 0.4
            );
          },
          4.0,
          0.98
        );

        phosphorStroke(
          () => {
            ctx.beginPath();
            ctx.moveTo(mouthX - 82, mouthY - 12 + breath * 0.4);
            ctx.lineTo(mouthX - 72, mouthY - 5 + breath * 0.4);
            ctx.moveTo(mouthX + 82, mouthY - 12 + breath * 0.4);
            ctx.lineTo(mouthX + 72, mouthY - 5 + breath * 0.4);
          },
          2.8,
          0.84
        );
      }

      ctx.restore(); // end CRT screen clip

      // Subtle glowing power button ring (fast, zero shadowBlur!)
      const pwrPulse = reducedMotion
        ? 0.55
        : m === 'celebrate' || m === 'react'
        ? 0.8 + 0.2 * Math.sin(t * 6.5)
        : 0.44 + 0.2 * Math.sin(t * 2.0);
      ctx.save();
      ctx.globalAlpha = pwrPulse * 0.32;
      ctx.strokeStyle = '#6CE6F0';
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.arc(454, 543, 18, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = pwrPulse * 0.78;
      ctx.strokeStyle = '#C9FAFC';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(454, 543, 18, 0, Math.PI * 2);
      ctx.stroke();

      // Sequential soft cyan activity LEDs while talking/thinking
      if ((m === 'talk' || m === 'thinking') && !reducedMotion) {
        const activeDot = Math.floor(t * (m === 'talk' ? 5.0 : 2.0)) % 3;
        const dotXs = [90, 111, 132];
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = '#C9FAFC';
        ctx.beginPath();
        ctx.arc(dotXs[activeDot], 539, 4.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.restore();
    };

    const renderFrame = (nowMs: number) => {
      if (!reducedMotion && isVisible && isPageVisible) {
        rafId = window.requestAnimationFrame(renderFrame);
      }

      // 32 FPS frame cap for snappy low-CPU performance
      if (lastDrawMs > 0 && nowMs - lastDrawMs < FRAME_INTERVAL_MS) {
        return;
      }
      lastDrawMs = nowMs;

      const t = nowMs / 1000;
      const dt = Math.min(0.06, Math.max(0.001, t - lastNow));
      lastNow = t;

      const activeMood = moodRef.current;
      const target = MOOD_HOVER[activeMood];
      const smooth = 1 - Math.exp(-dt * 4.2);

      cur.floatAmp = lerp(cur.floatAmp, target.floatAmp, smooth);
      cur.floatSpeed = lerp(cur.floatSpeed, target.floatSpeed, smooth);
      cur.tiltAmp = lerp(cur.tiltAmp, target.tiltAmp, smooth);
      cur.ringPulseSpeed = lerp(cur.ringPulseSpeed, target.ringPulseSpeed, smooth);
      cur.ringGlow = lerp(cur.ringGlow, target.ringGlow, smooth);
      cur.waveRingStrength = lerp(cur.waveRingStrength, target.waveRingStrength, smooth);

      const impAge = t - impulseTimeRef.current;
      const joySwell =
        impAge >= 0 && impAge < 1.3
          ? Math.sin(Math.min(Math.PI, impAge * 2.8)) * Math.exp(-impAge * 1.2)
          : 0;

      if (t >= nextBlinkAt) {
        blinkStart = t;
        nextBlinkAt = t + 2.8 + Math.random() * 2.4;
      }
      const bAge = t - blinkStart;
      let blinkScaleY = 1;
      if (bAge >= 0 && bAge < 0.16) {
        blinkScaleY = 1 - Math.sin((bAge / 0.16) * Math.PI) * 0.94;
      }

      const p = pointerRef.current;
      lookX = lerp(lookX, p.active ? p.x : 0, 1 - Math.exp(-dt * 4.5));
      lookY = lerp(lookY, p.active ? p.y : 0, 1 - Math.exp(-dt * 4.5));

      if (!reducedMotion) {
        floatPhase += dt * cur.floatSpeed;
        ringPhase += dt * cur.ringPulseSpeed;
      }

      const hoverY = reducedMotion
        ? 0
        : Math.sin(floatPhase) * cur.floatAmp - joySwell * 10;
      const hoverX = roamRef.current && !reducedMotion ? Math.sin(floatPhase * 0.5) * 4 : 0;
      const tilt = reducedMotion
        ? 0
        : Math.sin(floatPhase * 0.65) * cur.tiltAmp + lookX * 0.022;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, STAGE_W, STAGE_H);

      // 1) Animated holographic levitation rings beneath monitor
      drawLevitationRings(t, hoverY, reducedMotion ? 0 : joySwell);

      // 2) Hovering CRT monitor + sleeping OR waking-hissing snake + live phosphor screen
      ctx.save();
      const pivotX = STAGE_W * 0.5 + hoverX;
      const pivotY = DRAW_Y + DRAW_H * 0.54 + hoverY;
      ctx.translate(pivotX, pivotY);
      ctx.rotate(tilt);
      const stretch = reducedMotion ? 0 : joySwell * 0.03;
      ctx.scale(1 - stretch * 0.55, 1 + stretch);
      ctx.translate(-STAGE_W * 0.5, -(DRAW_Y + DRAW_H * 0.54));

      const baseSprite = spriteCache[BASE_IMG_SRC];
      const headlessSprite = spriteCache[HEADLESS_IMG_SRC];
      const upperSprite = spriteCache[SNAKE_UPPER_SRC];
      const jawSprite = spriteCache[SNAKE_JAW_SRC];
      const useAnimatedSnakeHead =
        activeMood === 'celebrate' &&
        headlessSprite?.loaded &&
        upperSprite?.loaded &&
        jawSprite?.loaded;
      const activeSprite = useAnimatedSnakeHead ? headlessSprite : baseSprite;

      if (activeSprite?.loaded) {
        ctx.drawImage(activeSprite.img, DRAW_X, DRAW_Y, DRAW_W, DRAW_H);
      }
      drawCrtOverlay(t, activeMood, blinkScaleY, reducedMotion ? 0 : joySwell);

      ctx.restore();
    };

    const startLoop = () => {
      window.cancelAnimationFrame(rafId);
      lastDrawMs = 0;
      lastNow = performance.now() / 1000;
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const onSpriteReady = () => {
      if (isVisible && isPageVisible) startLoop();
    };
    getSprite(BASE_IMG_SRC, onSpriteReady);
    getSprite(HEADLESS_IMG_SRC, onSpriteReady);
    getSprite(SNAKE_UPPER_SRC, onSpriteReady);
    getSprite(SNAKE_JAW_SRC, onSpriteReady);

    const observer = new IntersectionObserver(
      (entries) => {
        const nextVis = entries[0]?.isIntersecting ?? true;
        if (nextVis !== isVisible) {
          isVisible = nextVis;
          if (isVisible && isPageVisible && !reducedMotion) startLoop();
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(canvas);

    const onVisibility = () => {
      isPageVisible = !document.hidden;
      if (isVisible && isPageVisible && !reducedMotion) startLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    startLoop();

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerRef.current = {
      x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
      y: ((e.clientY - rect.top) / rect.height) * 2 - 1,
      active: true,
    };
  };

  const handlePointerLeave = () => {
    pointerRef.current.active = false;
  };

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={MOOD_ALT[mood]}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`block select-none ${className}`}
    />
  );
}
