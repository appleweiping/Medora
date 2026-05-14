"use server";

import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FeedbackTargetType, UserFeedbackState } from "@medora/core";
import { prisma } from "../../../../packages/db/client/index";
import { UserFeedbackService } from "../../../../packages/db/services/user-feedback-service";
import {
  clearAlphaSessionCookies,
  getCurrentAlphaSession,
  signInAlphaUser,
} from "./alpha-auth";
import { deleteCurrentHealthRecord, getCurrentPatient } from "./health-record";

type MvpCommand =
  | {
      command: "processInboxTextNote";
      input: {
        title: string;
        text: string;
        locale: "en" | "zh";
      };
    }
  | {
      command: "generateOrRefreshDoctorSummary";
      input: {
        locale: "en" | "zh";
      };
    }
  | {
      command: "confirmExtractedFact";
      input: {
        factId: string;
      };
    }
  | {
      command: "rejectExtractedFact";
      input: {
        factId: string;
      };
    }
  | {
      command: "correctExtractedFact";
      input: {
        factId: string;
        correctedText: string;
      };
    };

export async function createTextNoteAction(formData: FormData) {
  const title = getFormString(formData, "title");
  const text = getFormString(formData, "text");

  await runMvpCommand({
    command: "processInboxTextNote",
    input: {
      title,
      text,
      locale: "en",
    },
  });

  revalidateMvpPages();
}

export async function enterAlphaAccessAction(formData: FormData) {
  await signInAlphaUser({
    email: getRequiredFormString(formData, "email"),
    name: getFormString(formData, "name") || undefined,
    accessCode: getRequiredFormString(formData, "accessCode"),
  });

  redirect("/onboarding");
}

export async function signOutAlphaAccessAction() {
  await clearAlphaSessionCookies();
  redirect("/alpha-access");
}

export async function generateDoctorSummaryAction() {
  await runMvpCommand({
    command: "generateOrRefreshDoctorSummary",
    input: { locale: "en" },
  });
  revalidateMvpPages();
}

export async function confirmExtractedFactAction(formData: FormData) {
  await runMvpCommand({
    command: "confirmExtractedFact",
    input: { factId: getRequiredFormString(formData, "factId") },
  });
  revalidateMvpPages();
}

export async function rejectExtractedFactAction(formData: FormData) {
  await runMvpCommand({
    command: "rejectExtractedFact",
    input: { factId: getRequiredFormString(formData, "factId") },
  });
  revalidateMvpPages();
}

export async function correctExtractedFactAction(formData: FormData) {
  await runMvpCommand({
    command: "correctExtractedFact",
    input: {
      factId: getRequiredFormString(formData, "factId"),
      correctedText: getRequiredFormString(formData, "correctedText"),
    },
  });
  revalidateMvpPages();
}

export async function submitFeedbackAction(formData: FormData) {
  const patient = await getCurrentPatient();

  if (!patient) {
    throw new Error("No patient profile is available for feedback.");
  }

  const targetType = getRequiredFeedbackTargetType(formData);
  const state = getRequiredFeedbackState(formData);

  await new UserFeedbackService(prisma).create({
    patientId: patient.id,
    userId: patient.userId,
    feedbackTargetType: targetType,
    feedbackTargetId: getRequiredFormString(formData, "targetId"),
    state,
    comment: getFormString(formData, "comment") || undefined,
  });

  revalidateMvpPages();
}

export async function deleteCurrentUserDataAction(formData: FormData) {
  const confirmation = getRequiredFormString(formData, "confirmation");

  if (confirmation !== "DELETE MY MEDORA DATA") {
    throw new Error("Deletion confirmation text did not match.");
  }

  await deleteCurrentHealthRecord();
  await clearAlphaSessionCookies();
  revalidateMvpPages();
  revalidatePath("/settings");
  redirect("/alpha-access?deleted=1");
}

function revalidateMvpPages(): void {
  revalidatePath("/inbox");
  revalidatePath("/timeline");
  revalidatePath("/insights");
  revalidatePath("/doctor-summary");
  revalidatePath("/profile");
}

async function runMvpCommand(command: MvpCommand): Promise<void> {
  const repoRoot = findRepoRoot(process.cwd());
  const tsxCli = join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");
  const scriptPath = join(repoRoot, "apps", "web", "scripts", "run-mvp-command.ts");
  const session = await getCurrentAlphaSession();

  if (!existsSync(tsxCli)) {
    throw new Error(`Unable to locate tsx CLI at ${tsxCli}. Run npm install first.`);
  }

  if (!existsSync(scriptPath)) {
    throw new Error(`Unable to locate MVP command script at ${scriptPath}.`);
  }

  await new Promise<void>((resolvePromise, reject) => {
    const child = spawn(process.execPath, [tsxCli, scriptPath], {
      cwd: repoRoot,
      env: {
        ...process.env,
        ...(session?.user.email
          ? { MEDORA_ALPHA_USER_EMAIL: session.user.email }
          : {}),
      },
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    });
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];

    child.stdout.on("data", (chunk: Buffer) => stdout.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => stderr.push(chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolvePromise();
        return;
      }

      reject(
        new Error(
          [
            `MVP command failed with exit code ${code}.`,
            Buffer.concat(stderr).toString("utf8"),
            Buffer.concat(stdout).toString("utf8"),
          ]
            .filter(Boolean)
            .join("\n")
        )
      );
    });

    child.stdin.end(JSON.stringify(command));
  });
}

function findRepoRoot(startPath: string): string {
  let current = resolve(startPath);

  while (true) {
    const packageJsonPath = join(current, "package.json");

    if (existsSync(packageJsonPath)) {
      const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8")) as {
        workspaces?: unknown;
      };

      if (Array.isArray(packageJson.workspaces)) {
        return current;
      }
    }

    const parent = dirname(current);
    if (parent === current) {
      throw new Error(`Unable to find Medora repo root from ${startPath}.`);
    }

    current = parent;
  }
}

function getFormString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function getRequiredFormString(formData: FormData, key: string): string {
  const value = getFormString(formData, key);

  if (!value) {
    throw new Error(`${key} is required.`);
  }

  return value;
}

function getRequiredFeedbackTargetType(formData: FormData): FeedbackTargetType {
  const value = getRequiredFormString(formData, "targetType");
  const allowed = [
    "insight",
    "doctor_summary",
    "extracted_fact",
    "health_document_extraction",
    "health_metric",
  ] as const;

  if (!(allowed as readonly string[]).includes(value)) {
    throw new Error(`Unsupported feedback target type: ${value}`);
  }

  return value as FeedbackTargetType;
}

function getRequiredFeedbackState(formData: FormData): UserFeedbackState {
  const value = getRequiredFormString(formData, "state");
  const allowed = [
    "helpful",
    "not_helpful",
    "incorrect",
    "unsafe",
    "needs_more_context",
    "reported",
  ] as const;

  if (!(allowed as readonly string[]).includes(value)) {
    throw new Error(`Unsupported feedback state: ${value}`);
  }

  return value as UserFeedbackState;
}
