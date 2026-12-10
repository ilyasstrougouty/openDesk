"use client";

import {
  Component,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";

export interface DeskIntroSceneProps {
  onEnter: () => void;
}

export interface IntroKeyEventLike {
  key: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  isButtonFocused?: boolean;
}

const IGNORED_INTRO_KEYS = new Set([
  "Shift",
  "Control",
  "Alt",
  "Meta",
  "Tab",
  "CapsLock",
  "NumLock",
  "ScrollLock",
]);

/**
 * Pure filter determining whether a keyboard event on Screen 0 should be ignored
 * rather than triggering the 3D camera dolly.
 */
export function shouldIgnoreIntroKey(event: IntroKeyEventLike): boolean {
  if (event.metaKey || event.ctrlKey || event.altKey) return true;
  if (IGNORED_INTRO_KEYS.has(event.key)) return true;
  if (/^F\d{1,2}$/.test(event.key)) return true;
  if (
    event.isButtonFocused &&
    (event.key === "Enter" || event.key === " ")
  ) {
    return true;
  }
  return false;
}

export interface KeyboardKeyPlacement {
  x: number;
  width: number;
  left: number;
  right: number;
}

/**
 * Pure layout helper computing cumulative centered key placements for a keyboard row
 * so variable-width keys (modifiers, spacebar, Enter) never clip into neighbors.
 */
export function computeKeyboardRowLayout(
  widths: readonly number[],
  gap = 0.014,
): KeyboardKeyPlacement[] {
  if (widths.length === 0) return [];
  const totalWidth =
    widths.reduce((sum, w) => sum + w, 0) + gap * (widths.length - 1);
  let cursor = -totalWidth / 2;

  return widths.map((width) => {
    const left = cursor;
    const x = left + width / 2;
    const right = left + width;
    cursor = right + gap;
    return { x, width, left, right };
  });
}

type KeyTone = "alpha" | "modifier" | "accent";

interface KeyboardRowSpec {
  z: number;
  keys: ReadonlyArray<{ width: number; tone: KeyTone }>;
}

const KEY_TONE_COLORS: Record<KeyTone, string> = {
  alpha: "#e4dfd4",
  modifier: "#383c44",
  accent: "#e09246",
};

const KEYBOARD_GAP = 0.014;

// 65% mechanical keyboard with warm amber Esc + bottom-right arrow accents (matching studio reference)
const KEYBOARD_ROWS: ReadonlyArray<KeyboardRowSpec> = [
  {
    z: -0.17,
    keys: [
      { width: 0.088, tone: "accent" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.155, tone: "modifier" },
    ],
  },
  {
    z: -0.06,
    keys: [
      { width: 0.125, tone: "modifier" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.118, tone: "modifier" },
    ],
  },
  {
    z: 0.05,
    keys: [
      { width: 0.155, tone: "modifier" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "accent" },
      { width: 0.088, tone: "modifier" },
    ],
  },
  {
    z: 0.16,
    keys: [
      { width: 0.105, tone: "modifier" },
      { width: 0.092, tone: "modifier" },
      { width: 0.105, tone: "modifier" },
      { width: 0.563, tone: "alpha" },
      { width: 0.095, tone: "accent" },
      { width: 0.095, tone: "accent" },
      { width: 0.095, tone: "accent" },
    ],
  },
];

// World-space center of the hero ultrawide monitor screen
const MONITOR_SCREEN_Y = 0.96;
const MONITOR_SCREEN_Z = -0.3;

interface CameraRigProps {
  isEntering: boolean;
  reducedMotion: boolean;
  onDollyComplete: () => void;
}

function CameraRig({
  isEntering,
  reducedMotion,
  onDollyComplete,
}: CameraRigProps) {
  const { camera } = useThree();
  const pointerRef = useRef({ x: 0, y: 0 });
  const enterProgressRef = useRef(0);
  const completedRef = useRef(false);
  const lookTargetRef = useRef(
    new THREE.Vector3(0, MONITOR_SCREEN_Y - 0.06, MONITOR_SCREEN_Z),
  );

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const nx = (event.clientX / window.innerWidth) * 2 - 1;
      const ny = (event.clientY / window.innerHeight) * 2 - 1;
      pointerRef.current.x = Math.max(-1, Math.min(1, nx));
      pointerRef.current.y = Math.max(-1, Math.min(1, ny));
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", handlePointerMove);
  }, []);

  useFrame((_, delta) => {
    const clampedDelta = Math.min(delta, 0.05);

    if (isEntering) {
      if (reducedMotion) {
        if (!completedRef.current) {
          completedRef.current = true;
          onDollyComplete();
        }
        return;
      }

      enterProgressRef.current = Math.min(
        1,
        enterProgressRef.current + clampedDelta / 0.65,
      );
      const t = enterProgressRef.current;
      const eased = 1 - Math.pow(1 - t, 3);

      const targetX = 0;
      const targetY = MONITOR_SCREEN_Y;
      const targetZ = MONITOR_SCREEN_Z + 0.42;

      camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetX, eased);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetY, eased);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, eased);

      lookTargetRef.current.lerp(
        new THREE.Vector3(0, MONITOR_SCREEN_Y, MONITOR_SCREEN_Z - 0.3),
        0.22,
      );
      camera.lookAt(lookTargetRef.current);

      if (t >= 1 && !completedRef.current) {
        completedRef.current = true;
        onDollyComplete();
      }
      return;
    }

    const desiredX = reducedMotion ? 0 : pointerRef.current.x * 0.22;
    const desiredY =
      1.22 + (reducedMotion ? 0 : -pointerRef.current.y * 0.1);
    const desiredZ = 3.55;

    const damp = 1 - Math.exp(-5.5 * clampedDelta);
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredX, damp);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredY, damp);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredZ, damp);

    lookTargetRef.current.lerp(
      new THREE.Vector3(
        desiredX * 0.14,
        MONITOR_SCREEN_Y - 0.08,
        MONITOR_SCREEN_Z,
      ),
      damp,
    );
    camera.lookAt(lookTargetRef.current);
  });

  return null;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawSolidGlassCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill = "#181a1f",
) {
  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.085)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Top 1px Solid Glass specular rim
  ctx.beginPath();
  ctx.moveTo(x + r, y + 1);
  ctx.lineTo(x + w - r, y + 1);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawHexMark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
) {
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    const px = cx + Math.cos(angle) * radius;
    const py = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.lineWidth = radius * 0.34;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function createOakDeskTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 1024, 512);
    grad.addColorStop(0, "#8f623d");
    grad.addColorStop(0.55, "#ae7c51");
    grad.addColorStop(1, "#c49162");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle horizontal wood planks & grain lines
    for (let y = 0; y < 512; y += 3) {
      const wave = Math.sin(y * 0.09) * 0.5 + 0.5;
      ctx.fillStyle = `rgba(68, 40, 18, ${0.035 + wave * 0.045})`;
      ctx.fillRect(0, y, 1024, 1.5);
    }

    // Plank seams
    for (const seamY of [128, 256, 384]) {
      ctx.fillStyle = "rgba(56, 32, 14, 0.16)";
      ctx.fillRect(0, seamY, 1024, 2);
    }

    // Warm sunlit diagonal window shafts on right side of desk
    const sunGrad = ctx.createLinearGradient(540, 0, 1024, 512);
    sunGrad.addColorStop(0, "rgba(255, 232, 188, 0)");
    sunGrad.addColorStop(0.4, "rgba(255, 236, 196, 0.16)");
    sunGrad.addColorStop(1, "rgba(255, 240, 205, 0.28)");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(520, 0, 504, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createLeatherMatTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#2b2a2d";
    ctx.fillRect(0, 0, 512, 256);

    // Deterministic fine pebble grain
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < 4200; i += 1) {
      const x = rand() * 512;
      const y = rand() * 256;
      const bright = rand() > 0.5;
      ctx.fillStyle = bright
        ? "rgba(255, 255, 255, 0.032)"
        : "rgba(0, 0, 0, 0.08)";
      ctx.fillRect(x, y, 2, 2);
    }

    // Subtle stitched border inset
    ctx.strokeStyle = "rgba(255, 255, 255, 0.07)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(8, 8, 496, 240);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createWallArtTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Warm cream museum mat
    ctx.fillStyle = "#ece7dd";
    ctx.fillRect(0, 0, 384, 512);

    // Inner art print bounds
    const ix = 44;
    const iy = 54;
    const iw = 296;
    const ih = 404;

    const sky = ctx.createLinearGradient(ix, iy, ix, iy + ih);
    sky.addColorStop(0, "#d8cfbe");
    sky.addColorStop(0.55, "#b5b0a6");
    sky.addColorStop(1, "#6f7780");
    ctx.fillStyle = sky;
    ctx.fillRect(ix, iy, iw, ih);

    // Soft alpine mountain silhouettes
    ctx.beginPath();
    ctx.moveTo(ix, iy + ih);
    ctx.lineTo(ix + 58, iy + 225);
    ctx.lineTo(ix + 132, iy + 275);
    ctx.lineTo(ix + 218, iy + 185);
    ctx.lineTo(ix + iw, iy + 260);
    ctx.lineTo(ix + iw, iy + ih);
    ctx.closePath();
    ctx.fillStyle = "#525b66";
    ctx.fill();

    // Foreground ridge
    ctx.beginPath();
    ctx.moveTo(ix, iy + ih);
    ctx.lineTo(ix + 96, iy + 295);
    ctx.lineTo(ix + 184, iy + 330);
    ctx.lineTo(ix + 260, iy + 278);
    ctx.lineTo(ix + iw, iy + 320);
    ctx.lineTo(ix + iw, iy + ih);
    ctx.closePath();
    ctx.fillStyle = "#363e47";
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMugLogoTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#ede9e1";
    ctx.fillRect(0, 0, 512, 256);
    // Green-teal OpenDesk hexagonal badge on front face of cylinder
    drawHexMark(ctx, 256, 128, 36, "#28c89c");
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMonitorScreenTexture(): THREE.CanvasTexture {
  const width = 1440;
  const height = 750;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Solid Glass flat studio canvas
    ctx.fillStyle = "#101216";
    ctx.fillRect(0, 0, width, height);

    const fontSans =
      '"Geist Variable", "Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const fontMono =
      '"Geist Mono Variable", "Geist Mono", ui-monospace, SFMono-Regular, monospace';

    // Top bar
    drawHexMark(ctx, 56, 50, 12, "#2dd4bf");
    ctx.fillStyle = "#f4f5f6";
    ctx.font = `600 22px ${fontSans}`;
    ctx.fillText("OpenDesk", 82, 57);

    // Top-right segmented dock
    drawSolidGlassCard(ctx, 1020, 26, 376, 48, 12, "#15181e");
    drawRoundedRect(ctx, 1026, 32, 118, 36, 8);
    ctx.fillStyle = "#ecece6";
    ctx.fill();
    ctx.fillStyle = "#111315";
    ctx.font = `600 15px ${fontSans}`;
    ctx.fillText("Desks", 1064, 55);
    ctx.fillStyle = "#9ca3af";
    ctx.font = `500 15px ${fontSans}`;
    ctx.fillText("Missions", 1172, 55);
    ctx.fillText("Desk View", 1284, 55);

    // Left panel: Contribution Activity + Heatmap
    drawSolidGlassCard(ctx, 44, 98, 886, 326, 18, "#17191e");

    ctx.fillStyle = "#f4f5f6";
    ctx.font = `600 20px ${fontSans}`;
    ctx.fillText("Contribution Activity", 76, 140);

    ctx.fillStyle = "#9ca3af";
    ctx.font = `500 14px ${fontMono}`;
    ctx.fillText("24 Verified PRs  •  14d Streak", 76, 166);

    // Role filter pills
    const pills = [
      { label: "All", active: true, x: 540, w: 54 },
      { label: "AI Engineer", active: false, x: 604, w: 112 },
      { label: "Data Scientist", active: false, x: 726, w: 126 },
    ];
    for (const pill of pills) {
      drawRoundedRect(ctx, pill.x, 120, pill.w, 30, 8);
      ctx.fillStyle = pill.active ? "#ecece6" : "#22262f";
      ctx.fill();
      ctx.fillStyle = pill.active ? "#111315" : "#a1a8b5";
      ctx.font = `500 13px ${fontSans}`;
      ctx.fillText(pill.label, pill.x + 14, 140);
    }

    // 7 x 26 heatmap grid
    const heatLevels = [
      "#20242c",
      "rgba(45, 212, 191, 0.28)",
      "rgba(45, 212, 191, 0.54)",
      "rgba(45, 212, 191, 0.78)",
      "#2dd4bf",
    ];
    for (let col = 0; col < 26; col += 1) {
      for (let row = 0; row < 7; row += 1) {
        const idx = col * 7 + row;
        const hash = (idx * 31 + col * 11 + row * 17) % 19;
        const level =
          hash > 15 ? 4 : hash > 12 ? 3 : hash > 8 ? 2 : hash > 5 ? 1 : 0;
        drawRoundedRect(
          ctx,
          76 + col * 31,
          190 + row * 24,
          22,
          18,
          4,
        );
        ctx.fillStyle = heatLevels[level];
        ctx.fill();
      }
    }

    // Heatmap inspection bar
    drawRoundedRect(ctx, 76, 368, 822, 36, 9);
    ctx.fillStyle = "#121419";
    ctx.fill();
    ctx.fillStyle = "#2dd4bf";
    ctx.beginPath();
    ctx.arc(96, 386, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d1d5db";
    ctx.font = `500 13px ${fontMono}`;
    ctx.fillText(
      "AI Engineer  •  #42 Fix eval runner  •  4/4 local checks green",
      112,
      391,
    );

    // Right panel: Continue Mission
    drawSolidGlassCard(ctx, 954, 98, 442, 326, 18, "#17191e");

    ctx.fillStyle = "#9ca3af";
    ctx.font = `600 12px ${fontMono}`;
    ctx.fillText("CONTINUE MISSION", 984, 134);

    ctx.fillStyle = "#f4f5f6";
    ctx.font = `600 22px ${fontSans}`;
    ctx.fillText("Fix eval runner #42", 984, 170);

    ctx.fillStyle = "#9ca3af";
    ctx.font = `400 14px ${fontSans}`;
    ctx.fillText("AI Engineer @ ilyasstrougouty/openDesk", 984, 198);

    // 3-Step HUD
    drawRoundedRect(ctx, 984, 224, 382, 40, 10);
    ctx.fillStyle = "#121419";
    ctx.fill();
    ctx.fillStyle = "#f87171";
    ctx.font = `600 13px ${fontMono}`;
    ctx.fillText("1 Red ✓", 1004, 249);
    ctx.fillStyle = "#f59e0b";
    ctx.fillText("•  2 Green", 1096, 249);
    ctx.fillStyle = "#6b7280";
    ctx.fillText("•  3 Verified", 1214, 249);

    // Progress bar
    drawRoundedRect(ctx, 984, 286, 382, 10, 5);
    ctx.fillStyle = "#242832";
    ctx.fill();
    drawRoundedRect(ctx, 984, 286, 210, 10, 5);
    ctx.fillStyle = "#2dd4bf";
    ctx.fill();

    ctx.fillStyle = "#9ca3af";
    ctx.font = `500 13px ${fontMono}`;
    ctx.fillText("2 / 4 verification checks passing", 984, 320);

    // Resume tactile CTA
    drawRoundedRect(ctx, 984, 348, 382, 48, 12);
    ctx.fillStyle = "#213631";
    ctx.fill();
    ctx.strokeStyle = "rgba(45, 212, 191, 0.48)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#f4f5f6";
    ctx.font = `600 15px ${fontSans}`;
    ctx.fillText("Resume Workbench  →", 1102, 377);

    // Bottom section: Your Desks
    ctx.fillStyle = "#f4f5f6";
    ctx.font = `600 20px ${fontSans}`;
    ctx.fillText("Your Desks", 48, 466);

    // Moss pill CTA
    drawRoundedRect(ctx, 1216, 438, 180, 40, 20);
    ctx.fillStyle = "#1d312c";
    ctx.fill();
    ctx.strokeStyle = "rgba(45, 212, 191, 0.44)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#f4f5f6";
    ctx.font = `600 14px ${fontSans}`;
    ctx.fillText("Find a Role", 1244, 463);
    ctx.beginPath();
    ctx.arc(1372, 458, 14, 0, Math.PI * 2);
    ctx.fillStyle = "#ecece6";
    ctx.fill();
    ctx.fillStyle = "#111413";
    ctx.font = `700 16px ${fontSans}`;
    ctx.fillText("+", 1367, 464);

    // 3 Desk Pass cards
    drawSolidGlassCard(ctx, 44, 496, 436, 178, 16, "#17191e");
    ctx.fillStyle = "#2dd4bf";
    ctx.beginPath();
    ctx.arc(74, 532, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f4f5f6";
    ctx.font = `600 18px ${fontSans}`;
    ctx.fillText("AI Engineer", 92, 538);
    ctx.fillStyle = "#9ca3af";
    ctx.font = `500 14px ${fontMono}`;
    ctx.fillText("ilyasstrougouty/openDesk  •  2 Verified PRs", 70, 568);
    ctx.fillStyle = "#2dd4bf";
    ctx.font = `500 13px ${fontMono}`;
    ctx.fillText("src/harness/   src/desk/", 70, 616);

    drawSolidGlassCard(ctx, 502, 496, 436, 178, 16, "#17191e");
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(532, 532, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f4f5f6";
    ctx.font = `600 18px ${fontSans}`;
    ctx.fillText("Data Scientist", 550, 538);
    ctx.fillStyle = "#9ca3af";
    ctx.font = `500 14px ${fontMono}`;
    ctx.fillText("huggingface/transformers  •  1 Verified PR", 528, 568);
    ctx.fillStyle = "#f59e0b";
    ctx.font = `500 13px ${fontMono}`;
    ctx.fillText("src/transformers/models/", 528, 616);

    // Dashed empty slot card
    drawRoundedRect(ctx, 960, 496, 436, 178, 16);
    ctx.fillStyle = "#14161b";
    ctx.fill();
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#9ca3af";
    ctx.font = `500 16px ${fontSans}`;
    ctx.fillText("+ Enroll in a New Repo Role", 1072, 590);

    // Subtle top specular glaze across screen
    const sheen = ctx.createLinearGradient(0, 0, 0, 140);
    sheen.addColorStop(0, "rgba(255, 255, 255, 0.055)");
    sheen.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, width, 140);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

interface ClothBookProps {
  position: [number, number, number];
  rotationY: number;
  width: number;
  height: number;
  depth: number;
  coverColor: string;
}

function ClothBook({
  position,
  rotationY,
  width,
  height,
  depth,
  coverColor,
}: ClothBookProps) {
  const boardThickness = 0.014;
  const spineThickness = 0.018;
  const pageHeight = Math.max(0.02, height - boardThickness * 2);
  const pageWidth = width - spineThickness - 0.018;
  const pageDepth = depth - 0.028;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh
        position={[0, -height / 2 + boardThickness / 2, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[width, boardThickness, depth]} />
        <meshStandardMaterial color={coverColor} roughness={0.85} />
      </mesh>
      <mesh
        position={[0, height / 2 - boardThickness / 2, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[width, boardThickness, depth]} />
        <meshStandardMaterial color={coverColor} roughness={0.85} />
      </mesh>
      <mesh
        position={[-width / 2 + spineThickness / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[spineThickness, height, depth]} />
        <meshStandardMaterial color={coverColor} roughness={0.82} />
      </mesh>
      <mesh position={[spineThickness / 2 + 0.002, 0, 0]} receiveShadow>
        <boxGeometry args={[pageWidth, pageHeight, pageDepth]} />
        <meshStandardMaterial color="#e4ddd0" roughness={0.94} />
      </mesh>
    </group>
  );
}

interface TechnicalPenProps {
  position: [number, number, number];
  rotation: [number, number, number];
  barrelColor: string;
  accentColor: string;
}

function TechnicalPen({
  position,
  rotation,
  barrelColor,
  accentColor,
}: TechnicalPenProps) {
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow>
        <cylinderGeometry args={[0.013, 0.013, 0.3, 12]} />
        <meshStandardMaterial
          color={barrelColor}
          roughness={0.45}
          metalness={0.18}
        />
      </mesh>
      <mesh position={[0, 0.09, 0]}>
        <cylinderGeometry args={[0.0145, 0.0145, 0.022, 12]} />
        <meshStandardMaterial color={accentColor} roughness={0.28} metalness={0.75} />
      </mesh>
      <mesh position={[0, 0.168, 0]} castShadow>
        <coneGeometry args={[0.013, 0.044, 12]} />
        <meshStandardMaterial color="#cfd5de" roughness={0.25} metalness={0.82} />
      </mesh>
    </group>
  );
}

function RisingSteam({ reducedMotion }: { reducedMotion: boolean }) {
  const wisp1 = useRef<THREE.Mesh>(null);
  const wisp2 = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (reducedMotion) return;
    const t = clock.getElapsedTime();
    if (wisp1.current) {
      const cycle = (t * 0.35) % 1;
      wisp1.current.position.y = 0.25 + cycle * 0.24;
      wisp1.current.position.x = Math.sin(t * 1.4) * 0.025;
      const mat = wisp1.current.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(cycle * Math.PI) * 0.22;
    }
    if (wisp2.current) {
      const cycle = (t * 0.35 + 0.5) % 1;
      wisp2.current.position.y = 0.25 + cycle * 0.24;
      wisp2.current.position.x = Math.cos(t * 1.2) * 0.028;
      const mat = wisp2.current.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(cycle * Math.PI) * 0.18;
    }
  });

  return (
    <group>
      <mesh ref={wisp1} position={[0, 0.32, 0]}>
        <sphereGeometry args={[0.045, 10, 10]} />
        <meshBasicMaterial color="#fff8ee" transparent opacity={0.14} depthWrite={false} />
      </mesh>
      <mesh ref={wisp2} position={[0.02, 0.4, 0]}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshBasicMaterial color="#fff8ee" transparent opacity={0.1} depthWrite={false} />
      </mesh>
    </group>
  );
}

function TrailingPlant() {
  const leaves: Array<{
    pos: [number, number, number];
    rot: [number, number, number];
    scale: number;
    color: string;
  }> = [
    { pos: [-2.68, 1.98, -0.4], rot: [0.3, 0.4, -0.6], scale: 1.0, color: "#4f772d" },
    { pos: [-2.52, 1.76, -0.32], rot: [0.2, 0.7, -0.45], scale: 1.1, color: "#6a994e" },
    { pos: [-2.74, 1.56, -0.25], rot: [0.4, 0.2, -0.7], scale: 0.95, color: "#386641" },
    { pos: [-2.46, 1.38, -0.18], rot: [0.15, 0.8, -0.35], scale: 1.05, color: "#6a994e" },
    { pos: [-2.68, 1.15, -0.1], rot: [0.35, 0.3, -0.55], scale: 0.9, color: "#4f772d" },
    { pos: [-2.54, 0.92, -0.05], rot: [0.25, 0.6, -0.4], scale: 0.85, color: "#76a656" },
    { pos: [-2.72, 0.7, 0.02], rot: [0.2, 0.4, -0.6], scale: 0.8, color: "#386641" },
    { pos: [-2.35, 1.92, -0.48], rot: [0.25, 0.5, -0.3], scale: 0.9, color: "#588157" },
    { pos: [-2.38, 1.58, -0.36], rot: [0.3, 0.65, -0.4], scale: 0.82, color: "#4f772d" },
  ];

  return (
    <group>
      {/* Subtle hanging vine stems */}
      <mesh position={[-2.62, 1.35, -0.22]} rotation={[0.1, 0, -0.08]}>
        <cylinderGeometry args={[0.008, 0.006, 1.45, 6]} />
        <meshStandardMaterial color="#3c5a2a" roughness={0.85} />
      </mesh>
      <mesh position={[-2.42, 1.65, -0.38]} rotation={[0.08, 0, 0.06]}>
        <cylinderGeometry args={[0.007, 0.005, 0.85, 6]} />
        <meshStandardMaterial color="#3c5a2a" roughness={0.85} />
      </mesh>
      {leaves.map((leaf, i) => (
        <mesh
          key={`leaf-${i}`}
          position={leaf.pos}
          rotation={leaf.rot}
          scale={[leaf.scale * 0.16, leaf.scale * 0.018, leaf.scale * 0.24]}
          castShadow
        >
          <sphereGeometry args={[1, 10, 8]} />
          <meshStandardMaterial color={leaf.color} roughness={0.62} />
        </mesh>
      ))}
    </group>
  );
}

function StudioDeskProps({ reducedMotion }: { reducedMotion: boolean }) {
  const oakTexture = useMemo(() => createOakDeskTexture(), []);
  const leatherTexture = useMemo(() => createLeatherMatTexture(), []);
  const artTexture = useMemo(() => createWallArtTexture(), []);
  const mugTexture = useMemo(() => createMugLogoTexture(), []);
  const monitorTexture = useMemo(() => createMonitorScreenTexture(), []);

  useEffect(() => {
    return () => {
      oakTexture.dispose();
      leatherTexture.dispose();
      artTexture.dispose();
      mugTexture.dispose();
      monitorTexture.dispose();
    };
  }, [oakTexture, leatherTexture, artTexture, mugTexture, monitorTexture]);

  const keyboardRowsWithLayout = useMemo(
    () =>
      KEYBOARD_ROWS.map((row) => ({
        z: row.z,
        keys: computeKeyboardRowLayout(
          row.keys.map((k) => k.width),
          KEYBOARD_GAP,
        ).map((placement, index) => ({
          ...placement,
          tone: row.keys[index].tone,
        })),
      })),
    [],
  );

  return (
    <group>
      {/* Warm architectural studio plaster back wall */}
      <mesh position={[0, 1.5, -1.42]} receiveShadow>
        <planeGeometry args={[12, 6.2]} />
        <meshStandardMaterial color="#706961" roughness={0.92} metalness={0.02} />
      </mesh>

      {/* Right-side sunlit architectural window frame */}
      <group position={[3.35, 1.55, -0.55]} rotation={[0, -Math.PI / 2.25, 0]}>
        <mesh>
          <planeGeometry args={[2.1, 3.0]} />
          <meshBasicMaterial color="#fff3dc" />
        </mesh>
        {/* Dark steel window mullions */}
        <mesh position={[0, 0, 0.02]}>
          <boxGeometry args={[0.07, 3.05, 0.05]} />
          <meshStandardMaterial color="#1f2329" roughness={0.45} metalness={0.5} />
        </mesh>
        <mesh position={[0, 0.35, 0.02]}>
          <boxGeometry args={[2.15, 0.07, 0.05]} />
          <meshStandardMaterial color="#1f2329" roughness={0.45} metalness={0.5} />
        </mesh>
        <mesh position={[0, -0.55, 0.02]}>
          <boxGeometry args={[2.15, 0.07, 0.05]} />
          <meshStandardMaterial color="#1f2329" roughness={0.45} metalness={0.5} />
        </mesh>
      </group>

      {/* Framed alpine mountain print on left wall */}
      <group position={[-1.96, 1.52, -1.36]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.64, 0.84, 0.04]} />
          <meshStandardMaterial color="#8f6a47" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0, 0.023]}>
          <planeGeometry args={[0.56, 0.76]} />
          <meshStandardMaterial map={artTexture} roughness={0.88} />
        </mesh>
      </group>

      {/* Right background floating wooden shelf with warm under-shelf LED */}
      <group position={[2.08, 1.08, -1.24]}>
        <RoundedBox args={[1.15, 0.06, 0.28]} radius={0.012} smoothness={3} castShadow receiveShadow>
          <meshStandardMaterial color="#8d623e" roughness={0.72} />
        </RoundedBox>
        {/* Warm under-shelf light strip */}
        <mesh position={[0, -0.034, -0.02]}>
          <boxGeometry args={[1.02, 0.012, 0.03]} />
          <meshStandardMaterial
            color="#ffe5b8"
            emissive="#ffbd6b"
            emissiveIntensity={1.6}
          />
        </mesh>
        {/* Small background books on shelf */}
        <mesh position={[-0.36, 0.14, 0]} castShadow>
          <boxGeometry args={[0.055, 0.22, 0.18]} />
          <meshStandardMaterial color="#3c4654" roughness={0.85} />
        </mesh>
        <mesh position={[-0.29, 0.13, 0]} castShadow>
          <boxGeometry args={[0.05, 0.2, 0.17]} />
          <meshStandardMaterial color="#9c6a49" roughness={0.85} />
        </mesh>
        <mesh position={[-0.22, 0.15, 0]} castShadow>
          <boxGeometry args={[0.06, 0.24, 0.18]} />
          <meshStandardMaterial color="#2f3a36" roughness={0.85} />
        </mesh>
      </group>

      {/* Honey-oak wooden desk surface */}
      <RoundedBox
        args={[7.8, 0.14, 2.75]}
        radius={0.028}
        smoothness={4}
        position={[0, -0.07, 0.2]}
        receiveShadow
      >
        <meshStandardMaterial
          map={oakTexture}
          roughness={0.58}
          metalness={0.04}
        />
      </RoundedBox>

      {/* Dark textured leather desk mat */}
      <RoundedBox
        args={[2.76, 0.016, 0.94]}
        radius={0.025}
        smoothness={4}
        position={[0, 0.008, 0.62]}
        receiveShadow
      >
        <meshStandardMaterial
          map={leatherTexture}
          roughness={0.82}
          metalness={0.06}
        />
      </RoundedBox>

      {/* HERO ULTRAWIDE MONITOR (Center Focal Point) */}
      <group position={[0, 0, MONITOR_SCREEN_Z]}>
        {/* Brushed aluminum base footplate */}
        <RoundedBox
          args={[0.92, 0.032, 0.56]}
          radius={0.014}
          smoothness={4}
          position={[0, 0.016, 0.06]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#42464f" roughness={0.34} metalness={0.78} />
        </RoundedBox>

        {/* Brushed aluminum stand neck */}
        <mesh position={[0, 0.28, -0.04]} castShadow receiveShadow>
          <boxGeometry args={[0.22, 0.52, 0.065]} />
          <meshStandardMaterial color="#4a4f59" roughness={0.32} metalness={0.8} />
        </mesh>

        {/* Matte-black ultrawide bezel */}
        <RoundedBox
          args={[2.86, 1.54, 0.075]}
          radius={0.04}
          smoothness={4}
          position={[0, MONITOR_SCREEN_Y, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#1a1d23" roughness={0.38} metalness={0.55} />
        </RoundedBox>

        {/* Subtle webcam bar at top-center of bezel */}
        <RoundedBox
          args={[0.28, 0.028, 0.05]}
          radius={0.01}
          smoothness={2}
          position={[0, MONITOR_SCREEN_Y + 0.775, 0.015]}
          castShadow
        >
          <meshStandardMaterial color="#15181d" roughness={0.4} metalness={0.5} />
        </RoundedBox>

        {/* Crisp procedural 1440x750 OpenDesk screen texture */}
        <mesh position={[0, MONITOR_SCREEN_Y, 0.041]}>
          <planeGeometry args={[2.74, 1.42]} />
          <meshBasicMaterial map={monitorTexture} toneMapped={false} />
        </mesh>

        {/* Subtle screen light glow onto keyboard/desk */}
        <pointLight
          position={[0, MONITOR_SCREEN_Y - 0.15, 0.65]}
          intensity={0.45}
          distance={3.2}
          color="#d2f4ec"
        />
      </group>

      {/* LEFT: Cozy Glowing Mushroom Table Lamp */}
      <group position={[-2.14, 0, -0.28]}>
        {/* Matte frosted glass glowing stem */}
        <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.145, 0.17, 0.48, 28]} />
          <meshStandardMaterial
            color="#fff3dc"
            emissive="#ffca7a"
            emissiveIntensity={1.55}
            roughness={0.35}
          />
        </mesh>
        {/* Warm ceramic mushroom dome */}
        <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
          <sphereGeometry args={[0.36, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
          <meshStandardMaterial
            color="#d9be9f"
            emissive="#c48a4c"
            emissiveIntensity={0.28}
            roughness={0.55}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Warm local tungsten pool */}
        <pointLight
          position={[0.1, 0.34, 0.25]}
          intensity={2.6}
          distance={4.2}
          decay={1.8}
          color="#ffbe73"
        />
      </group>

      {/* LEFT: Stack of 3 Clothbound Engineering Books */}
      <group position={[-2.2, 0, 0.62]}>
        <ClothBook
          position={[0, 0.05, 0]}
          rotationY={0.12}
          width={0.76}
          height={0.1}
          depth={0.56}
          coverColor="#323740"
        />
        <ClothBook
          position={[0.02, 0.145, -0.02]}
          rotationY={0.05}
          width={0.72}
          height={0.09}
          depth={0.52}
          coverColor="#3d434d"
        />
        <ClothBook
          position={[-0.01, 0.23, 0.01]}
          rotationY={0.16}
          width={0.68}
          height={0.08}
          depth={0.48}
          coverColor="#252930"
        />
      </group>

      {/* LEFT: Matte Ceramic Pen Cup with Technical Pens */}
      <group position={[-1.62, 0, 0.16]}>
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.105, 0.095, 0.28, 24]} />
          <meshStandardMaterial color="#877f76" roughness={0.76} />
        </mesh>
        <mesh position={[0, 0.278, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.1, 0.011, 10, 24]} />
          <meshStandardMaterial color="#9c938a" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.272, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.092, 20]} />
          <meshStandardMaterial color="#23201d" roughness={0.95} />
        </mesh>
        <TechnicalPen
          position={[-0.032, 0.29, 0.015]}
          rotation={[0.09, 0, 0.15]}
          barrelColor="#e2ddd4"
          accentColor="#d9944d"
        />
        <TechnicalPen
          position={[0.026, 0.3, -0.016]}
          rotation={[-0.1, 0, -0.14]}
          barrelColor="#d88f45"
          accentColor="#c7ced8"
        />
        <TechnicalPen
          position={[0.004, 0.28, 0.03]}
          rotation={[0.13, 0.18, -0.04]}
          barrelColor="#363c46"
          accentColor="#2dd4bf"
        />
      </group>

      {/* LEFT: Trailing Botanical Vines */}
      <TrailingPlant />

      {/* FOREGROUND CENTER-LEFT: Compact 65% Mechanical Keyboard */}
      <group position={[-0.24, 0.016, 0.62]} rotation={[0.055, 0, 0]}>
        <RoundedBox
          args={[1.38, 0.052, 0.48]}
          radius={0.02}
          smoothness={3}
          position={[0, 0.026, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#2a2d34" roughness={0.42} metalness={0.55} />
        </RoundedBox>

        {keyboardRowsWithLayout.map((row, rowIndex) => (
          <group key={`key-row-${rowIndex}`} position={[0, 0.058, row.z]}>
            {row.keys.map((key, keyIndex) => (
              <RoundedBox
                key={`key-${rowIndex}-${keyIndex}`}
                args={[key.width, 0.028, 0.088]}
                radius={0.008}
                smoothness={2}
                position={[key.x, 0, 0]}
                castShadow
                receiveShadow
              >
                <meshStandardMaterial
                  color={KEY_TONE_COLORS[key.tone]}
                  roughness={0.58}
                />
              </RoundedBox>
            ))}
          </group>
        ))}
      </group>

      {/* FOREGROUND RIGHT ON MAT: Sleek Matte-White Ergonomic Mouse */}
      <group position={[0.88, 0.016, 0.66]} rotation={[0, -0.12, 0]}>
        <mesh position={[0, 0.035, 0]} scale={[0.16, 0.085, 0.26]} castShadow receiveShadow>
          <sphereGeometry args={[1, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
          <meshStandardMaterial color="#ece9e2" roughness={0.36} metalness={0.08} />
        </mesh>
        {/* Scroll wheel */}
        <mesh position={[0, 0.072, -0.075]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.016, 0.016, 0.018, 12]} />
          <meshStandardMaterial color="#383c44" roughness={0.5} />
        </mesh>
      </group>

      {/* RIGHT: Ceramic OpenDesk Coffee Mug on Cork Coaster + Rising Steam */}
      <group position={[1.68, 0, 0.42]}>
        {/* Cork coaster */}
        <mesh position={[0, 0.01, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.175, 0.175, 0.02, 24]} />
          <meshStandardMaterial color="#a67c52" roughness={0.92} />
        </mesh>
        {/* Ceramic mug body with OpenDesk mark */}
        <mesh position={[0, 0.155, 0]} rotation={[0, -Math.PI / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.135, 0.13, 0.27, 28]} />
          <meshStandardMaterial map={mugTexture} roughness={0.34} metalness={0.04} />
        </mesh>
        {/* Dark coffee surface */}
        <mesh position={[0, 0.268, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.12, 20]} />
          <meshStandardMaterial color="#2b1c14" roughness={0.18} />
        </mesh>
        {/* Mug handle */}
        <mesh position={[0.14, 0.155, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <torusGeometry args={[0.075, 0.018, 10, 20, Math.PI]} />
          <meshStandardMaterial color="#ede9e1" roughness={0.34} />
        </mesh>
        <RisingSteam reducedMotion={reducedMotion} />
      </group>

      {/* RIGHT: Matte-Ivory Over-Ear Studio Headphones on Brushed Aluminum Stand */}
      <group position={[2.22, 0, 0.12]} rotation={[0, -0.35, 0]}>
        {/* Stand base */}
        <mesh position={[0, 0.016, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.18, 0.19, 0.032, 24]} />
          <meshStandardMaterial color="#b4b8bf" roughness={0.32} metalness={0.82} />
        </mesh>
        {/* Stand stem */}
        <mesh position={[0, 0.36, 0]} castShadow>
          <cylinderGeometry args={[0.02, 0.024, 0.68, 16]} />
          <meshStandardMaterial color="#c4c8cf" roughness={0.3} metalness={0.82} />
        </mesh>
        {/* Headband arch */}
        <mesh position={[0, 0.56, 0]} castShadow>
          <torusGeometry args={[0.19, 0.026, 12, 28, Math.PI]} />
          <meshStandardMaterial color="#e5dfd5" roughness={0.48} />
        </mesh>
        {/* Left & right cushioned earcups */}
        <mesh position={[-0.175, 0.41, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.115, 0.115, 0.075, 22]} />
          <meshStandardMaterial color="#e5dfd5" roughness={0.45} />
        </mesh>
        <mesh position={[0.175, 0.41, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.115, 0.115, 0.075, 22]} />
          <meshStandardMaterial color="#e5dfd5" roughness={0.45} />
        </mesh>
        {/* Inner earcup cushions */}
        <mesh position={[-0.135, 0.41, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.105, 0.105, 0.026, 20]} />
          <meshStandardMaterial color="#c9bfb2" roughness={0.82} />
        </mesh>
        <mesh position={[0.135, 0.41, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.105, 0.105, 0.026, 20]} />
          <meshStandardMaterial color="#c9bfb2" roughness={0.82} />
        </mesh>
      </group>
    </group>
  );
}

interface WebGLErrorBoundaryProps {
  children: ReactNode;
  onError: () => void;
}

interface WebGLErrorBoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<
  WebGLErrorBoundaryProps,
  WebGLErrorBoundaryState
> {
  constructor(props: WebGLErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): WebGLErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    this.props.onError();
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

export function DeskIntroScene({ onEnter }: DeskIntroSceneProps) {
  const [isEntering, setIsEntering] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const enteredRef = useRef(false);
  const canvasCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(media.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches);
    };
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    return () => {
      canvasCleanupRef.current?.();
      canvasCleanupRef.current = null;
    };
  }, []);

  const finishEntry = useCallback(() => {
    if (enteredRef.current) return;
    enteredRef.current = true;
    onEnter();
  }, [onEnter]);

  const triggerEntry = useCallback(() => {
    if (enteredRef.current || isEntering) return;
    if (reducedMotion || webglFailed) {
      finishEntry();
      return;
    }
    setIsEntering(true);
  }, [finishEntry, isEntering, reducedMotion, webglFailed]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const isButtonFocused =
        document.activeElement instanceof HTMLButtonElement;
      if (
        shouldIgnoreIntroKey({
          key: event.key,
          metaKey: event.metaKey,
          ctrlKey: event.ctrlKey,
          altKey: event.altKey,
          isButtonFocused,
        })
      ) {
        return;
      }
      event.preventDefault();
      triggerEntry();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [triggerEntry]);

  const handleWebGLError = useCallback(() => {
    setWebglFailed(true);
  }, []);

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#1a1715] select-none"
      onClick={triggerEntry}
      role="region"
      aria-label="OpenDesk 3D Studio Start Screen"
    >
      {/* Top Studio Header Bar (inspired by sunlit OpenDesk Studio reference) */}
      <header
        className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-6 py-5 transition-opacity duration-300 ease-out sm:px-8 ${
          isEntering ? "opacity-0" : "opacity-100"
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="inline-flex size-6 items-center justify-center rounded-md border border-[#2dd4bf]/50 bg-[#142320]/80 text-[#2dd4bf] shadow-sm"
          >
            <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.4">
              <polygon points="12 2 21 7 21 17 12 22 3 17 3 7" />
            </svg>
          </span>
          <span className="font-mono text-xs font-semibold tracking-[0.16em] text-[#f5f2eb] drop-shadow-sm">
            OPENDESK STUDIO
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              finishEntry();
            }}
            className="rounded-full border border-white/20 bg-black/35 px-4 py-2 text-xs font-medium text-[#f5f2eb] backdrop-blur-md transition-[background-color,border-color,transform] duration-150 ease-out hover:border-white/35 hover:bg-black/50 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Skip Intro
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              triggerEntry();
            }}
            className="rounded-full bg-[#6fe8c8] px-4 py-2 text-xs font-semibold text-[#0d1916] shadow-md transition-[background-color,transform] duration-150 ease-out hover:bg-[#84f0d4] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Enter Studio
          </button>
        </div>
      </header>

      {webglFailed ? (
        <div className="flex h-full w-full items-center justify-center bg-[#101216] p-6">
          <div className="bg-card flex max-w-md flex-col items-center gap-4 rounded-xl p-8 text-center">
            <span className="font-mono text-xs uppercase tracking-[0.18em] text-brand">
              OpenDesk Studio
            </span>
            <h1 className="text-xl font-semibold text-foreground">
              Verified OSS Contribution Workbench
            </h1>
            <p className="text-sm text-muted-foreground">
              3D studio preview is unavailable on this browser context. Enter the
              Solid Glass dashboard directly.
            </p>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                finishEntry();
              }}
              className="moss-pill mt-2"
            >
              <span>Enter Workbench</span>
              <span className="moss-pill-well" aria-hidden="true">
                →
              </span>
            </button>
          </div>
        </div>
      ) : (
        <WebGLErrorBoundary onError={handleWebGLError}>
          <Canvas
            shadows
            dpr={[1, 2]}
            camera={{ position: [0, 1.22, 3.55], fov: 39, near: 0.1, far: 28 }}
            gl={{
              antialias: true,
              powerPreference: "high-performance",
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.08,
            }}
            onCreated={({ gl }) => {
              const handleContextLost = (event: Event) => {
                event.preventDefault();
                setWebglFailed(true);
              };
              gl.domElement.addEventListener(
                "webglcontextlost",
                handleContextLost,
              );
              canvasCleanupRef.current = () => {
                gl.domElement.removeEventListener(
                  "webglcontextlost",
                  handleContextLost,
                );
              };
            }}
          >
            <color attach="background" args={["#5e5851"]} />
            <fog attach="fog" args={["#5e5851", 7.5, 16]} />

            {/* Warm sunlit studio hemisphere fill */}
            <hemisphereLight args={["#fff4e4", "#3d332b", 0.95]} />

            {/* Golden afternoon sunlight streaming from the right window */}
            <directionalLight
              position={[4.8, 3.4, 2.2]}
              intensity={2.4}
              color="#ffe5be"
              castShadow
              shadow-mapSize-width={1024}
              shadow-mapSize-height={1024}
              shadow-camera-left={-3.8}
              shadow-camera-right={3.8}
              shadow-camera-top={2.6}
              shadow-camera-bottom={-2.2}
              shadow-bias={-0.0004}
            />

            {/* Soft cool bounce fill from front-left */}
            <directionalLight
              position={[-3.2, 2.1, 2.4]}
              intensity={0.55}
              color="#dbe7f5"
            />

            <StudioDeskProps reducedMotion={reducedMotion} />
            <CameraRig
              isEntering={isEntering}
              reducedMotion={reducedMotion}
              onDollyComplete={finishEntry}
            />
          </Canvas>
        </WebGLErrorBoundary>
      )}

      {/* Bottom tactile "Press Any Key" prompt */}
      {!webglFailed && (
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-7 flex flex-col items-center gap-2 px-4 transition-[opacity,transform] duration-300 ease-out ${
            isEntering ? "translate-y-2 opacity-0" : "translate-y-0 opacity-100"
          }`}
        >
          <div className="glass-panel flex items-center gap-3 rounded-full bg-[#13161b]/88 px-5 py-2.5 backdrop-blur-md">
            <span
              className="size-2 rounded-full bg-[#2dd4bf] motion-safe:animate-pulse"
              aria-hidden="true"
            />
            <span className="font-mono text-xs font-medium tracking-[0.14em] text-[#f4f5f6]">
              PRESS ANY KEY OR CLICK TO ENTER
            </span>
          </div>
          <p className="font-mono text-[11px] tracking-wide text-[#f2ece3]/80 drop-shadow-sm">
            Move mouse to look around · Zooms into OpenDesk Workbench
          </p>
        </div>
      )}

      {/* Delayed veil so the 650ms camera dolly plays clearly before crossfading into Solid Glass */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-background transition-opacity ${
          isEntering
            ? "opacity-100 duration-300 delay-300 ease-out"
            : "opacity-0 duration-150 ease-out"
        }`}
      />
    </div>
  );
}

export default DeskIntroScene;
