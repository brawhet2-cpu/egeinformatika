import { useEffect, useRef } from 'react';
import { MascotMood } from '../types';

const MOOD_ALT: Record<MascotMood, string> = {
  idle: 'Пайтик',
  talk: 'Пайтик объясняет тему',
  celebrate: 'Пайтик радуется',
  thinking: 'Пайтик размышляет',
  react: 'Пайтик в восторге',
  encourage: 'Пайтик поддерживает',
};

const STAGE_W = 360;
const STAGE_H = 380;

// Base artwork dimensions (public/assets/mascot/paitik-crt-base.png)
const IMG_SRC = '/assets/mascot/paitik-crt-base.png';
const IMG_W = 640;
const IMG_H = 616;

// Monitor draw rect inside the 360x380 stage (leaves generous space below for 3 glowing levitation rings)
const DRAW_W = 296;
const DRAW_H = Math.round((DRAW_W * IMG_H) / IMG_W); // 285px
const DRAW_X = Math.round((STAGE_W - DRAW_W) / 2); // 32px
const DRAW_Y = 12;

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
    floatAmp: 6.5,
    floatSpeed: 1.85,
    tiltAmp: 0.018,
    ringPulseSpeed: 2.0,
    ringGlow: 0.72,
    waveRingStrength: 0,
  },
  talk: {
    floatAmp: 7.5,
    floatSpeed: 2.4,
    tiltAmp: 0.028,
    ringPulseSpeed: 3.1,
    ringGlow: 0.88,
    waveRingStrength: 0.55,
  },
  celebrate: {
    floatAmp: 10.5,
    floatSpeed: 3.0,
    tiltAmp: 0.036,
    ringPulseSpeed: 3.8,
    ringGlow: 1.0,
    waveRingStrength: 1.0,
  },
  thinking: {
    floatAmp: 4.5,
    floatSpeed: 1.25,
    tiltAmp: 0.022,
    ringPulseSpeed: 1.4,
    ringGlow: 0.64,
    waveRingStrength: 0,
  },
  react: {
    floatAmp: 9.5,
    floatSpeed: 3.1,
    tiltAmp: 0.034,
    ringPulseSpeed: 3.6,
    ringGlow: 0.98,
    waveRingStrength: 0.9,
  },
  encourage: {
    floatAmp: 5.5,
    floatSpeed: 1.55,
    tiltAmp: 0.02,
    ringPulseSpeed: 1.75,
    ringGlow: 0.78,
    waveRingStrength: 0.15,
  },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

// Module-level shared image cache so switching views never flickers or reloads the PNG
let cachedImg: HTMLImageElement | null = null;
let cachedImgLoaded = false;

function getBaseImage(onLoad: () => void): HTMLImageElement {
  if (!cachedImg) {
    const img = new Image();
    img.src = IMG_SRC;
    img.onload = () => {
      cachedImgLoaded = true;
      onLoad();
    };
    cachedImg = img;
  } else if (!cachedImgLoaded) {
    cachedImg.addEventListener('load', onLoad, { once: true });
  }
  return cachedImg;
}

interface SnakeCanvasProps {
  mood: MascotMood;
  roam?: boolean;
  impulseNonce?: number;
  className?: string;
}

