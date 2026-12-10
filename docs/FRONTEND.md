# Frontend Guidelines

Conventions for UI code under `src/<domain>/ui/`.

## Rules
- Keep UI components focused on presentation and user interaction; delegate business logic to `service/` and wiring to `runtime/`.
- Validate external inputs and API responses at boundaries before passing data into UI state.
- Prefer small, composable components over monolithic screens.

## Verification
<!-- TODO: Add UI test, typecheck, and visual verification commands -->
- Unit / component tests: TBD
- End-to-end / browser verification: TBD
