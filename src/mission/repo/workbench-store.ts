import { readJsonFile, writeJsonFile } from "@/lib/json-store";
import type { MissionWorkbenchSession } from "@/mission/types";

interface PersistedWorkbenchState {
  sessions: Record<string, MissionWorkbenchSession>;
  testCommands: Record<string, string>;
}

const WORKBENCH_SESSIONS_FILE = "workbench-sessions.json";

function readStoreState(): PersistedWorkbenchState {
  const stored = readJsonFile<Partial<PersistedWorkbenchState> | null>(
    WORKBENCH_SESSIONS_FILE,
    null,
  );
  return {
    sessions:
      stored?.sessions && typeof stored.sessions === "object"
        ? stored.sessions
        : {},
    testCommands:
      stored?.testCommands && typeof stored.testCommands === "object"
        ? stored.testCommands
        : {},
  };
}

function writeStoreState(state: PersistedWorkbenchState): void {
  writeJsonFile(WORKBENCH_SESSIONS_FILE, state);
}

function cloneSession(session: MissionWorkbenchSession): MissionWorkbenchSession {
  return {
    ...session,
    greenAttempts: session.greenAttempts.map((attempt) => ({
      ...attempt,
      checks: attempt.checks.map((check) => ({ ...check })),
    })),
    gates: { ...session.gates },
    comprehensionQuestions: session.comprehensionQuestions.map((question) => ({
      ...question,
      options: [...question.options],
    })),
    comprehensionAnswers: { ...session.comprehensionAnswers },
    receipt: {
      ...session.receipt,
      filesChanged: [...session.receipt.filesChanged],
      commandsPassed: [...session.receipt.commandsPassed],
    },
  };
}

export function listWorkbenchSessions(): MissionWorkbenchSession[] {
  return Object.values(readStoreState().sessions).map(cloneSession);
}

export function getSession(id: string): MissionWorkbenchSession | undefined {
  const found = readStoreState().sessions[id];
  return found ? cloneSession(found) : undefined;
}

export function saveSession(
  session: MissionWorkbenchSession,
): MissionWorkbenchSession {
  const state = readStoreState();
  const cloned = cloneSession(session);
  state.sessions[cloned.id] = cloned;
  writeStoreState(state);
  return cloneSession(cloned);
}

export function getSessionTestCommand(id: string): string | undefined {
  return readStoreState().testCommands[id];
}

export function saveSessionTestCommand(id: string, command: string): void {
  const state = readStoreState();
  state.testCommands[id] = command;
  writeStoreState(state);
}
