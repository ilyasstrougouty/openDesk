"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";

export interface DeskIntroSceneProps {
  onEnter: () => void;
}

const HEATMAP_DOTS: ReadonlyArray<{
  col: number;
  row: number;
  color: string;
}> = [
  { col: 0, row: 0, color: "#1c2227" },
  { col: 1, row: 0, color: "#1e4d40" },
  { col: 2, row: 0, color: "#2c7a62" },
  { col: 3, row: 0, color: "#1c2227" },
  { col: 4, row: 0, color: "#34d399" },
  { col: 5, row: 0, color: "#2c7a62" },
  { col: 6, row: 0, color: "#1e4d40" },
  { col: 7, row: 0, color: "#1c2227" },
  { col: 8, row: 0, color: "#34d399" },
  { col: 9, row: 0, color: "#2c7a62" },
  { col: 0, row: 1, color: "#1e4d40" },
  { col: 1, row: 1, color: "#2c7a62" },
  { col: 2, row: 1, color: "#34d399" },
  { col: 3, row: 1, color: "#2c7a62" },
  { col: 4, row: 1, color: "#1c2227" },
  { col: 5, row: 1, color: "#1e4d40" },
  { col: 6, row: 1, color: "#34d399" },
  { col: 7, row: 1, color: "#2c7a62" },
  { col: 8, row: 1, color: "#1e4d40" },
  { col: 9, row: 1, color: "#34d399" },
  { col: 0, row: 2, color: "#1c2227" },
  { col: 1, row: 2, color: "#1e4d40" },
  { col: 2, row: 2, color: "#1c2227" },
  { col: 3, row: 2, color: "#34d399" },
  { col: 4, row: 2, color: "#2c7a62" },
  { col: 5, row: 2, color: "#34d399" },
  { col: 6, row: 2, color: "#1c2227" },
  { col: 7, row: 2, color: "#1e4d40" },
  { col: 8, row: 2, color: "#2c7a62" },
  { col: 9, row: 2, color: "#1e4d40" },
];

