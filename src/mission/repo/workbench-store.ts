import type { MissionWorkbenchSession } from "@/mission/types";

interface WorkbenchGlobalState {
  sessions: Map<string, MissionWorkbenchSession>;
  testCommands: Map<string, string>;
}

const GLOBAL_WORKBENCH_STORE_KEY = "__opendesk_workbench_store_v1__";

function getStoreState(): WorkbenchGlobalState {
  const globalObj = globalThis as typeof globalThis & {
    [GLOBAL_WORKBENCH_STORE_KEY]?: WorkbenchGlobalState;
  };
  if (!globalObj[GLOBAL_WORKBENCH_STORE_KEY]) {
    globalObj[GLOBAL_WORKBENCH_STORE_KEY] = {
      sessions: new Map<string, MissionWorkbenchSession>(),
      testCommands: new Map<string, string>(),
    };
  }
  return globalObj[GLOBAL_WORKBENCH_STORE_KEY];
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

export function getSession(id: string): MissionWorkbenchSession | undefined {
  const found = getStoreState().sessions.get(id);
  return found ? cloneSession(found) : undefined;
}

export function saveSession(
  session: MissionWorkbenchSession,
): MissionWorkbenchSession {
  const cloned = cloneSession(session);
  getStoreState().sessions.set(cloned.id, cloned);
  return cloneSession(cloned);
}

export function getSessionTestCommand(id: string): string | undefined {
  return getStoreState().testCommands.get(id);
}

export function saveSessionTestCommand(id: string, command: string): void {
  getStoreState().testCommands.set(id, command);
}
