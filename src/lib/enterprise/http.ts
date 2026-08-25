import { NextResponse } from "next/server";
import { checkEnterpriseRateLimit } from "@/lib/enterprise/rate-limit";
import { readEnterpriseRequestContext } from "@/lib/enterprise/request-context";
import {
  submitEnterpriseApplication,
  type EnterpriseServiceResult,
} from "@/lib/enterprise/service";
import type {
  ApplicationKind,
  EnterpriseRequestContext,
  EnterpriseSubmissionMode,
} from "@/lib/enterprise/types";

const MAX_BODY_BYTES = 32 * 1024;

interface EnterpriseRateLimitBoundaryResult {
  allowed: boolean;
  retryAfter?: number;
  unavailable?: boolean;
}

export interface EnterpriseHttpDependencies {
  rateLimit: (request: Request) => Promise<EnterpriseRateLimitBoundaryResult>;
  submit: (
    rawInput: unknown,
    submittedVia: EnterpriseSubmissionMode,
    context: EnterpriseRequestContext,
    applicationKind?: ApplicationKind,
  ) => Promise<EnterpriseServiceResult>;
}

const DEFAULT_DEPENDENCIES: EnterpriseHttpDependencies = {
  rateLimit: checkEnterpriseRateLimit,
  submit: (rawInput, submittedVia, context, applicationKind = "enterprise") =>
    submitEnterpriseApplication(
      rawInput,
      submittedVia,
      context,
      undefined,
      applicationKind,
    ),
};

class EnterpriseHttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function readBoundedBody(request: Request): Promise<string> {
  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    const parsedLength = Number(contentLength);
    if (Number.isFinite(parsedLength) && parsedLength > MAX_BODY_BYTES) {
      throw new EnterpriseHttpError(413, "Request body is too large.");
    }
  }

  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let text = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw new EnterpriseHttpError(413, "Request body is too large.");
    }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();
  return text;
}

async function readJson(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.startsWith("application/json")) {
    throw new EnterpriseHttpError(415, "Content-Type must be application/json.");
  }
  const text = await readBoundedBody(request);
  if (!text) throw new EnterpriseHttpError(400, "Invalid JSON.");
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new EnterpriseHttpError(400, "Invalid JSON.");
  }
}

function retryAfter(value: number | undefined): string {
  if (!value || !Number.isFinite(value) || value < 1) return "60";
  return String(Math.min(86_400, Math.ceil(value)));
}

export async function handleEnterprisePost(
  request: Request,
  submittedVia: EnterpriseSubmissionMode,
  dependencies: EnterpriseHttpDependencies = DEFAULT_DEPENDENCIES,
): Promise<NextResponse> {
  return handleApplicationPost(request, submittedVia, "enterprise", dependencies, false);
}

export async function handleApplicationPost(
  request: Request,
  submittedVia: EnterpriseSubmissionMode,
  applicationKind: ApplicationKind,
  dependencies: EnterpriseHttpDependencies = DEFAULT_DEPENDENCIES,
  passApplicationKind = true,
): Promise<NextResponse> {
  try {
    const limit = await dependencies.rateLimit(request);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: limit.unavailable
            ? "Submission protection is temporarily unavailable."
            : "Too many submissions. Please try again later.",
        },
        {
          status: limit.unavailable ? 503 : 429,
          headers: { "Retry-After": retryAfter(limit.retryAfter) },
        },
      );
    }

    const body = await readJson(request);
    const context = readEnterpriseRequestContext(request);
    const result = passApplicationKind
      ? await dependencies.submit(body, submittedVia, context, applicationKind)
      : await dependencies.submit(body, submittedVia, context);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    if (result.spam) {
      return NextResponse.json({ status: result.status }, { status: 202 });
    }

    const response = { id: result.id, status: result.status };
    return NextResponse.json(
      submittedVia === "legacy" ? { success: true, ...response } : response,
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof EnterpriseHttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Failed to submit application." },
      { status: 500 },
    );
  }
}
