---
name: win-hackathon
description: >-
  End-to-end playbook for winning technical hackathons by reverse-engineering the judge rubric (observable vs claimed criteria, capability ladders, elimination gates, Band 1 full-panel drift) and crafting sticky pitches with the SUCCESs framework. Use whenever positioning a hackathon project, localizing its impact for a specific jury, designing a live demo, or rehearsing judge Q&A.
---

# Win a Hackathon Playbook

Synthesizes judge-side rubric mechanics (`hackathon-judging`), stage-block psychology (`startup-pitch-contest`), and sticky messaging (`made-to-stick`) into a participant-side winning framework.

---

## 1. Reverse-Engineer the Jury Room First

1. **Compute the Judging Window Arithmetic (`N`, `W`, `t`):**
   - When `N <= W / t` (e.g., 10 teams in a 120-minute block = ~10–12 min/team), **every judge sits in one room and watches every team serially (Band 1 Full Coverage)**.
   - Consequence: Judges suffer **serial fatigue and calibration drift**. Generic AI wrappers blur together by Team 4. You win by breaking pattern in the **first 20 seconds** with a concrete, local human story and a physical "aha" mechanic they can watch happen live.
2. **Optimize for Observable Criteria (60–75% of real weight):**
   - Judges can only score what they **directly observe in the slot**:
     1. *Legibility:* Could a stranger repeat the problem back in one sentence?
     2. *Live working product:* Shown live—ideally taking an input from a judge—not slides or fake claims.
     3. *Technical depth rung (Capability Ladder):* Basic LLM prompt wrappers sit at `0` or `-5`. Multi-role tool-using agents with **mechanical guardrails / deterministic verification loops** sit at the top rung (`+5` to `+10`).
     4. *Answers under question:* Calm, honest, specific engineering answers during Q&A.
   - Never waste stage minutes on unverifiable "claimed" vanity numbers ("$50B TAM", "100K future users").
3. **Clear Every Elimination Gate Explicitly:**
   - Make the event's core technology/theme **structurally indispensable** ("if you removed the harness, the product could not work").

---

## 2. Localize the Stakes ("Why Here, Why Now, Why Us?")

Global tech trends ("open source", "agents", "devtools") lose to local pain unless anchored to **people in the room**:
- **University / Engineering School Juries:** Care about *real learning vs AI copy-pasting (anti-vibe-coding)*, *employability / global proof-of-work*, and *research/engineering rigor*.
- **Innovation Hub / Startup CTO Juries:** Care about *onboarding juniors faster without breaking production*, *code quality*, and *immediate practical adoption on their own private/team repos*.
- **Theme / Organizer Juries (e.g., Codex Harness):** Care about *authentic harness engineering*—scoped permissions, deterministic shell feedback loops, anti-reward-hacking locks, and building the project itself with a clean harness.

---

## 3. Craft the Sticky Pitch (`SUCCESs` Framework)

- **S — Simple (Commander's Intent):** One unforgettable 1-sentence definition.
- **U — Unexpected (Pattern Break):** Violate an assumption ("Most AI coding tools help students generate code faster. Ours **locks the PR button** so they *can't* push code until tests pass and they prove they understand it.").
- **C — Concrete:** Name one real person, one real repo, one real `409 Locked` error on screen.
- **C — Credible (Testable Live):** Let a judge pick a public GitHub repo live on stage, and show your own repo's `npm run verify` harness passing `28/28` tests.
- **E — Emotional:** Pride of a regional student competing globally with verified proof-of-skill—and relief of a professor/CTO seeing AI used to *teach* discipline instead of slop.
- **S — Story:** Tell the 90-second story of one student going from intimidated by a 50,000-line codebase to a verified, understood Pull Request.

---

## 4. The 5-Minute Stage Run-of-Show

- **0:00 – 0:40 | The Local Hook & Pattern Break:** Name the local pain in the room + the unexpected twist.
- **0:40 – 3:10 | The Live Bulletproof Demo (75% of energy):**
  1. Live repo scan (judge-picked or 1-click fallback if venue Wi-Fi drops!).
  2. Show **Stage 1 (Red):** Failing test written *first* and **mechanically locked**.
  3. Show **Anti-Cheat Moment:** Try to edit the locked test file → harness blocks with `409`!
  4. Show **Stage 2 → 3 (Green → Verified):** Checks turn green, **but PR Padlock is STILL locked** until the 2-question **Comprehension Check** is answered → Padlock clicks open → **Verification Receipt** generated!
- **3:10 – 4:15 | Under the Hood (Harness Engineering Proof):** Show the 4-role isolated agent architecture (`Scout → Red Tester → Green Solver → Coach`) + meta-proof that you built OpenDesk itself using `AGENTS.md`, `arch-lint`, and `doc-garden`.
- **4:15 – 5:00 | Why It Matters Beyond Sunday:** Student employability portfolio + university lab / local startup onboarding tool.