const KEY_ROWS: ReadonlyArray<{ z: number; count: number; width: number }> = [
  { z: -0.17, count: 12, width: 0.088 },
  { z: -0.06, count: 12, width: 0.088 },
  { z: 0.05, count: 11, width: 0.095 },
  { z: 0.16, count: 9, width: 0.115 },
];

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
      const targetY = 0.86;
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
        0.86,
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
  const pulseRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state) => {
    if (pulseRef.current) {
      const t = state.clock.getElapsedTime();
      pulseRef.current.emissiveIntensity = 0.85 + Math.sin(t * 2.4) * 0.25;
    }
  });

  return (
    <group>
      {/* Dark walnut desk surface */}
      <RoundedBox
        args={[5.6, 0.14, 2.5]}
        radius={0.03}
        smoothness={3}
        position={[0, -0.07, 0.15]}
        receiveShadow
      >
        <meshStandardMaterial color="#2a1f18" roughness={0.68} metalness={0.05} />
      </RoundedBox>

      {/* Desk apron / shadow underside */}
      <mesh position={[0, -0.35, 0.1]}>
        <boxGeometry args={[5.2, 0.44, 2.2]} />
        <meshStandardMaterial color="#14110f" roughness={0.9} />
      </mesh>

      {/* Matte charcoal desk mat */}
      <RoundedBox
        args={[2.35, 0.014, 0.92]}
        radius={0.006}
        smoothness={2}
        position={[0, 0.007, 0.56]}
        receiveShadow
      >
        <meshStandardMaterial color="#16181c" roughness={0.92} metalness={0.02} />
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
          <meshStandardMaterial color="#191b1f" roughness={0.45} metalness={0.55} />
        </RoundedBox>

        {/* Neck column */}
        <RoundedBox
          args={[0.14, 0.58, 0.06]}
          radius={0.015}
          smoothness={2}
          position={[0, 0.32, -0.06]}
          castShadow
        >
          <meshStandardMaterial color="#181a1e" roughness={0.42} metalness={0.6} />
        </RoundedBox>

        {/* Monitor chassis */}
        <RoundedBox
          args={[2.32, 1.06, 0.08]}
          radius={0.025}
          smoothness={3}
          position={[0, 0.88, 0]}
          castShadow
        >
          <meshStandardMaterial color="#131518" roughness={0.42} metalness={0.35} />
        </RoundedBox>

        {/* Screen bezel inset */}
        <mesh position={[0, 0.88, 0.042]}>
          <planeGeometry args={[2.22, 0.96]} />
          <meshStandardMaterial
            color="#0f1114"
            emissive="#12161b"
            emissiveIntensity={0.75}
            roughness={0.22}
            metalness={0.1}
          />
        </mesh>

        {/* Subtle Solid Glass top rim inside screen */}
        <mesh position={[0, 1.32, 0.045]}>
          <planeGeometry args={[2.06, 0.006]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.16} />
        </mesh>

        {/* Diegetic Screen UI Preview — Left panel card */}
        <mesh position={[-0.32, 0.92, 0.045]}>
          <planeGeometry args={[1.28, 0.54]} />
          <meshBasicMaterial color="#181b20" />
        </mesh>

        {/* Diegetic Screen UI Preview — Right continue mission card */}
        <mesh position={[0.68, 0.92, 0.045]}>
          <planeGeometry args={[0.62, 0.54]} />
          <meshBasicMaterial color="#1b1f25" />
        </mesh>

        {/* Active status pulse dot in monitor header */}
        <mesh position={[-0.92, 1.24, 0.048]}>
          <circleGeometry args={[0.022, 16]} />
          <meshStandardMaterial
            ref={pulseRef}
            color="#34d399"
            emissive="#34d399"
            emissiveIntensity={0.9}
          />
        </mesh>

        {/* Wordmark bar */}
        <mesh position={[-0.72, 1.24, 0.048]}>
          <planeGeometry args={[0.28, 0.032]} />
          <meshBasicMaterial color="#e5e7eb" transparent opacity={0.85} />
        </mesh>

        {/* Segmented dock preview on monitor top right */}
        <mesh position={[0.74, 1.24, 0.048]}>
          <planeGeometry args={[0.48, 0.065]} />
          <meshBasicMaterial color="#1d2026" />
        </mesh>
        <mesh position={[0.59, 1.24, 0.05]}>
          <planeGeometry args={[0.14, 0.046]} />
          <meshBasicMaterial color="#ecece6" />
        </mesh>

        {/* Mini heatmap dots on screen */}
        <group position={[-0.84, 0.98, 0.05]}>
          {HEATMAP_DOTS.map((dot, idx) => (
            <mesh
              key={idx}
              position={[dot.col * 0.112, -dot.row * 0.105, 0]}
            >
              <planeGeometry args={[0.082, 0.078]} />
              <meshBasicMaterial color={dot.color} />
            </mesh>
          ))}
        </group>

        {/* Right card 3-step HUD bars (Red / Green / Verified) */}
        <mesh position={[0.52, 0.98, 0.05]}>
          <planeGeometry args={[0.15, 0.026]} />
          <meshBasicMaterial color="#ef4444" transparent opacity={0.8} />
        </mesh>
        <mesh position={[0.69, 0.98, 0.05]}>
          <planeGeometry args={[0.15, 0.026]} />
          <meshBasicMaterial color="#34d399" transparent opacity={0.9} />
        </mesh>
        <mesh position={[0.86, 0.98, 0.05]}>
          <planeGeometry args={[0.15, 0.026]} />
          <meshBasicMaterial color="#374151" />
        </mesh>

        {/* Right card Resume pill */}
        <mesh position={[0.68, 0.74, 0.05]}>
          <planeGeometry args={[0.48, 0.085]} />
          <meshBasicMaterial color="#233732" />
        </mesh>

        {/* Lower Desk Pass preview cards */}
        <mesh position={[-0.64, 0.54, 0.046]}>
          <planeGeometry args={[0.62, 0.14]} />
          <meshBasicMaterial color="#181c21" />
        </mesh>
        <mesh position={[0.02, 0.54, 0.046]}>
          <planeGeometry args={[0.62, 0.14]} />
          <meshBasicMaterial color="#181c21" />
        </mesh>
        <mesh position={[0.68, 0.54, 0.046]}>
          <planeGeometry args={[0.62, 0.14]} />
          <meshBasicMaterial color="#181c21" />
        </mesh>

        {/* Monitor chin power LED */}
        <mesh position={[0.98, 0.37, 0.042]}>
          <circleGeometry args={[0.008, 12]} />
          <meshBasicMaterial color="#34d399" />
        </mesh>
      </group>

      {/* Left of monitor: Stacked clothbound engineering books */}
      <group position={[-1.68, 0, -0.02]} rotation={[0, 0.18, 0]}>
        {/* Bottom book (muted slate-forest) */}
        <RoundedBox
          args={[0.66, 0.11, 0.9]}
          radius={0.012}
          smoothness={2}
          position={[0, 0.055, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#2c3e3a" roughness={0.85} />
        </RoundedBox>
        {/* Bottom book pages */}
        <mesh position={[0.02, 0.055, 0]}>
          <boxGeometry args={[0.62, 0.086, 0.86]} />
          <meshStandardMaterial color="#d8d2c5" roughness={0.9} />
        </mesh>

        {/* Top book (muted terracotta/rust) */}
        <group position={[0.02, 0.155, -0.02]} rotation={[0, -0.14, 0]}>
          <RoundedBox
            args={[0.58, 0.09, 0.8]}
            radius={0.012}
            smoothness={2}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial color="#5b392d" roughness={0.85} />
          </RoundedBox>
          <mesh position={[0.018, 0, 0]}>
            <boxGeometry args={[0.54, 0.068, 0.76]} />
            <meshStandardMaterial color="#dcd6c8" roughness={0.9} />
          </mesh>
        </group>
      </group>

      {/* Left of monitor (closer to monitor): Matte ceramic pen cup + 3 technical pens */}
      <group position={[-1.34, 0, -0.62]}>
        {/* Ceramic cylinder */}
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.115, 0.105, 0.28, 24]} />
          <meshStandardMaterial color="#2a2d32" roughness={0.78} metalness={0.06} />
        </mesh>
        {/* Dark inner rim */}
        <mesh position={[0, 0.281, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.095, 20]} />
          <meshStandardMaterial color="#111215" roughness={0.95} />
        </mesh>

        {/* Technical Pen 1 (matte charcoal) */}
        <mesh position={[-0.03, 0.26, 0.01]} rotation={[0.12, 0, 0.18]} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.36, 12]} />
          <meshStandardMaterial color="#191b1f" roughness={0.4} metalness={0.5} />
        </mesh>
        {/* Technical Pen 2 (warm brass/amber) */}
        <mesh position={[0.03, 0.27, -0.02]} rotation={[-0.14, 0, -0.15]} castShadow>
          <cylinderGeometry args={[0.011, 0.011, 0.38, 12]} />
          <meshStandardMaterial color="#c78d46" roughness={0.35} metalness={0.65} />
        </mesh>
        {/* Technical Pen 3 (muted teal) */}
        <mesh position={[0.0, 0.25, 0.03]} rotation={[0.2, 0, -0.06]} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.35, 12]} />
          <meshStandardMaterial color="#3c8379" roughness={0.45} metalness={0.35} />
        </mesh>
      </group>

      {/* Right of monitor: Articulated matte-black architectural desk lamp */}
      <group position={[1.64, 0, -0.35]} rotation={[0, -0.45, 0]}>
        {/* Lamp weighted base */}
        <mesh position={[0, 0.025, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.21, 0.23, 0.05, 28]} />
          <meshStandardMaterial color="#17191d" roughness={0.48} metalness={0.55} />
        </mesh>
        {/* Lower arm */}
        <mesh position={[0.06, 0.42, 0]} rotation={[0, 0, -0.18]} castShadow>
          <cylinderGeometry args={[0.022, 0.024, 0.82, 12]} />
          <meshStandardMaterial color="#191b1f" roughness={0.45} metalness={0.6} />
        </mesh>
        {/* Elbow joint */}
        <mesh position={[0.14, 0.82, 0]} castShadow>
          <sphereGeometry args={[0.042, 16, 16]} />
          <meshStandardMaterial color="#2a2d33" roughness={0.35} metalness={0.7} />
        </mesh>
        {/* Upper arm */}
        <mesh position={[-0.16, 1.06, 0]} rotation={[0, 0, 0.92]} castShadow>
          <cylinderGeometry args={[0.02, 0.022, 0.78, 12]} />
          <meshStandardMaterial color="#191b1f" roughness={0.45} metalness={0.6} />
        </mesh>
        {/* Conical lamp shade */}
        <group position={[-0.5, 1.24, 0]} rotation={[0, 0, 0.42]}>
          <mesh castShadow>
            <coneGeometry args={[0.22, 0.3, 24, 1, false]} />
            <meshStandardMaterial color="#16181c" roughness={0.45} metalness={0.5} />
          </mesh>
          {/* Warm tungsten glowing bulb */}
          <mesh position={[0, -0.12, 0]}>
            <sphereGeometry args={[0.068, 16, 16]} />
            <meshStandardMaterial
              color="#fde68a"
              emissive="#f59e0b"
              emissiveIntensity={3.2}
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

      {/* Foreground center: Compact dark mechanical keyboard with subtle ivory keycaps */}
      <group position={[0, 0.02, 0.62]} rotation={[0.075, 0, 0]}>
        {/* Anodized dark aluminum case */}
        <RoundedBox
          args={[1.38, 0.052, 0.5]}
          radius={0.014}
          smoothness={2}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#181a1f" roughness={0.42} metalness={0.55} />
        </RoundedBox>

        {/* Keycap rows */}
        {KEY_ROWS.map((row, rowIdx) => {
          const totalWidth = row.count * (row.width + 0.015) - 0.015;
          const startX = -totalWidth / 2 + row.width / 2;
          return Array.from({ length: row.count }).map((_, keyIdx) => {
            const isEsc = rowIdx === 0 && keyIdx === 0;
            const isEnter = rowIdx === 2 && keyIdx === row.count - 1;
            const isSpace = rowIdx === 3 && keyIdx === 4;
            const keyWidth = isSpace ? row.width * 2.1 : row.width;
            const xPos = startX + keyIdx * (row.width + 0.015);
            const color = isEsc
              ? "#c77d48"
              : isEnter
                ? "#33756a"
                : "#d9d4c7";

            return (
              <RoundedBox
                key={`${rowIdx}-${keyIdx}`}
                args={[keyWidth, 0.028, 0.082]}
                radius={0.006}
                smoothness={2}
                position={[xPos, 0.036, row.z]}
                castShadow
              >
                <meshStandardMaterial color={color} roughness={0.75} metalness={0.04} />
              </RoundedBox>
            );
          });
        })}
      </group>
    </group>
  );
}

