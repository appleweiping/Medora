import {
  canTransition,
  HealthDocumentTransitions,
  type HealthDocumentState,
} from "@medora/core";
import type { DatabaseClient } from "@medora/db";

export function parseOptionalDate(value?: string): Date | undefined {
  if (!value) {
    return undefined;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export async function transitionHealthDocumentIfAllowed(
  db: DatabaseClient,
  documentId: string,
  nextState: HealthDocumentState
): Promise<void> {
  const document = await db.healthDocument.findUniqueOrThrow({
    where: { id: documentId },
    select: { state: true },
  });

  if (
    canTransition(
      HealthDocumentTransitions,
      document.state as HealthDocumentState,
      nextState
    )
  ) {
    await db.healthDocument.update({
      where: { id: documentId },
      data: { state: nextState },
    });
  }
}

export function stringifyJson(value: unknown): string {
  return JSON.stringify(value);
}

export function severityRank(severity: string): number {
  switch (severity) {
    case "high":
      return 3;
    case "medium":
      return 2;
    case "low":
      return 1;
    default:
      return 0;
  }
}
