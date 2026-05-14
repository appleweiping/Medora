import { buildAlphaHealthcheck } from "../observability/index.js";

const summary = await buildAlphaHealthcheck();

console.log(
  JSON.stringify(
    {
      generatedAt: summary.generatedAt,
      counts: {
        failedAgentRuns: summary.counts.failedAgentRuns,
        schemaValidationFailures: summary.counts.schemaValidationFailures,
        safetyBlocked: summary.counts.safetyBlocked,
        safetyRewritten: summary.counts.safetyRewritten,
        unsafeFeedback: summary.counts.unsafeFeedback,
        activeInsightsMissingSafetyReview:
          summary.counts.activeInsightsMissingSafetyReview,
        activeInsightsMissingSourceReference:
          summary.counts.activeInsightsMissingSourceReference,
        doctorSummariesMissingSafetyReview:
          summary.counts.doctorSummariesMissingSafetyReview,
        doctorSummariesMissingSourceReference:
          summary.counts.doctorSummariesMissingSourceReference,
      },
      samples: {
        failedAgentRuns: summary.samples.failedAgentRuns,
        schemaValidationFailures: summary.samples.schemaValidationFailures,
        safetyBlocked: summary.samples.safetyBlocked,
        safetyRewritten: summary.samples.safetyRewritten,
      },
    },
    null,
    2
  )
);
