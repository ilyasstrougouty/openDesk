# Frontend Guidelines

Conventions for UI code under `src/<domain>/ui/`.

## 3D Desk Entry (`Three.js` / React Three Fiber)
Screen 0 uses **Three.js** via `@react-three/fiber` and `@react-three/drei` to render the stylized, video-game-inspired developer desk and camera zoom-in transition.

### Performance & Lifecycle Rules
- **Unmount / sleep `<Canvas>` after zoom:** Once the camera dolly into the monitor completes (~650–800ms) and crossfades to the native React Dashboard, **unmount or pause the 3D `<Canvas>`** so active coding/verification uses zero background GPU. Re-mount only if the user clicks "Step Back to Desk".
- **Keep 3D assets lightweight:** Prefer stylized low-poly `.glb` models (compressed) or clean geometric primitives so initial load stays fast.
- **Instant input & accessibility:** Any keypress or click triggers the zoom immediately without artificial delay; honor `prefers-reduced-motion` with an instant crossfade.

## Stack & Conventions
- **Framework & Styling:** Next.js (App Router) + TypeScript + Tailwind CSS.
- **3D Scene:** Three.js via `@react-three/fiber` and `@react-three/drei` (isolated to Screen 0).
- Keep UI components focused on presentation and user interaction; delegate business logic to `service/` and wiring to `runtime/`.
- Validate external inputs and API responses at boundaries (e.g., `zod` schemas in `types/`) before passing data into UI state.
- Prefer small, composable components over monolithic screens.

## Verification
- **Typecheck & Lint:** `npm run typecheck` and `npm run lint`
- **Unit / Component Tests:** `npm test` (Vitest)
- **Full Harness Gate:** `npm run verify`