export default function DeskIntroScene({ onEnter }: DeskIntroSceneProps) {
  const [isEntering, setIsEntering] = useState(false);
  const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const enteredRef = useRef(false);
  const reducedMotionRef = useRef(false);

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
    if (reducedMotionRef.current) {
      finishEntry();
      return;
    }
    if (isEntering) {
      // Interruptible: second trigger mid-dolly completes immediately
      finishEntry();
      return;
    }
    setIsEntering(true);
  }, [finishEntry, isEntering]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "Shift" ||
        event.key === "Control" ||
        event.key === "Alt" ||
        event.key === "Meta" ||
        event.key === "Tab"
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

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#0E1012] select-none"
      onPointerMove={handlePointerMove}
      onClick={triggerEntry}
      role="region"
      aria-label="OpenDesk 3D Developer Desk Entry"
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 1.48, 3.25], fov: 38, near: 0.08, far: 30 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <color attach="background" args={["#0E1012"]} />
        <fog attach="fog" args={["#0E1012", 4.5, 11]} />

        {/* Restrained studio lighting + warm tungsten lamp */}
        <ambientLight intensity={0.42} color="#d6dbe3" />
        <hemisphereLight args={["#c8d4e3", "#1b140f", 0.55]} />
        <directionalLight
          position={[-2.4, 3.6, 2.8]}
          intensity={0.95}
          color="#e8eef7"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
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
        className={`pointer-events-none absolute inset-x-0 bottom-12 flex flex-col items-center gap-3 px-4 transition-all duration-300 ${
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

      {/* Smooth veil into Solid Glass workspace during final dolly */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-background transition-opacity duration-500 ease-out ${
          isEntering ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
