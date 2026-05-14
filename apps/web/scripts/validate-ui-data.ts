import { getMvpValidationData } from "../src/server/health-record.js";

async function main() {
  const data = await getMvpValidationData();

  assert(data !== null, "A seeded patient must be available.");
  assert(data.documentCount > 0, "Seeded patient must have documents.");
  assert(data.timelineCount > 0, "Seeded patient must have timeline events.");
  assert(data.insightCount > 0, "Seeded patient must have displayable insights.");
  assert(data.doctorSummaryCount > 0, "Seeded patient must have a doctor summary.");

  console.log(
    JSON.stringify(
      {
        ok: true,
        ...data,
      },
      null,
      2
    )
  );
}

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
