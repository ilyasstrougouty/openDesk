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

type KeyTone = "alpha" | "modifier" | "esc" | "enter";

interface KeyboardRowSpec {
  z: number;
  keys: ReadonlyArray<{ width: number; tone: KeyTone }>;
}

const KEY_TONE_COLORS: Record<KeyTone, string> = {
  alpha: "#dcd7ca",
  modifier: "#262a32",
  esc: "#c77d48",
  enter: "#33756a",
};

const KEYBOARD_GAP = 0.014;

// Every row sums cleanly to 1.277 inside the 1.38 anodized aluminum case.
const KEYBOARD_ROWS: ReadonlyArray<KeyboardRowSpec> = [
  {
    z: -0.17,
    keys: [
      { width: 0.088, tone: "esc" },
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
      { width: 0.145, tone: "modifier" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.088, tone: "alpha" },
      { width: 0.2, tone: "enter" },
    ],
  },
  {
    z: 0.16,
    keys: [
      { width: 0.11, tone: "modifier" },
      { width: 0.095, tone: "modifier" },
      { width: 0.11, tone: "modifier" },
      { width: 0.563, tone: "alpha" },
      { width: 0.11, tone: "modifier" },
      { width: 0.095, tone: "modifier" },
      { width: 0.11, tone: "modifier" },
    ],
  },
];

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

function createMonitorScreenTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;

  const width = 1280;
  const height = 560;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Base Solid Glass canvas background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, "#101318");
  bgGrad.addColorStop(1, "#0b0d10");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient teal corner glow
  const glow = ctx.createRadialGradient(260, 120, 20, 260, 120, 560);
  glow.addColorStop(0, "rgba(45, 212, 191, 0.09)");
  glow.addColorStop(1, "rgba(45, 212, 191, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Top-left header: OpenDesk
  ctx.fillStyle = "#34d399";
  ctx.beginPath();
  ctx.arc(54, 44, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f4f5f6";
  ctx.font = "600 22px system-ui, -apple-system, sans-serif";
  ctx.fillText("OpenDesk", 72, 52);

  drawRoundedRect(ctx, 190, 31, 108, 25, 6);
  ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
  ctx.fill();
  ctx.fillStyle = "#9ca3af";
  ctx.font = "500 12px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText("v1 workbench", 201, 48);

  // Top-right segmented dock preview
  drawRoundedRect(ctx, 926, 22, 310, 44, 12);
  ctx.fillStyle = "rgba(22, 26, 32, 0.94)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Active pale segment: Desks
  drawRoundedRect(ctx, 932, 28, 96, 32, 8);
  ctx.fillStyle = "#ecece6";
  ctx.fill();
  ctx.fillStyle = "#111315";
  ctx.font = "600 13px system-ui, -apple-system, sans-serif";
  ctx.fillText("Desks", 960, 49);

  ctx.fillStyle = "#9ca3af";
  ctx.font = "500 13px system-ui, -apple-system, sans-serif";
  ctx.fillText("Missions", 1048, 49);
  ctx.fillText("Desk View", 1142, 49);

  // Left Upper Card: Verified Activity + Contribution Heatmap
  drawRoundedRect(ctx, 44, 86, 774, 284, 18);
  ctx.fillStyle = "#161a20";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Card top rim sheen
  ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
  ctx.beginPath();
  ctx.moveTo(64, 86.75);
  ctx.lineTo(798, 86.75);
  ctx.stroke();

  ctx.fillStyle = "#f4f5f6";
  ctx.font = "600 18px system-ui, -apple-system, sans-serif";
  ctx.fillText("Verified Activity", 70, 122);

  ctx.fillStyle = "#8e96a3";
  ctx.font = "500 13px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText("38 verified actions  ·  12d streak", 70, 144);

  // Mini filter chips
  const chips = [
    { label: "All", x: 564, w: 46, active: true },
    { label: "Eval Engine", x: 618, w: 94, active: false },
    { label: "Runtime", x: 720, w: 72, active: false },
  ];
  for (const chip of chips) {
    drawRoundedRect(ctx, chip.x, 108, chip.w, 26, 7);
    ctx.fillStyle = chip.active ? "#ecece6" : "rgba(255,255,255,0.06)";
    ctx.fill();
    ctx.fillStyle = chip.active ? "#111315" : "#a1a8b3";
    ctx.font = "500 12px system-ui, -apple-system, sans-serif";
    ctx.fillText(chip.label, chip.x + 12, 125);
  }

  // Multi-row teal contribution heatmap grid (5 rows x 22 cols)
  const palette = ["#1b2026", "#17463c", "#1f6e5c", "#2aa58a", "#34d399"];
  const startX = 70;
  const startY = 166;
  const cellSize = 24;
  const cellGap = 8;
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 22; col += 1) {
      const hash = (col * 7 + row * 13 + ((col * row) % 5)) % 11;
      const level =
        hash === 0 || hash === 3 || hash === 8
          ? 0
          : hash === 1 || hash === 5
            ? 1
            : hash === 2 || hash === 7
              ? 2
              : hash === 4 || hash === 9
                ? 3
                : 4;
      const cx = startX + col * (cellSize + cellGap);
      const cy = startY + row * (cellSize + cellGap);
      drawRoundedRect(ctx, cx, cy, cellSize, cellSize, 5);
      ctx.fillStyle = palette[level];
      ctx.fill();
      if (level > 0) {
        ctx.strokeStyle = "rgba(167, 243, 208, 0.22)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  // Inspection bar at bottom of heatmap card
  drawRoundedRect(ctx, 70, 326, 722, 30, 8);
  ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
  ctx.fill();
  ctx.fillStyle = "#9ca3af";
  ctx.font = "500 12px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText("Oct 18  ·  Eval Engine  ·  PR #42 deterministic sandbox timeout", 86, 345);
  ctx.fillStyle = "#34d399";
  ctx.fillText("6/6 checks", 700, 345);

  // Right Upper Card: Continue Mission
  drawRoundedRect(ctx, 838, 86, 398, 284, 18);
  ctx.fillStyle = "#181d24";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.beginPath();
  ctx.moveTo(858, 86.75);
  ctx.lineTo(1216, 86.75);
  ctx.stroke();

  ctx.fillStyle = "#8e96a3";
  ctx.font = "600 12px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText("CONTINUE MISSION", 864, 120);

  // Green stage pill
  drawRoundedRect(ctx, 1138, 102, 74, 24, 6);
  ctx.fillStyle = "rgba(52, 211, 153, 0.16)";
  ctx.fill();
  ctx.fillStyle = "#34d399";
  ctx.font = "600 12px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText("Green", 1157, 118);

  // Mission title
  ctx.fillStyle = "#f4f5f6";
  ctx.font = "600 22px system-ui, -apple-system, sans-serif";
  ctx.fillText("Fix eval runner #42", 864, 160);

  ctx.fillStyle = "#8e96a3";
  ctx.font = "500 13px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText("Eval Engine @ opendesk/runtime", 864, 184);

  // 1 Red · 2 Green · 3 Verified HUD
  drawRoundedRect(ctx, 864, 206, 346, 38, 10);
  ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
  ctx.fill();

  const hudSteps = [
    { label: "1 Red", x: 870, bg: "rgba(255,255,255,0.06)", fg: "#d1d5db" },
    { label: "2 Green", x: 984, bg: "rgba(52,211,153,0.22)", fg: "#34d399" },
    { label: "3 Verified", x: 1098, bg: "transparent", fg: "#717a88" },
  ];
  for (const step of hudSteps) {
    drawRoundedRect(ctx, step.x, 211, 106, 28, 7);
    ctx.fillStyle = step.bg;
    ctx.fill();
    ctx.fillStyle = step.fg;
    ctx.font = "600 12px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(step.label, step.x + 18, 229);
  }

  // Verification progress bar
  ctx.fillStyle = "#9ca3af";
  ctx.font = "500 12px system-ui, -apple-system, sans-serif";
  ctx.fillText("Local verification gates", 864, 272);
  ctx.fillStyle = "#f4f5f6";
  ctx.font = "600 12px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText("4/6 checks", 1138, 272);

  drawRoundedRect(ctx, 864, 282, 346, 8, 4);
  ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
  ctx.fill();
  drawRoundedRect(ctx, 864, 282, 232, 8, 4);
  ctx.fillStyle = "#34d399";
  ctx.fill();

  // Footer Resume button
  ctx.fillStyle = "#8e96a3";
  ctx.font = "500 12px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText("3 scoped files", 864, 338);

  drawRoundedRect(ctx, 1086, 314, 124, 36, 10);
  ctx.fillStyle = "#233934";
  ctx.fill();
  ctx.strokeStyle = "rgba(52, 211, 153, 0.38)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#f4f5f6";
  ctx.font = "600 13px system-ui, -apple-system, sans-serif";
  ctx.fillText("Resume  →", 1114, 337);

  // Bottom Row: Two Desk Pass Cards
  const deskPasses = [
    {
      x: 44,
      dot: "#2dd4bf",
      role: "Eval Engine Maintainer",
      repo: "@ opendesk/runtime",
      meta: "4 verified PRs  ·  3/5 missions",
      pct: 0.62,
    },
    {
      x: 650,
      dot: "#fbbf24",
      role: "CLI & Sandbox Lead",
      repo: "@ opendesk/sdk",
      meta: "2 verified PRs  ·  2/4 missions",
      pct: 0.5,
    },
  ];

  for (const pass of deskPasses) {
    drawRoundedRect(ctx, pass.x, 392, 586, 134, 16);
    ctx.fillStyle = "#161a20";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.fillStyle = pass.dot;
    ctx.beginPath();
    ctx.arc(pass.x + 26, 420, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#8e96a3";
    ctx.font = "600 11px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText("ACTIVE DESK PASS", pass.x + 40, 424);

    ctx.fillStyle = "#f4f5f6";
    ctx.font = "600 18px system-ui, -apple-system, sans-serif";
    ctx.fillText(pass.role, pass.x + 24, 456);

    ctx.fillStyle = "#8e96a3";
    ctx.font = "500 13px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(pass.repo, pass.x + 24, 478);

    ctx.fillStyle = "#9ca3af";
    ctx.font = "500 12px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(pass.meta, pass.x + 332, 424);

    drawRoundedRect(ctx, pass.x + 24, 496, 538, 7, 3.5);
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.fill();
    drawRoundedRect(ctx, pass.x + 24, 496, Math.round(538 * pass.pct), 7, 3.5);
    ctx.fillStyle = "#2dd4bf";
    ctx.fill();
  }

  // Subtle top-edge specular sheen across screen glass
  const sheen = ctx.createLinearGradient(0, 0, 0, 120);
  sheen.addColorStop(0, "rgba(255, 255, 255, 0.08)");
  sheen.addColorStop(0.2, "rgba(255, 255, 255, 0.02)");
  sheen.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, width, 120);

  ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
  ctx.fillRect(0, 0, width, 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

interface WebGLErrorBoundaryProps {
  onError: () => void;
  fallback: ReactNode;
  children: ReactNode;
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

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

interface ClothBookProps {
  width: number;
  height: number;
  depth: number;
  coverColor: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
}

function ClothBook({
  width,
  height,
  depth,
  coverColor,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}: ClothBookProps) {
  const boardThickness = 0.013;
  const pageHeight = Math.max(0.02, height - boardThickness * 2 - 0.002);
  const pageWidth = width - boardThickness - 0.022;
  const pageDepth = depth - 0.036;

  return (
    <group position={position} rotation={rotation}>
      {/* Bottom cover board */}
      <RoundedBox
        args={[width, boardThickness, depth]}
        radius={0.004}
        smoothness={2}
        position={[0, boardThickness / 2, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={coverColor} roughness={0.84} />
      </RoundedBox>

      {/* Top cover board */}
      <RoundedBox
        args={[width, boardThickness, depth]}
        radius={0.004}
        smoothness={2}
        position={[0, height - boardThickness / 2, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={coverColor} roughness={0.84} />
      </RoundedBox>

      {/* -X spine connecting top and bottom boards */}
      <RoundedBox
        args={[boardThickness, height, depth]}
        radius={0.005}
        smoothness={2}
        position={[-width / 2 + boardThickness / 2, height / 2, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={coverColor} roughness={0.82} />
      </RoundedBox>

      {/* Recessed cream page block (fore-edge clearly visible on +X, +Z, -Z) */}
      <mesh
        position={[
          -width / 2 + boardThickness + pageWidth / 2,
          height / 2,
          0,
        ]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[pageWidth, pageHeight, pageDepth]} />
        <meshStandardMaterial color="#ddd6c7" roughness={0.92} />
      </mesh>
    </group>
  );
}

interface TechnicalPenProps {
  position: [number, number, number];
  rotation: [number, number, number];
  barrelColor: string;
  length: number;
  radius?: number;
}

function TechnicalPen({
  position,
  rotation,
  barrelColor,
  length,
  radius = 0.0115,
}: TechnicalPenProps) {
  const nibHeight = 0.042;
  const barrelLength = length - nibHeight;

  return (
    <group position={position} rotation={rotation}>
      {/* Main pen barrel */}
      <mesh castShadow>
        <cylinderGeometry args={[radius, radius, barrelLength, 14]} />
        <meshStandardMaterial
          color={barrelColor}
          roughness={0.42}
          metalness={0.45}
        />
      </mesh>
      {/* Metallic grip collar / band */}
      <mesh position={[0, barrelLength / 2 - 0.018, 0]} castShadow>
        <cylinderGeometry args={[radius * 1.08, radius * 1.08, 0.022, 14]} />
        <meshStandardMaterial color="#b8bec8" roughness={0.28} metalness={0.82} />
      </mesh>
      {/* Tapered cone nib */}
      <mesh position={[0, barrelLength / 2 + nibHeight / 2, 0]} castShadow>
        <coneGeometry args={[radius * 0.96, nibHeight, 14]} />
        <meshStandardMaterial color="#cfd4dc" roughness={0.25} metalness={0.85} />
      </mesh>
    </group>
  );
}

interface CameraRigProps {
  isEntering: boolean;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  onDollyComplete: () => void;
}

function CameraRig({
  isEntering,
  pointerRef,
  onDollyComplete,
}: CameraRigProps) {
  const { camera } = useThree();
  const progressRef = useRef(0);
  const completedRef = useRef(false);
  const lookTargetRef = useRef(new THREE.Vector3(0, 0.72, -0.35));

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);

    if (isEntering) {
      progressRef.current = Math.min(1, progressRef.current + delta / 0.65);

      const targetX = 0;
      const targetY = 0.88;
      const targetZ = 0.05;

      camera.position.x = THREE.MathUtils.damp(
        camera.position.x,
        targetX,
        7.5,
        delta,
      );
      camera.position.y = THREE.MathUtils.damp(
        camera.position.y,
        targetY,
        7.5,
        delta,
      );
      camera.position.z = THREE.MathUtils.damp(
        camera.position.z,
        targetZ,
        6.5,
        delta,
      );

      lookTargetRef.current.x = THREE.MathUtils.damp(
        lookTargetRef.current.x,
        0,
        8,
        delta,
      );
      lookTargetRef.current.y = THREE.MathUtils.damp(
        lookTargetRef.current.y,
        0.88,
        8,
        delta,
      );
      lookTargetRef.current.z = THREE.MathUtils.damp(
        lookTargetRef.current.z,
        -0.55,
        8,
        delta,
      );

      camera.lookAt(lookTargetRef.current);

      if (progressRef.current >= 1 && !completedRef.current) {
        completedRef.current = true;
        onDollyComplete();
      }
      return;
    }

    const idleX = pointerRef.current.x * 0.28;
    const idleY = 1.48 + pointerRef.current.y * 0.14;
    const idleZ = 3.25;

    camera.position.x = THREE.MathUtils.damp(camera.position.x, idleX, 3.8, delta);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, idleY, 3.8, delta);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, idleZ, 3.8, delta);

    lookTargetRef.current.x = THREE.MathUtils.damp(
      lookTargetRef.current.x,
      pointerRef.current.x * 0.08,
      4,
      delta,
    );
    lookTargetRef.current.y = THREE.MathUtils.damp(
      lookTargetRef.current.y,
      0.72 + pointerRef.current.y * 0.05,
      4,
      delta,
    );
    lookTargetRef.current.z = THREE.MathUtils.damp(
      lookTargetRef.current.z,
      -0.35,
      4,
      delta,
    );

    camera.lookAt(lookTargetRef.current);
  });

  return null;
}

function DeveloperDesk() {
  const screenTexture = useMemo(() => createMonitorScreenTexture(), []);
  const ledRef = useRef<THREE.MeshStandardMaterial>(null);

  useEffect(() => {
    return () => {
      screenTexture?.dispose();
    };
  }, [screenTexture]);

  useFrame((state) => {
    if (ledRef.current) {
      const t = state.clock.getElapsedTime();
      ledRef.current.emissiveIntensity = 0.85 + Math.sin(t * 2.4) * 0.25;
    }
  });

  const keyboardLayouts = useMemo(
    () =>
      KEYBOARD_ROWS.map((row) => ({
        z: row.z,
        keys: row.keys,
        placements: computeKeyboardRowLayout(
          row.keys.map((k) => k.width),
          KEYBOARD_GAP,
        ),
      })),
    [],
  );

  return (
    <group>
      {/* Subtle matte studio back-wall for silhouette separation */}
      <mesh position={[0, 1.5, -1.65]} receiveShadow>
        <planeGeometry args={[14, 7]} />
        <meshStandardMaterial color="#121519" roughness={0.95} metalness={0.02} />
      </mesh>

      {/* Dark walnut desk surface */}
      <RoundedBox
        args={[5.6, 0.14, 2.5]}
        radius={0.03}
        smoothness={3}
        position={[0, -0.07, 0.15]}
        receiveShadow
      >
        <meshStandardMaterial color="#3a291e" roughness={0.66} metalness={0.05} />
      </RoundedBox>

      {/* Desk apron / shadow underside */}
      <mesh position={[0, -0.35, 0.1]}>
        <boxGeometry args={[5.2, 0.44, 2.2]} />
        <meshStandardMaterial color="#181310" roughness={0.9} />
      </mesh>

      {/* Matte charcoal desk mat */}
      <RoundedBox
        args={[2.35, 0.014, 0.92]}
        radius={0.006}
        smoothness={2}
        position={[0, 0.007, 0.56]}
        receiveShadow
      >
        <meshStandardMaterial color="#1a1d22" roughness={0.92} metalness={0.02} />
      </RoundedBox>

      {/* Ultrawide Monitor + Stand */}
      <group position={[0, 0, -0.45]}>
        {/* Weighted base */}
        <RoundedBox
          args={[0.72, 0.03, 0.36]}
          radius={0.01}
          smoothness={2}
          position={[0, 0.015, 0.04]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#232830" roughness={0.44} metalness={0.58} />
        </RoundedBox>

        {/* Neck column */}
        <RoundedBox
          args={[0.14, 0.58, 0.06]}
          radius={0.015}
          smoothness={2}
          position={[0, 0.32, -0.06]}
          castShadow
        >
          <meshStandardMaterial color="#21262e" roughness={0.42} metalness={0.62} />
        </RoundedBox>

        {/* Monitor chassis */}
        <RoundedBox
          args={[2.32, 1.06, 0.08]}
          radius={0.025}
          smoothness={3}
          position={[0, 0.88, 0]}
          castShadow
        >
          <meshStandardMaterial color="#1f232a" roughness={0.4} metalness={0.42} />
        </RoundedBox>

        {/* Single high-res procedural CanvasTexture OLED Screen */}
        <mesh position={[0, 0.88, 0.042]}>
          <planeGeometry args={[2.22, 0.96]} />
          <meshStandardMaterial
            map={screenTexture ?? undefined}
            emissive="#ffffff"
            emissiveMap={screenTexture ?? undefined}
            emissiveIntensity={0.65}
            roughness={0.22}
            metalness={0.08}
          />
        </mesh>

        {/* Monitor chin power LED */}
        <mesh position={[0.98, 0.37, 0.042]}>
          <circleGeometry args={[0.008, 12]} />
          <meshStandardMaterial
            ref={ledRef}
            color="#34d399"
            emissive="#34d399"
            emissiveIntensity={0.9}
          />
        </mesh>
      </group>

      {/* Left of monitor: Stacked clothbound engineering books with recessed cream pages */}
      <group position={[-1.68, 0, -0.02]} rotation={[0, 0.18, 0]}>
        {/* Bottom book (muted slate-forest) */}
        <ClothBook
          width={0.66}
          height={0.11}
          depth={0.9}
          coverColor="#2f443f"
        />
        {/* Top book (muted terracotta/rust) */}
        <ClothBook
          width={0.58}
          height={0.09}
          depth={0.8}
          coverColor="#653f32"
          position={[0.02, 0.11, -0.02]}
          rotation={[0, -0.14, 0]}
        />
      </group>

      {/* Left of monitor (closer to monitor): Matte ceramic pen cup + 3 technical pens */}
      <group position={[-1.34, 0, -0.62]}>
        {/* Ceramic cylinder */}
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.115, 0.105, 0.28, 28]} />
          <meshStandardMaterial color="#2e3239" roughness={0.76} metalness={0.08} />
        </mesh>
        {/* Ceramic rim torus around the top */}
        <mesh position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.107, 0.011, 12, 32]} />
          <meshStandardMaterial color="#343942" roughness={0.72} metalness={0.1} />
        </mesh>
        {/* Dark inner cavity */}
        <mesh position={[0, 0.278, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.098, 24]} />
          <meshStandardMaterial color="#111317" roughness={0.95} />
        </mesh>

        {/* Technical Pen 1 (matte charcoal) */}
        <TechnicalPen
          position={[-0.032, 0.25, 0.012]}
          rotation={[0.12, 0, 0.18]}
          barrelColor="#23262d"
          length={0.36}
        />
        {/* Technical Pen 2 (warm brass/amber) */}
        <TechnicalPen
          position={[0.032, 0.26, -0.018]}
          rotation={[-0.14, 0, -0.15]}
          barrelColor="#c78d46"
          length={0.38}
          radius={0.011}
        />
        {/* Technical Pen 3 (muted teal) */}
        <TechnicalPen
          position={[0.0, 0.24, 0.032]}
          rotation={[0.2, 0, -0.06]}
          barrelColor="#3c8379"
          length={0.35}
        />
      </group>

      {/* Right of monitor: Articulated matte-black architectural desk lamp */}
      <group position={[1.64, 0, -0.35]} rotation={[0, -0.45, 0]}>
        {/* Lamp weighted base */}
        <mesh position={[0, 0.025, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.21, 0.23, 0.05, 28]} />
          <meshStandardMaterial color="#21252c" roughness={0.46} metalness={0.58} />
        </mesh>
        {/* Lower arm */}
        <mesh position={[0.06, 0.42, 0]} rotation={[0, 0, -0.18]} castShadow>
          <cylinderGeometry args={[0.022, 0.024, 0.82, 14]} />
          <meshStandardMaterial color="#232830" roughness={0.42} metalness={0.62} />
        </mesh>
        {/* Elbow joint */}
        <mesh position={[0.14, 0.82, 0]} castShadow>
          <sphereGeometry args={[0.042, 16, 16]} />
          <meshStandardMaterial color="#2c323b" roughness={0.34} metalness={0.72} />
        </mesh>
        {/* Upper arm */}
        <mesh position={[-0.16, 1.06, 0]} rotation={[0, 0, 0.92]} castShadow>
          <cylinderGeometry args={[0.02, 0.022, 0.78, 14]} />
          <meshStandardMaterial color="#232830" roughness={0.42} metalness={0.62} />
        </mesh>
        {/* Open-ended conical lamp shade with socket collar & warm inner reflector */}
        <group position={[-0.5, 1.24, 0]} rotation={[0, 0, 0.42]}>
          {/* Outer open-ended metal shade */}
          <mesh castShadow>
            <coneGeometry args={[0.22, 0.3, 24, 1, true]} />
            <meshStandardMaterial
              color="#22262e"
              roughness={0.44}
              metalness={0.54}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Warm inner reflector tint */}
          <mesh position={[0, -0.002, 0]}>
            <coneGeometry args={[0.214, 0.292, 24, 1, true]} />
            <meshStandardMaterial
              color="#f3d29b"
              emissive="#f59e0b"
              emissiveIntensity={0.28}
              roughness={0.5}
              metalness={0.18}
              side={THREE.BackSide}
            />
          </mesh>
          {/* Socket collar at apex */}
          <mesh position={[0, 0.145, 0]} castShadow>
            <cylinderGeometry args={[0.036, 0.044, 0.06, 18]} />
            <meshStandardMaterial color="#262b33" roughness={0.38} metalness={0.68} />
          </mesh>
          {/* Warm tungsten glowing bulb */}
          <mesh position={[0, -0.075, 0]}>
            <sphereGeometry args={[0.062, 16, 16]} />
            <meshStandardMaterial
              color="#fde68a"
              emissive="#f59e0b"
              emissiveIntensity={3.0}
              toneMapped={false}
            />
          </mesh>
        </group>
        {/* Warm tungsten desk lamp point light */}
        <pointLight
          position={[-0.55, 1.04, 0.12]}
          color="#f59e0b"
          intensity={3.6}
          distance={5.5}
          decay={1.8}
        />
      </group>

      {/* Foreground center: Compact dark mechanical keyboard with non-overlapping rows */}
      <group position={[0, 0.02, 0.62]} rotation={[0.075, 0, 0]}>
        {/* Anodized dark aluminum case */}
        <RoundedBox
          args={[1.38, 0.052, 0.5]}
          radius={0.014}
          smoothness={2}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#22262e" roughness={0.4} metalness={0.58} />
        </RoundedBox>

        {/* Keycap rows positioned via cumulative width layout */}
        {keyboardLayouts.map((row, rowIdx) =>
          row.placements.map((placement, keyIdx) => {
            const keySpec = row.keys[keyIdx];
            const color = KEY_TONE_COLORS[keySpec.tone];
            return (
              <RoundedBox
                key={`${rowIdx}-${keyIdx}`}
                args={[placement.width, 0.028, 0.082]}
                radius={0.006}
                smoothness={2}
                position={[placement.x, 0.036, row.z]}
                castShadow
              >
                <meshStandardMaterial
                  color={color}
                  roughness={0.74}
                  metalness={0.05}
                />
              </RoundedBox>
            );
          }),
        )}
      </group>
    </group>
  );
}

export default function DeskIntroScene({ onEnter }: DeskIntroSceneProps) {
  const [isEntering, setIsEntering] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const enteredRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotionRef.current = mq.matches;
    const handleChange = (event: MediaQueryListEvent) => {
      reducedMotionRef.current = event.matches;
    };
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, []);

  const finishEntry = useCallback(() => {
    if (enteredRef.current) return;
    enteredRef.current = true;
    onEnter();
  }, [onEnter]);

  const triggerEntry = useCallback(() => {
    if (enteredRef.current) return;
    if (reducedMotionRef.current || webglFailed) {
      finishEntry();
      return;
    }
    if (isEntering) {
      // Interruptible: second trigger mid-dolly completes immediately
      finishEntry();
      return;
    }
    setIsEntering(true);
  }, [finishEntry, isEntering, webglFailed]);

  const handleContextLost = useCallback((event: Event) => {
    event.preventDefault();
    setWebglFailed(true);
  }, []);

  useEffect(() => {
    return () => {
      if (canvasElRef.current) {
        canvasElRef.current.removeEventListener(
          "webglcontextlost",
          handleContextLost,
        );
      }
    };
  }, [handleContextLost]);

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
      if (event.key === "Escape") {
        finishEntry();
        return;
      }
      event.preventDefault();
      triggerEntry();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [finishEntry, triggerEntry]);

  // Safety fallback so transition never stalls if WebGL throttles in background tab
  useEffect(() => {
    if (!isEntering) return;
    const timer = window.setTimeout(finishEntry, 800);
    return () => window.clearTimeout(timer);
  }, [finishEntry, isEntering]);

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const rect = event.currentTarget.getBoundingClientRect();
      const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
      pointerRef.current.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointerRef.current.y = THREE.MathUtils.clamp(ny, -1, 1);
    },
    [],
  );

  const webglFallbackView = (
    <div className="flex h-full w-full items-center justify-center bg-[#0E1012] px-6">
      <div className="glass-panel max-w-md space-y-5 rounded-2xl p-8 text-center">
        <div className="flex items-center justify-center gap-2.5">
          <span
            className="inline-block size-2.5 rounded-full bg-success"
            aria-hidden="true"
          />
          <span className="font-mono text-xs tracking-wider text-foreground/85 uppercase">
            OpenDesk Studio
          </span>
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Verified Open-Source Contribution Workbench
          </h1>
          <p className="text-sm text-muted-foreground">
            3D desk preview is unavailable in this graphics context. Enter your
            Solid Glass workbench directly.
          </p>
        </div>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            finishEntry();
          }}
          className="glass-primary inline-flex min-h-11 items-center justify-center rounded-xl px-5 py-2.5 text-sm font-medium text-primary-foreground transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Enter Workbench
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#0E1012] select-none"
      onPointerMove={handlePointerMove}
      onClick={webglFailed ? undefined : triggerEntry}
      role="region"
      aria-label="OpenDesk 3D Developer Desk Entry"
    >
      {webglFailed ? (
        webglFallbackView
      ) : (
        <WebGLErrorBoundary
          onError={() => setWebglFailed(true)}
          fallback={webglFallbackView}
        >
          <Canvas
            shadows
            dpr={[1, 2]}
            camera={{ position: [0, 1.48, 3.25], fov: 38, near: 0.08, far: 30 }}
            gl={{ antialias: true, powerPreference: "high-performance" }}
            onCreated={({ gl }) => {
              canvasElRef.current = gl.domElement;
              gl.domElement.addEventListener(
                "webglcontextlost",
                handleContextLost,
                false,
              );
            }}
          >
            <color attach="background" args={["#0E1012"]} />
            <fog attach="fog" args={["#0E1012", 4.5, 11]} />

            {/* Restrained studio lighting + cool back rim + warm tungsten lamp */}
            <ambientLight intensity={0.42} color="#d6dbe3" />
            <hemisphereLight args={["#c8d4e3", "#1b140f", 0.55]} />
            <directionalLight
              position={[-2.4, 3.6, 2.8]}
              intensity={0.95}
              color="#e8eef7"
              castShadow
              shadow-mapSize-width={1024}
              shadow-mapSize-height={1024}
              shadow-camera-left={-3.4}
              shadow-camera-right={3.4}
              shadow-camera-top={2.4}
              shadow-camera-bottom={-2.4}
              shadow-bias={-0.0004}
            />
            {/* Cool studio rim/back light for silhouette separation */}
            <directionalLight
              position={[0.4, 2.4, -2.4]}
              intensity={1.1}
              color="#9fb3c8"
            />
            {/* Subtle cool monitor glow spill */}
            <pointLight
              position={[0, 0.9, 0.2]}
              color="#5eead4"
              intensity={0.65}
              distance={2.6}
              decay={2}
            />

            <DeveloperDesk />
            <CameraRig
              isEntering={isEntering}
              pointerRef={pointerRef}
              onDollyComplete={finishEntry}
            />
          </Canvas>
        </WebGLErrorBoundary>
      )}

      {!webglFailed ? (
        <>
          {/* Top-left subtle studio mark */}
          <div
            className={`pointer-events-none absolute top-6 left-6 flex items-center gap-2.5 transition-opacity duration-300 ${
              isEntering ? "opacity-0" : "opacity-100"
            }`}
          >
            <span
              className="inline-block size-2 rounded-full bg-success"
              aria-hidden="true"
            />
            <span className="font-mono text-xs tracking-wider text-foreground/85 uppercase">
              OpenDesk Studio
            </span>
          </div>

          {/* Bottom-center diegetic press-any-key prompt */}
          <div
            className={`pointer-events-none absolute inset-x-0 bottom-12 flex flex-col items-center gap-3 px-4 transition-[opacity,transform] duration-300 ease-out ${
              isEntering
                ? "translate-y-2 opacity-0"
                : "translate-y-0 opacity-100"
            }`}
          >
            <div className="bg-popover rounded-full px-5 py-2.5 text-center">
              <p className="font-mono text-xs font-medium tracking-[0.2em] text-foreground uppercase">
                Press any key or click to enter
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              Verified Open-Source Contribution Workbench
            </p>
          </div>

          {/* Accessible Skip Intro button */}
          <div className="absolute right-6 bottom-6 z-10">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                finishEntry();
              }}
              className="glass-control min-h-11 rounded-lg bg-white/[0.06] px-4 py-2 font-mono text-xs text-muted-foreground transition-colors duration-150 hover:bg-white/[0.11] hover:text-foreground active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Skip Intro
            </button>
          </div>

          {/* Smooth veil into Solid Glass workspace delayed so first ~300ms of dolly are visible */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 bg-background transition-opacity ease-out ${
              isEntering
                ? "opacity-100 duration-300 delay-300"
                : "opacity-0 duration-150"
            }`}
          />
        </>
      ) : null}
    </div>
  );
}
