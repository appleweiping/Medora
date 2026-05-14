"use server";

import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { revalidatePath } from "next/cache";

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

  if (!existsSync(tsxCli)) {
    throw new Error(`Unable to locate tsx CLI at ${tsxCli}. Run npm install first.`);
  }

  if (!existsSync(scriptPath)) {
    throw new Error(`Unable to locate MVP command script at ${scriptPath}.`);
  }

  await new Promise<void>((resolvePromise, reject) => {
    const child = spawn(process.execPath, [tsxCli, scriptPath], {
      cwd: repoRoot,
      env: process.env,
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
