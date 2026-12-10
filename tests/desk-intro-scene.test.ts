import { describe, expect, it } from "vitest";

import {
  computeKeyboardRowLayout,
  shouldIgnoreIntroKey,
  type KeyboardKeyPlacement,
} from "@/desk/ui/DeskIntroScene";

function assertSymmetricCenteredWithExactGaps(
  placements: KeyboardKeyPlacement[],
  expectedGap: number,
): void {
  expect(placements.length).toBeGreaterThan(0);

  const first = placements[0];
  const last = placements[placements.length - 1];
  expect(first.left + last.right).toBeCloseTo(0, 6);

  for (const key of placements) {
    expect(key.left).toBeCloseTo(key.x - key.width / 2, 6);
    expect(key.right).toBeCloseTo(key.x + key.width / 2, 6);
  }

  for (let i = 0; i < placements.length - 1; i += 1) {
    const prev = placements[i];
    const next = placements[i + 1];
    const actualGap = next.x - next.width / 2 - (prev.x + prev.width / 2);
    expect(actualGap).toBeCloseTo(expectedGap, 6);
    expect(actualGap).toBeGreaterThanOrEqual(0);
  }
}

describe("computeKeyboardRowLayout", () => {
  it("centers uniform rows symmetrically around 0 with zero overlap", () => {
    const widths = [0.088, 0.088, 0.088, 0.088, 0.088];
    const placements = computeKeyboardRowLayout(widths);

    expect(placements).toHaveLength(5);
    assertSymmetricCenteredWithExactGaps(placements, 0.014);
    expect(placements[2].x).toBeCloseTo(0, 6);
  });

  it("centers mixed-width rows including the wide spacebar row with zero clipping", () => {
    const spacebarRow = [0.11, 0.095, 0.11, 0.563, 0.11, 0.095, 0.11];
    const placements = computeKeyboardRowLayout(spacebarRow, 0.014);

    expect(placements).toHaveLength(spacebarRow.length);
    assertSymmetricCenteredWithExactGaps(placements, 0.014);
    // Spacebar at index 3 should sit centered at 0 because flanking modifiers are symmetric.
    expect(placements[3].x).toBeCloseTo(0, 6);
    expect(placements[3].width).toBeCloseTo(0.563, 6);

    // Asymmetric mixed-width row (e.g., Esc + alphas + wide Backspace/Modifier)
    const asymmetricRow = [
      0.088, 0.088, 0.088, 0.088, 0.088, 0.088, 0.088, 0.088, 0.088, 0.088,
      0.088, 0.155,
    ];
    const asymmetricPlacements = computeKeyboardRowLayout(asymmetricRow, 0.014);
    assertSymmetricCenteredWithExactGaps(asymmetricPlacements, 0.014);

    // Custom gap verification
    const customGapRow = [0.1, 0.25, 0.15];
    assertSymmetricCenteredWithExactGaps(
      computeKeyboardRowLayout(customGapRow, 0.02),
      0.02,
    );
  });

  it("handles single-key and empty rows cleanly", () => {
    expect(computeKeyboardRowLayout([])).toEqual([]);

    const single = computeKeyboardRowLayout([0.4]);
    expect(single).toHaveLength(1);
    expect(single[0].x).toBeCloseTo(0, 6);
    expect(single[0].left).toBeCloseTo(-0.2, 6);
    expect(single[0].right).toBeCloseTo(0.2, 6);
    expect(single[0].width).toBe(0.4);
  });
});

describe("shouldIgnoreIntroKey", () => {
  it("ignores browser shortcuts with Ctrl, Meta (Cmd), or Alt modifiers", () => {
    expect(shouldIgnoreIntroKey({ key: "r", ctrlKey: true })).toBe(true);
    expect(shouldIgnoreIntroKey({ key: "t", metaKey: true })).toBe(true);
    expect(shouldIgnoreIntroKey({ key: "ArrowLeft", altKey: true })).toBe(true);
  });

  it("ignores function keys F1 through F12", () => {
    for (let n = 1; n <= 12; n += 1) {
      expect(shouldIgnoreIntroKey({ key: `F${n}` })).toBe(true);
    }
  });

  it("ignores lock, tab, and standalone modifier keys", () => {
    const ignored = [
      "CapsLock",
      "NumLock",
      "ScrollLock",
      "Tab",
      "Shift",
      "Control",
      "Meta",
      "Alt",
    ];
    for (const key of ignored) {
      expect(shouldIgnoreIntroKey({ key })).toBe(true);
    }
  });

  it("ignores Enter and Space when a button such as Skip Intro is focused", () => {
    expect(shouldIgnoreIntroKey({ key: "Enter", isButtonFocused: true })).toBe(
      true,
    );
    expect(shouldIgnoreIntroKey({ key: " ", isButtonFocused: true })).toBe(true);
  });

  it("allows regular keys and unfocused Enter or Space to trigger zoom-in", () => {
    expect(shouldIgnoreIntroKey({ key: "a" })).toBe(false);
    expect(shouldIgnoreIntroKey({ key: "Enter" })).toBe(false);
    expect(shouldIgnoreIntroKey({ key: "Enter", isButtonFocused: false })).toBe(
      false,
    );
    expect(shouldIgnoreIntroKey({ key: " " })).toBe(false);
    expect(shouldIgnoreIntroKey({ key: " ", isButtonFocused: false })).toBe(
      false,
    );
  });
});
