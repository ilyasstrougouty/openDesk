import { readJsonFile, writeJsonFile } from "@/lib/json-store";
import type { Mission } from "@/mission/types";

const MISSIONS_FILE = "missions.json";

const SEEDED_MISSIONS: readonly Mission[] = [
  // 1 in_progress mission
  {
    id: "mission-opendesk-42",
    deskId: "desk-opendesk-ai-engineer",
    repoFullName: "ilyasstrougouty/openDesk",
    roleTitle: "AI Engineer",
    issueNumber: 42,
    title: "Fix eval runner #42",
    difficulty: "Medium",
    blastRadiusFiles: [
      "src/harness/runtime/eval-runner.ts",
      "src/harness/service/verdict-parser.ts",
      "tests/harness/eval-runner.test.ts",
    ],
    stage: "green",
    checksPassed: 2,
    checksTotal: 4,
    status: "in_progress",
    updatedAt: "2026-04-12T10:15:00.000Z",
  },
  // 3 completed missions across roles
  {
    id: "mission-opendesk-39",
    deskId: "desk-opendesk-ai-engineer",
    repoFullName: "ilyasstrougouty/openDesk",
    roleTitle: "AI Engineer",
    issueNumber: 39,
    title: "Stabilize sandbox timeout retries in Codex runner",
    difficulty: "Medium",
    blastRadiusFiles: [
      "src/harness/runtime/codex-runner.ts",
      "tests/harness/codex-runner.test.ts",
    ],
    stage: "verified",
    checksPassed: 4,
    checksTotal: 4,
    status: "completed",
    updatedAt: "2026-04-10T16:40:00.000Z",
  },
  {
    id: "mission-transformers-31820",
    deskId: "desk-transformers-data-scientist",
    repoFullName: "huggingface/transformers",
    roleTitle: "Data Scientist",
    issueNumber: 31820,
    title: "Fix batch padding mask in Whisper feature extractor",
    difficulty: "Hard",
    blastRadiusFiles: [
      "src/transformers/models/whisper/feature_extraction_whisper.py",
      "tests/models/whisper/test_feature_extraction_whisper.py",
    ],
    stage: "verified",
    checksPassed: 6,
    checksTotal: 6,
    status: "completed",
    updatedAt: "2026-04-08T19:05:00.000Z",
  },
  {
    id: "mission-opendesk-21",
    deskId: "desk-opendesk-ai-engineer",
    repoFullName: "ilyasstrougouty/openDesk",
    roleTitle: "Frontend",
    issueNumber: 21,
    title: "Eliminate layout shift on Desk role selector cards",
    difficulty: "Easy",
    blastRadiusFiles: [
      "src/desk/ui/role-selector.tsx",
      "tests/desk/role-selector.test.ts",
    ],
    stage: "verified",
    checksPassed: 3,
    checksTotal: 3,
    status: "completed",
    updatedAt: "2026-04-04T13:20:00.000Z",
  },
  // 3 available missions
  {
    id: "mission-opendesk-47",
    deskId: "desk-opendesk-ai-engineer",
    repoFullName: "ilyasstrougouty/openDesk",
    roleTitle: "AI Engineer",
    issueNumber: 47,
    title: "Stream Red-stage test diff annotations over SSE",
    difficulty: "Medium",
    blastRadiusFiles: [
      "src/harness/runtime/stream-events.ts",
      "src/mission/service/mission-service.ts",
    ],
    stage: "red",
    checksPassed: 0,
    checksTotal: 4,
    status: "available",
    updatedAt: "2026-04-11T08:30:00.000Z",
  },
  {
    id: "mission-transformers-31905",
    deskId: "desk-transformers-data-scientist",
    repoFullName: "huggingface/transformers",
    roleTitle: "Data Scientist",
    issueNumber: 31905,
    title: "Guard NaN gradient norms in cosine warmup scheduler",
    difficulty: "Easy",
    blastRadiusFiles: [
      "src/transformers/optimization.py",
      "tests/optimization/test_optimization.py",
    ],
    stage: "red",
    checksPassed: 0,
    checksTotal: 5,
    status: "available",
    updatedAt: "2026-04-09T11:50:00.000Z",
  },
  {
    id: "mission-transformers-31941",
    deskId: "desk-transformers-data-scientist",
    repoFullName: "huggingface/transformers",
    roleTitle: "Data Scientist",
    issueNumber: 31941,
    title: "Preserve attention_mask dtype on dynamic KV-cache export",
    difficulty: "Hard",
    blastRadiusFiles: [
      "src/transformers/cache_utils.py",
      "tests/generation/test_cache_utils.py",
    ],
    stage: "red",
    checksPassed: 0,
    checksTotal: 6,
    status: "available",
    updatedAt: "2026-04-07T15:10:00.000Z",
  },
];

function cloneMission(mission: Mission): Mission {
  return {
    ...mission,
    blastRadiusFiles: [...mission.blastRadiusFiles],
  };
}

export function readMissions(): Mission[] {
  const stored = readJsonFile<Mission[] | null>(MISSIONS_FILE, null);
  if (Array.isArray(stored)) {
    return stored.map(cloneMission);
  }
  return SEEDED_MISSIONS.map(cloneMission);
}

export function writeMissions(missions: Mission[]): Mission[] {
  const cloned = missions.map(cloneMission);
  writeJsonFile(MISSIONS_FILE, cloned);
  return cloned.map(cloneMission);
}
