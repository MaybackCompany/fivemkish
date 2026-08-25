import type { AudiencePath } from "@/lib/audience-path";
import {
  enterpriseApplicationHref,
} from "@/lib/checkout-destinations";

const ANSWER_VALUES = {
  role: ["owner", "developer", "seller"],
  stage: ["idea", "building", "broken", "scale"],
  framework: ["esx", "qbcore", "qbox", "unsure"],
  blocker: ["crashes", "direction", "money", "perf", "growth"],
  support: ["self", "guidance", "implementation", "compare"],
  goal: ["launch", "fix", "earn", "grow", "learn"],
} as const;

export type CheckupQuestionId = keyof typeof ANSWER_VALUES;
export type CheckupAnswerValue<K extends CheckupQuestionId> = (typeof ANSWER_VALUES)[K][number];
export type CheckupAnswers = { [K in CheckupQuestionId]: CheckupAnswerValue<K> };
export type CheckupRoute = "membership" | "vip" | "enterprise" | "compare";
export type CheckupReasonKey =
  | `support.${CheckupAnswers["support"]}`
  | `stage.${CheckupAnswers["stage"]}`
  | `blocker.${CheckupAnswers["blocker"]}`;

export const CHECKUP_QUESTIONS = (Object.keys(ANSWER_VALUES) as CheckupQuestionId[]).map((id) => ({
  id,
  choices: ANSWER_VALUES[id],
}));

export interface CheckupResult {
  route: CheckupRoute;
  audiencePath: AudiencePath;
  destination: string;
  reasonKeys: readonly CheckupReasonKey[];
  showSampleAudit: boolean;
}

function routeForSupport(support: CheckupAnswers["support"]): CheckupRoute {
  if (support === "self") return "membership";
  if (support === "guidance") return "vip";
  if (support === "implementation") return "enterprise";
  return "compare";
}

function audienceFor(answers: CheckupAnswers): AudiencePath {
  if (answers.role === "developer") return "developer";
  if (answers.role === "seller") return "tebex_seller";
  if (answers.stage === "broken" || answers.stage === "scale") return "existing_server";
  return "server_owner";
}

function destinationFor(route: CheckupRoute, audiencePath: AudiencePath): string {
  if (route === "enterprise") return enterpriseApplicationHref(audiencePath, "checkup");
  const params = new URLSearchParams({ path: audiencePath, source: "checkup" });
  return route === "compare" ? `/plans?${params}` : `/plans/${route}?${params}`;
}

export function resolveCheckupResult(answers: CheckupAnswers): CheckupResult {
  const route = routeForSupport(answers.support);
  const audiencePath = audienceFor(answers);
  return {
    route,
    audiencePath,
    destination: destinationFor(route, audiencePath),
    reasonKeys: [
      `support.${answers.support}`,
      `stage.${answers.stage}`,
      `blocker.${answers.blocker}`,
    ],
    showSampleAudit:
      answers.stage === "broken" || answers.blocker === "crashes" || answers.blocker === "perf",
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseCheckupAnswers(value: unknown): CheckupAnswers | null {
  if (!isRecord(value)) return null;
  const answers: Partial<Record<CheckupQuestionId, string>> = {};
  for (const id of Object.keys(ANSWER_VALUES) as CheckupQuestionId[]) {
    const answer = value[id];
    if (typeof answer !== "string" || !(ANSWER_VALUES[id] as readonly string[]).includes(answer)) {
      return null;
    }
    answers[id] = answer;
  }
  return answers as CheckupAnswers;
}