/**
 * Retro CRT monitor + sleeping sea-glass python mascot driven by the user's artwork
 * and video-matched 60 FPS glowing CRT phosphor animations & holographic levitation rings.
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
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = STAGE_W * dpr;
    canvas.height = STAGE_H * dpr;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let isVisible = true;
    let isPageVisible = !document.hidden;
    let lastNow = performance.now() / 1000;

    const cur: HoverParams = { ...MOOD_HOVER[moodRef.current] };
    let floatPhase = 0;
    let ringPhase = 0;

    let nextBlinkAt = lastNow + 2.4 + Math.random() * 2.2;
    let blinkStart = -10;

    let lookX = 0;
    let lookY = 0;

    // Helper: draw glowing double-pass CRT phosphor stroke (matches video's soft cyan bloom!)
    const phosphorStroke = (
      drawPath: () => void,
      coreWidth: number,
      alpha = 1,
      glowScale = 1
    ) => {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Outer wide cyan phosphor halo
      ctx.globalAlpha = 0.24 * alpha;
      ctx.strokeStyle = '#6CE6F0';
      ctx.lineWidth = coreWidth * 3.1 * glowScale;
      drawPath();
      ctx.stroke();

      // Mid cyan bloom
      ctx.globalAlpha = 0.52 * alpha;
      ctx.strokeStyle = '#9EF2F7';
      ctx.lineWidth = coreWidth * 1.75 * glowScale;
      drawPath();
      ctx.stroke();

      // Crisp bright phosphor core
      ctx.globalAlpha = 0.98 * alpha;
      ctx.strokeStyle = '#E4FFFF';
      ctx.lineWidth = coreWidth;
      drawPath();
      ctx.stroke();
      ctx.restore();
    };

    // Draw the 3 holographic cyan levitation rings beneath the CRT monitor (with video-style waveform pulse!)
    const drawLevitationRings = (t: number, hoverY: number, joySwell: number) => {
      const cx = STAGE_W * 0.49;
      const baseTopY = 307 + hoverY * 0.22;
      const glow = cur.ringGlow + joySwell * 0.2;
      const waveAmt = clamp(cur.waveRingStrength + joySwell * 0.85, 0, 1);

      ctx.save();

      // Soft vertical holographic beam cone connecting rings up to the monitor base
      const beamGrad = ctx.createLinearGradient(cx, baseTopY - 16, cx, baseTopY + 62);
      beamGrad.addColorStop(0, `rgba(148, 232, 240, ${0.14 * glow})`);
      beamGrad.addColorStop(0.55, `rgba(116, 212, 224, ${0.09 * glow})`);
      beamGrad.addColorStop(1, 'rgba(116, 212, 224, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(cx - 72, baseTopY - 14);
      ctx.lineTo(cx + 72, baseTopY - 14);
      ctx.lineTo(cx + 28, baseTopY + 62);
      ctx.lineTo(cx - 28, baseTopY + 62);
      ctx.closePath();
      ctx.fill();

      const rings = [
        { dy: 10, rx: 68, ry: 12.5, phaseOff: 0, alpha: 0.95, lw: 3.1 },
        { dy: 38, rx: 46, ry: 8.8, phaseOff: 1.15, alpha: 0.82, lw: 2.5 },
        { dy: 60, rx: 24, ry: 5.2, phaseOff: 2.3, alpha: 0.68, lw: 2.0 },
      ];

      rings.forEach((rg, idx) => {
        const pulse = reducedMotion ? 0 : Math.sin(ringPhase - rg.phaseOff);
        const rx = rg.rx * (1 + pulse * 0.045 + joySwell * 0.05);
        const ry = rg.ry * (1 + pulse * 0.05);
        const y = baseTopY + rg.dy + pulse * 2.2;
        const a = clamp(rg.alpha * (0.8 + pulse * 0.14) * glow, 0.25, 1);

        // Soft ambient halo
        ctx.save();
        ctx.globalAlpha = a * 0.24;
        ctx.strokeStyle = '#6CE6F0';
        ctx.lineWidth = rg.lw * 3.8;
        ctx.beginPath();
        ctx.ellipse(cx, y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Translucent ring body
        ctx.globalAlpha = a * 0.58;
        ctx.strokeStyle = '#9FEFF5';
        ctx.lineWidth = rg.lw * 1.65;
        ctx.beginPath();
        ctx.ellipse(cx, y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Bright crisp ring edge
        ctx.globalAlpha = a * 0.92;
        ctx.strokeStyle = '#DFFDFD';
        ctx.lineWidth = rg.lw * 0.72;
        ctx.beginPath();
        ctx.ellipse(cx, y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Video signature (00:07): animated cyan audio waveform pulsing inside the top ring!
        if (idx === 0 && waveAmt > 0.05 && !reducedMotion) {
          ctx.save();
          const pts = 32;
          const span = rx * 1.56;
          phosphorStroke(
            () => {
              ctx.beginPath();
              for (let i = 0; i <= pts; i++) {
                const u = i / pts;
                const env = Math.sin(u * Math.PI);
                const x = cx - span * 0.5 + u * span;
                const w =
                  (Math.sin(u * Math.PI * 7 - t * 14) * 0.65 +
                    Math.sin(u * Math.PI * 13 + t * 9) * 0.35) *
                  9.5 *
                  waveAmt *
                  env;
                const py = y + w;
                if (i === 0) ctx.moveTo(x, py);
                else ctx.lineTo(x, py);
              }
            },
            1.65,
            waveAmt * 0.9,
            0.8
          );
          ctx.restore();
        }
      });

      ctx.restore();
    };

    // Draw the classic retro pie-cut eye from the photo & video (00:00..00:05)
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

      if (blinkScaleY < 0.22) {
        // Closed blink crescent
        phosphorStroke(
          () => {
            ctx.beginPath();
            ctx.moveTo(-rx * 0.95, 2);
            ctx.quadraticCurveTo(0, -4, rx * 0.95, 2);
          },
          3.4,
          0.95
        );
        ctx.restore();
        return;
      }

      ctx.scale(1, blinkScaleY);

      // Outer tall arched dome outline matching the photo's CRT eyes
      const traceDome = () => {
        ctx.beginPath();
        ctx.moveTo(-rx, ry * 0.85);
        ctx.bezierCurveTo(-rx * 1.05, -ry * 1.08, rx * 1.05, -ry * 1.08, rx, ry * 0.85);
        ctx.quadraticCurveTo(0, ry * 0.62, -rx, ry * 0.85);
        ctx.closePath();
      };

      // Filled glowing inner phosphor pie-cut iris (with classic retro wedge cutout on right side!)
      ctx.save();
      traceDome();
      ctx.clip();

      ctx.fillStyle = '#C9FAFC';
      ctx.shadowColor = 'rgba(116, 232, 242, 0.72)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      // Shifted slightly with gaze inside the dome
      const ix = clamp(gazeX * 0.45, -4, 4);
      const iy = clamp(gazeY * 0.4, -3, 3);
      ctx.moveTo(ix + 1, iy + 2);
      // Classic retro pie-cut notch facing right (matching the user's exact image!)
      ctx.arc(ix + 1, iy + 2, rx * 0.96, 0.28, Math.PI * 2 - 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Glowing crisp dome border + lower eyelid flourish (exact match to photo!)
      phosphorStroke(traceDome, 2.9, 0.96, 0.9);

      // Lower eyelid gentle curved shelf
      phosphorStroke(
        () => {
          ctx.beginPath();
          ctx.moveTo(-rx * 1.12, ry * 0.95);
          ctx.quadraticCurveTo(0, ry * 0.64, rx * 1.12, ry * 0.95);
        },
        2.5,
        0.92,
        0.8
      );

      ctx.restore();
    };

    // Draw joyful curved happy eyes (^ ^) from video 00:06..00:09
    const drawHappyArchEye = (cx: number, cy: number, w: number, h: number) => {
      phosphorStroke(
        () => {
          ctx.beginPath();
          ctx.moveTo(cx - w, cy + h * 0.35);
          ctx.quadraticCurveTo(cx, cy - h, cx + w, cy + h * 0.35);
        },
        4.6,
        1,
        1.05
      );
    };

    // Draw glowing diagonal cheek blush /// (video 00:06..00:07)
    const drawBlush = (cx: number, cy: number) => {
      phosphorStroke(
        () => {
          ctx.beginPath();
          for (let k = -1; k <= 1; k++) {
            const ox = cx + k * 7;
            ctx.moveTo(ox + 2.5, cy - 5.5);
            ctx.lineTo(ox - 2.5, cy + 5.5);
          }
        },
        2.0,
        0.85,
        0.75
      );
    };

    // Render all 60 FPS phosphor graphics seamlessly inside the CRT glass (in 640x616 artwork coordinates!)
    const drawCrtScreenFace = (
      t: number,
      m: MascotMood,
      blinkScaleY: number,
      joySwell: number
    ) => {
      ctx.save();
      // Map directly into the 640x616 artwork coordinate space so alignment is 100% locked at every scale
      const sx = DRAW_W / IMG_W;
      const sy = DRAW_H / IMG_H;
      ctx.translate(DRAW_X, DRAW_Y);
      ctx.scale(sx, sy);

      // Clip cleanly inside the dark CRT glass window (leaving the bezel & draped snake tail untouched!)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(118, 224);
      ctx.quadraticCurveTo(274, 212, 434, 226);
      ctx.quadraticCurveTo(454, 354, 434, 480);
      ctx.quadraticCurveTo(274, 496, 118, 480);
      ctx.quadraticCurveTo(96, 354, 118, 224);
      ctx.closePath();
      ctx.clip();

      // Subtle animated CRT phosphor scanline sweep moving smoothly down the screen
      if (!reducedMotion) {
        const sweepY = 210 + ((t * 48) % 300);
        const sweepGrad = ctx.createLinearGradient(0, sweepY - 26, 0, sweepY + 26);
        sweepGrad.addColorStop(0, 'rgba(154, 240, 246, 0)');
        sweepGrad.addColorStop(0.5, 'rgba(154, 240, 246, 0.055)');
        sweepGrad.addColorStop(1, 'rgba(154, 240, 246, 0)');
        ctx.fillStyle = sweepGrad;
        ctx.fillRect(92, sweepY - 26, 368, 52);
      }

      // Subtle ambient radial phosphor screen glow behind face
      const faceGlow = ctx.createRadialGradient(274, 356, 12, 274, 356, 155);
      faceGlow.addColorStop(
        0,
        m === 'celebrate' || m === 'react'
          ? 'rgba(128, 238, 246, 0.16)'
          : 'rgba(128, 238, 246, 0.09)'
      );
      faceGlow.addColorStop(1, 'rgba(128, 238, 246, 0)');
      ctx.fillStyle = faceGlow;
      ctx.fillRect(92, 210, 368, 290);

      // Coordinates locked cleanly inside CRT glass:
      const leftEyeX = 200;
      const rightEyeX = 348;
      const eyeY = 330;
      const mouthX = 274;
      const mouthY = 412;

      const gazeX = lookX * 9 + (m === 'thinking' ? Math.sin(t * 1.1) * 11 : 0);
      const gazeY = lookY * 6 + (m === 'thinking' ? -9 : 0);

      if (m === 'celebrate' || m === 'react') {
        // === VIDEO 00:06..00:07: Happy ^ ^ eyes + /// blush + big open D-smile + radial sparkles! ===
        const bounce = reducedMotion ? 0 : Math.sin(t * 7.5) * 3.5;

        drawHappyArchEye(leftEyeX, eyeY - 4 + bounce * 0.5, 36, 32);
        drawHappyArchEye(rightEyeX, eyeY - 4 + bounce * 0.5, 36, 32);

        // Glowing /// cheek blush
        drawBlush(leftEyeX - 38, eyeY + 34 + bounce * 0.4);
        drawBlush(rightEyeX + 38, eyeY + 34 + bounce * 0.4);

        // Big joyful glowing filled D-mouth (exact match to 00:06..00:07!)
        const openScale = m === 'celebrate' ? 1.0 : 0.88 + joySwell * 0.15;
        const mw = 54 * openScale;
        const mh = 42 * openScale;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(mouthX - mw, mouthY - 12 + bounce * 0.3);
        ctx.quadraticCurveTo(mouthX, mouthY - 2 + bounce * 0.3, mouthX + mw, mouthY - 12 + bounce * 0.3);
        ctx.bezierCurveTo(
          mouthX + mw * 0.88,
          mouthY + mh + bounce * 0.3,
          mouthX - mw * 0.88,
          mouthY + mh + bounce * 0.3,
          mouthX - mw,
          mouthY - 12 + bounce * 0.3
        );
        ctx.closePath();

        // Phosphor bloom fill
        ctx.shadowColor = 'rgba(116, 238, 246, 0.85)';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#D4FCFD';
        ctx.fill();
        ctx.restore();

        // Radial bursting cyan sparks around the face (video 00:07!)
        if (!reducedMotion) {
          const sparkAngles = [
            -2.65, -2.15, -1.55, -0.95, -0.45, 0.25, 0.72, 2.42, 2.85,
          ];
          sparkAngles.forEach((ang, idx) => {
            const cyc = (t * 1.15 + idx * 0.27) % 1.0;
            const life = Math.sin(cyc * Math.PI);
            const rInner = 112 + cyc * 32;
            const rOuter = rInner + 11 * life;
            const x1 = mouthX + Math.cos(ang) * rInner;
            const y1 = 362 + Math.sin(ang) * rInner * 0.74;
            const x2 = mouthX + Math.cos(ang) * rOuter;
            const y2 = 362 + Math.sin(ang) * rOuter * 0.74;
            phosphorStroke(
              () => {
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
              },
              2.6,
              life * 0.92,
              0.7
            );
          });
        }
      } else if (m === 'encourage') {
        // === VIDEO 00:08..00:09: Gentle warm ^ ^ eyes + smooth comforting crescent smile ===
        drawHappyArchEye(leftEyeX, eyeY - 2, 34, 24);
        drawHappyArchEye(rightEyeX, eyeY - 2, 34, 24);

        phosphorStroke(
          () => {
            ctx.beginPath();
            ctx.moveTo(mouthX - 66, mouthY - 8);
            ctx.quadraticCurveTo(mouthX, mouthY + 34, mouthX + 66, mouthY - 8);
          },
          4.4,
          0.98,
          1.0
        );
      } else if (m === 'talk') {
        // === VIDEO 00:03..00:04: Expressive pie-cut eyes + LIVE NEON OSCILLOSCOPE SOUNDWAVE MOUTH! ===
        drawPieEye(leftEyeX, eyeY, 34, 42, blinkScaleY, gazeX * 0.7, gazeY * 0.7);
        drawPieEye(rightEyeX, eyeY, 34, 42, blinkScaleY, gazeX * 0.7, gazeY * 0.7);

        // Live animated audio oscilloscope waveform mouth across x = mouthX-98..mouthX+98
        const pts = 40;
        const span = 192;
        const amp = reducedMotion
          ? 14
          : 15 + 11 * Math.abs(Math.sin(t * 7.2)) + 5 * Math.sin(t * 16.5);

        // Secondary subtle ghost wave (like the glowing double-trace in video 00:04!)
        phosphorStroke(
          () => {
            ctx.beginPath();
            for (let i = 0; i <= pts; i++) {
              const u = i / pts;
              const env = Math.pow(Math.sin(u * Math.PI), 0.75);
              const x = mouthX - span * 0.5 + u * span;
              const y =
                mouthY +
                (Math.sin(u * Math.PI * 6 + t * 18) * 0.55 +
                  Math.sin(u * Math.PI * 11 - t * 13) * 0.45) *
                  amp *
                  0.65 *
                  env;
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
          },
          2.0,
          0.55,
          0.8
        );

        // Primary crisp glowing oscilloscope vocal wave (matches video 00:03..00:04!)
        phosphorStroke(
          () => {
            ctx.beginPath();
            for (let i = 0; i <= pts; i++) {
              const u = i / pts;
              const env = Math.pow(Math.sin(u * Math.PI), 0.65);
              const x = mouthX - span * 0.5 + u * span;
              const y =
                mouthY +
                (Math.sin(u * Math.PI * 5 - t * 21) * 0.6 +
                  Math.sin(u * Math.PI * 9 + t * 15) * 0.4) *
                  amp *
                  env;
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
          },
          3.6,
          1.0,
          1.0
        );
      } else if (m === 'thinking') {
        // === Curious glancing eyes + thoughtful calm wave mouth + glowing thinking dots ===
        drawPieEye(leftEyeX, eyeY - 4, 32, 39, blinkScaleY, gazeX, gazeY);
        drawPieEye(rightEyeX, eyeY - 4, 32, 39, blinkScaleY, gazeX, gazeY);

        // Subtle thoughtful wavy line
        phosphorStroke(
          () => {
            ctx.beginPath();
            ctx.moveTo(mouthX - 42, mouthY + 2);
            ctx.bezierCurveTo(
              mouthX - 18,
              mouthY - 8,
              mouthX + 18,
              mouthY + 12,
              mouthX + 42,
              mouthY - 2
            );
          },
          3.8,
          0.94,
          0.9
        );

        // Three gently pulsing phosphor dots at top-right of screen
        for (let k = 0; k < 3; k++) {
          const pulse = reducedMotion ? 0.7 : 0.35 + 0.65 * Math.max(0, Math.sin(t * 3.6 - k * 0.85));
          ctx.save();
          ctx.globalAlpha = pulse;
          ctx.fillStyle = '#DDFDFD';
          ctx.shadowColor = '#6CE6F0';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(388 + k * 14, 254, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else {
        // === IDLE (00:00..00:02 & exact photo!): Classic pie-cut eyes + cute wavy :3 (w) mouth! ===
        drawPieEye(leftEyeX, eyeY, 34, 42, blinkScaleY, gazeX, gazeY);
        drawPieEye(rightEyeX, eyeY, 34, 42, blinkScaleY, gazeX, gazeY);

        const breath = reducedMotion ? 0 : Math.sin(t * 2.1) * 2.5;
        // Exact iconic cute wavy smile from the user's photo!
        phosphorStroke(
          () => {
            ctx.beginPath();
            ctx.moveTo(mouthX - 80, mouthY - 8 + breath * 0.4);
            ctx.bezierCurveTo(
              mouthX - 58,
              mouthY + 20 + breath,
              mouthX - 24,
              mouthY + 16 + breath,
              mouthX,
              mouthY - 1 + breath * 0.3
            );
            ctx.bezierCurveTo(
              mouthX + 24,
              mouthY + 16 + breath,
              mouthX + 58,
              mouthY + 20 + breath,
              mouthX + 80,
              mouthY - 8 + breath * 0.4
            );
          },
          4.2,
          0.98,
          0.95
        );

        // Tiny cheek corner dimples matching the photo's cute smile ticks
        phosphorStroke(
          () => {
            ctx.beginPath();
            ctx.moveTo(mouthX - 86, mouthY - 13 + breath * 0.4);
            ctx.lineTo(mouthX - 75, mouthY - 5 + breath * 0.4);
            ctx.moveTo(mouthX + 86, mouthY - 13 + breath * 0.4);
            ctx.lineTo(mouthX + 75, mouthY - 5 + breath * 0.4);
          },
          3.0,
          0.85,
          0.7
        );
      }

      ctx.restore(); // end CRT glass clip

      // Subtle glowing cyan power-button ring & status LEDs on the CRT bezel!
      const pwrPulse = reducedMotion
        ? 0.55
        : m === 'celebrate' || m === 'react'
        ? 0.78 + 0.22 * Math.sin(t * 7)
        : 0.42 + 0.22 * Math.sin(t * 2.2);
      ctx.save();
      ctx.globalAlpha = pwrPulse * 0.75;
      ctx.strokeStyle = '#9EF2F7';
      ctx.shadowColor = '#6CE6F0';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(454, 543, 18, 0, Math.PI * 2);
      ctx.stroke();

      // Sequential soft cyan activity blink on the 3 bottom-left indicator dots while talking/thinking
      if ((m === 'talk' || m === 'thinking') && !reducedMotion) {
        const activeDot = Math.floor(t * (m === 'talk' ? 5.5 : 2.2)) % 3;
        const dotXs = [90, 111, 132];
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#C9FAFC';
        ctx.beginPath();
        ctx.arc(dotXs[activeDot], 539, 4.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Tiny cozy floating sea-glass 'z' above the sleeping snake on top during calm idle
      if (m === 'idle' && !reducedMotion) {
        for (let k = 0; k < 2; k++) {
          const cyc = (t * 0.34 + k * 0.5) % 1.0;
          const life = Math.sin(cyc * Math.PI);
          const zx = 104 - cyc * 24 + Math.sin(t * 1.5 + k) * 5;
          const zy = 96 - cyc * 46;
          ctx.save();
          ctx.globalAlpha = life * 0.65;
          ctx.fillStyle = '#DCEEEF';
          ctx.font = `700 ${Math.round(14 + cyc * 8)}px "Rubik", sans-serif`;
          ctx.fillText('z', zx, zy);
          ctx.restore();
        }
      }

      ctx.restore();
    };

    const renderFrame = (nowMs: number) => {
      const t = nowMs / 1000;
      const dt = Math.min(0.05, Math.max(0.001, t - lastNow));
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

      // Gentle bell-curved reaction hop (zero jerky shaking)
      const impAge = t - impulseTimeRef.current;
      const joySwell =
        impAge >= 0 && impAge < 1.35
          ? Math.sin(Math.min(Math.PI, impAge * 2.8)) * Math.exp(-impAge * 1.15)
          : 0;

      // Smooth blinking
      if (t >= nextBlinkAt) {
        blinkStart = t;
        nextBlinkAt = t + 2.8 + Math.random() * 2.4;
      }
      const bAge = t - blinkStart;
      let blinkScaleY = 1;
      if (bAge >= 0 && bAge < 0.16) {
        blinkScaleY = 1 - Math.sin((bAge / 0.16) * Math.PI) * 0.94;
      }

      // Smooth cursor gaze damping
      const p = pointerRef.current;
      lookX = lerp(lookX, p.active ? p.x : 0, 1 - Math.exp(-dt * 4.5));
      lookY = lerp(lookY, p.active ? p.y : 0, 1 - Math.exp(-dt * 4.5));

      if (!reducedMotion) {
        floatPhase += dt * cur.floatSpeed;
        ringPhase += dt * cur.ringPulseSpeed;
      }

      const hoverY = reducedMotion
        ? 0
        : Math.sin(floatPhase) * cur.floatAmp - joySwell * 12;
      const hoverX = roamRef.current && !reducedMotion ? Math.sin(floatPhase * 0.5) * 4.5 : 0;
      const tilt = reducedMotion
        ? 0
        : Math.sin(floatPhase * 0.65) * cur.tiltAmp + lookX * 0.025;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, STAGE_W, STAGE_H);

      // 1) Animated holographic levitation rings beneath monitor
      drawLevitationRings(t, hoverY, reducedMotion ? 0 : joySwell);

      // 2) Hovering CRT monitor + sleeping python artwork + live 60 FPS phosphor face
      ctx.save();
      const pivotX = STAGE_W * 0.5 + hoverX;
      const pivotY = DRAW_Y + DRAW_H * 0.55 + hoverY;
      ctx.translate(pivotX, pivotY);
      ctx.rotate(tilt);
      // Gentle elastic squash & stretch on joy impulse
      const stretch = reducedMotion ? 0 : joySwell * 0.035;
      ctx.scale(1 - stretch * 0.6, 1 + stretch);
      ctx.translate(-STAGE_W * 0.5, -(DRAW_Y + DRAW_H * 0.55));

      if (cachedImg && cachedImgLoaded) {
        ctx.drawImage(cachedImg, DRAW_X, DRAW_Y, DRAW_W, DRAW_H);
      }
      drawCrtScreenFace(t, activeMood, blinkScaleY, reducedMotion ? 0 : joySwell);

      ctx.restore();

      if (!reducedMotion && isVisible && isPageVisible) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const startLoop = () => {
      window.cancelAnimationFrame(rafId);
      lastNow = performance.now() / 1000;
      rafId = window.requestAnimationFrame(renderFrame);
    };

    // Preload base artwork and trigger immediate draw once ready
    getBaseImage(() => {
      if (isVisible && isPageVisible) startLoop();
    });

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
