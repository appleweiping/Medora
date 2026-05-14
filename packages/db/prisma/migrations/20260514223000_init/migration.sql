-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "PatientProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "dateOfBirth" DATETIME,
    "age" INTEGER,
    "sex" TEXT,
    "state" TEXT NOT NULL,
    "primaryHealthGoal" TEXT,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "archivedAt" DATETIME,
    CONSTRAINT "PatientProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Condition" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT,
    "status" TEXT NOT NULL,
    "confirmationStatus" TEXT NOT NULL,
    "confidence" REAL,
    "sourceDocumentId" TEXT,
    "sourceAgentRunId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Condition_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Medication" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT,
    "dose" TEXT,
    "unit" TEXT,
    "frequency" TEXT,
    "route" TEXT,
    "startDate" DATETIME,
    "endDate" DATETIME,
    "status" TEXT NOT NULL,
    "confirmationStatus" TEXT NOT NULL,
    "confidence" REAL,
    "sourceDocumentId" TEXT,
    "sourceAgentRunId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Medication_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Allergy" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "substance" TEXT NOT NULL,
    "reaction" TEXT,
    "severity" TEXT,
    "confirmationStatus" TEXT NOT NULL,
    "sourceDocumentId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Allergy_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FileObject" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "originalFilename" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "storageProvider" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "checksum" TEXT,
    "state" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "deletedAt" DATETIME,
    CONSTRAINT "FileObject_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "HealthDocument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "fileObjectId" TEXT,
    "type" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "title" TEXT,
    "state" TEXT NOT NULL,
    "documentDate" DATETIME,
    "dateRangeStart" DATETIME,
    "dateRangeEnd" DATETIME,
    "language" TEXT,
    "summary" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "archivedAt" DATETIME,
    "deletedAt" DATETIME,
    CONSTRAINT "HealthDocument_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "HealthDocument_fileObjectId_fkey" FOREIGN KEY ("fileObjectId") REFERENCES "FileObject" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "HealthDocumentExtraction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "documentId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "agentRunId" TEXT,
    "status" TEXT NOT NULL,
    "schemaVersion" TEXT NOT NULL,
    "extractedJson" TEXT NOT NULL,
    "confidence" REAL NOT NULL,
    "warningsJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "HealthDocumentExtraction_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "HealthDocument" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "HealthDocumentExtraction_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "HealthDocumentExtraction_agentRunId_fkey" FOREIGN KEY ("agentRunId") REFERENCES "AgentRun" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ExtractedFact" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "documentId" TEXT,
    "agentRunId" TEXT,
    "factType" TEXT NOT NULL,
    "rawText" TEXT,
    "normalizedValueJson" TEXT NOT NULL,
    "confidence" REAL NOT NULL,
    "confirmationStatus" TEXT NOT NULL,
    "reviewedAt" DATETIME,
    "reviewedByUserId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ExtractedFact_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ExtractedFact_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "HealthDocument" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "ExtractedFact_agentRunId_fkey" FOREIGN KEY ("agentRunId") REFERENCES "AgentRun" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "ExtractedFact_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "HealthMetric" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "metricType" TEXT NOT NULL,
    "value" REAL NOT NULL,
    "unit" TEXT NOT NULL,
    "measuredAt" DATETIME,
    "dateRangeStart" DATETIME,
    "dateRangeEnd" DATETIME,
    "sourceDocumentId" TEXT,
    "sourceAgentRunId" TEXT,
    "confidence" REAL,
    "confirmationStatus" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "HealthMetric_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "GlucoseReading" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "value" REAL NOT NULL,
    "unit" TEXT NOT NULL,
    "measuredAt" DATETIME NOT NULL,
    "readingType" TEXT NOT NULL,
    "context" TEXT,
    "sourceDocumentId" TEXT,
    "sourceAgentRunId" TEXT,
    "confidence" REAL,
    "confirmationStatus" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "GlucoseReading_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SymptomEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "severity" TEXT,
    "startedAt" DATETIME,
    "endedAt" DATETIME,
    "note" TEXT,
    "sourceDocumentId" TEXT,
    "sourceAgentRunId" TEXT,
    "confirmationStatus" TEXT NOT NULL,
    "confidence" REAL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SymptomEntry_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TimelineEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "occurredAt" DATETIME NOT NULL,
    "state" TEXT NOT NULL,
    "sourceType" TEXT,
    "sourceId" TEXT,
    "metadataJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "TimelineEvent_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Insight" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "agentRunId" TEXT,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "detailsJson" TEXT,
    "severity" TEXT NOT NULL,
    "confidence" REAL NOT NULL,
    "state" TEXT NOT NULL,
    "safetyStatus" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "expiresAt" DATETIME,
    "supersededByInsightId" TEXT,
    CONSTRAINT "Insight_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Insight_agentRunId_fkey" FOREIGN KEY ("agentRunId") REFERENCES "AgentRun" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Insight_supersededByInsightId_fkey" FOREIGN KEY ("supersededByInsightId") REFERENCES "Insight" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DoctorSummary" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "agentRunId" TEXT,
    "title" TEXT NOT NULL,
    "purpose" TEXT,
    "specialty" TEXT,
    "dateRangeStart" DATETIME,
    "dateRangeEnd" DATETIME,
    "state" TEXT NOT NULL,
    "safetyStatus" TEXT NOT NULL,
    "summaryJson" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "approvedAt" DATETIME,
    "exportedAt" DATETIME,
    "sharedAt" DATETIME,
    CONSTRAINT "DoctorSummary_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DoctorSummary_agentRunId_fkey" FOREIGN KEY ("agentRunId") REFERENCES "AgentRun" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Task" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "sourceInsightId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "dueAt" DATETIME,
    "state" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "completedAt" DATETIME,
    CONSTRAINT "Task_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Task_sourceInsightId_fkey" FOREIGN KEY ("sourceInsightId") REFERENCES "Insight" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AgentRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "workflowName" TEXT NOT NULL,
    "workflowVersion" TEXT,
    "promptVersion" TEXT,
    "state" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "modelProvider" TEXT,
    "modelName" TEXT,
    "inputJson" TEXT NOT NULL,
    "outputJson" TEXT,
    "inputHash" TEXT,
    "safetyStatus" TEXT,
    "errorMessage" TEXT,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AgentRun_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AgentStep" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "agentRunId" TEXT NOT NULL,
    "stepName" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "inputJson" TEXT,
    "outputJson" TEXT,
    "errorMessage" TEXT,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AgentStep_agentRunId_fkey" FOREIGN KEY ("agentRunId") REFERENCES "AgentRun" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SourceReference" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "agentRunId" TEXT,
    "outputType" TEXT NOT NULL,
    "outputId" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "quote" TEXT,
    "metadataJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SourceReference_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SourceReference_agentRunId_fkey" FOREIGN KEY ("agentRunId") REFERENCES "AgentRun" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SafetyReview" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "agentRunId" TEXT,
    "reviewedOutputType" TEXT NOT NULL,
    "reviewedOutputId" TEXT,
    "status" TEXT NOT NULL,
    "flagsJson" TEXT NOT NULL,
    "reasonsJson" TEXT NOT NULL,
    "originalOutputJson" TEXT,
    "rewrittenOutputJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SafetyReview_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SafetyReview_agentRunId_fkey" FOREIGN KEY ("agentRunId") REFERENCES "AgentRun" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "UserFeedback" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "feedbackTargetType" TEXT NOT NULL,
    "feedbackTargetId" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "comment" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "UserFeedback_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "UserFeedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "PatientProfile_userId_idx" ON "PatientProfile"("userId");

-- CreateIndex
CREATE INDEX "PatientProfile_state_idx" ON "PatientProfile"("state");

-- CreateIndex
CREATE INDEX "Condition_patientId_status_idx" ON "Condition"("patientId", "status");

-- CreateIndex
CREATE INDEX "Condition_sourceDocumentId_idx" ON "Condition"("sourceDocumentId");

-- CreateIndex
CREATE INDEX "Condition_sourceAgentRunId_idx" ON "Condition"("sourceAgentRunId");

-- CreateIndex
CREATE INDEX "Medication_patientId_status_idx" ON "Medication"("patientId", "status");

-- CreateIndex
CREATE INDEX "Medication_sourceDocumentId_idx" ON "Medication"("sourceDocumentId");

-- CreateIndex
CREATE INDEX "Medication_sourceAgentRunId_idx" ON "Medication"("sourceAgentRunId");

-- CreateIndex
CREATE INDEX "Allergy_patientId_idx" ON "Allergy"("patientId");

-- CreateIndex
CREATE INDEX "Allergy_sourceDocumentId_idx" ON "Allergy"("sourceDocumentId");

-- CreateIndex
CREATE INDEX "FileObject_patientId_idx" ON "FileObject"("patientId");

-- CreateIndex
CREATE INDEX "FileObject_state_idx" ON "FileObject"("state");

-- CreateIndex
CREATE INDEX "HealthDocument_patientId_idx" ON "HealthDocument"("patientId");

-- CreateIndex
CREATE INDEX "HealthDocument_state_idx" ON "HealthDocument"("state");

-- CreateIndex
CREATE INDEX "HealthDocument_type_idx" ON "HealthDocument"("type");

-- CreateIndex
CREATE INDEX "HealthDocument_fileObjectId_idx" ON "HealthDocument"("fileObjectId");

-- CreateIndex
CREATE INDEX "HealthDocumentExtraction_documentId_idx" ON "HealthDocumentExtraction"("documentId");

-- CreateIndex
CREATE INDEX "HealthDocumentExtraction_patientId_idx" ON "HealthDocumentExtraction"("patientId");

-- CreateIndex
CREATE INDEX "HealthDocumentExtraction_agentRunId_idx" ON "HealthDocumentExtraction"("agentRunId");

-- CreateIndex
CREATE INDEX "HealthDocumentExtraction_status_idx" ON "HealthDocumentExtraction"("status");

-- CreateIndex
CREATE INDEX "ExtractedFact_patientId_idx" ON "ExtractedFact"("patientId");

-- CreateIndex
CREATE INDEX "ExtractedFact_documentId_idx" ON "ExtractedFact"("documentId");

-- CreateIndex
CREATE INDEX "ExtractedFact_agentRunId_idx" ON "ExtractedFact"("agentRunId");

-- CreateIndex
CREATE INDEX "ExtractedFact_factType_idx" ON "ExtractedFact"("factType");

-- CreateIndex
CREATE INDEX "ExtractedFact_confirmationStatus_idx" ON "ExtractedFact"("confirmationStatus");

-- CreateIndex
CREATE INDEX "HealthMetric_patientId_metricType_measuredAt_idx" ON "HealthMetric"("patientId", "metricType", "measuredAt");

-- CreateIndex
CREATE INDEX "HealthMetric_sourceDocumentId_idx" ON "HealthMetric"("sourceDocumentId");

-- CreateIndex
CREATE INDEX "HealthMetric_sourceAgentRunId_idx" ON "HealthMetric"("sourceAgentRunId");

-- CreateIndex
CREATE INDEX "GlucoseReading_patientId_measuredAt_idx" ON "GlucoseReading"("patientId", "measuredAt");

-- CreateIndex
CREATE INDEX "GlucoseReading_sourceDocumentId_idx" ON "GlucoseReading"("sourceDocumentId");

-- CreateIndex
CREATE INDEX "GlucoseReading_sourceAgentRunId_idx" ON "GlucoseReading"("sourceAgentRunId");

-- CreateIndex
CREATE INDEX "SymptomEntry_patientId_idx" ON "SymptomEntry"("patientId");

-- CreateIndex
CREATE INDEX "SymptomEntry_sourceDocumentId_idx" ON "SymptomEntry"("sourceDocumentId");

-- CreateIndex
CREATE INDEX "SymptomEntry_sourceAgentRunId_idx" ON "SymptomEntry"("sourceAgentRunId");

-- CreateIndex
CREATE INDEX "TimelineEvent_patientId_occurredAt_idx" ON "TimelineEvent"("patientId", "occurredAt");

-- CreateIndex
CREATE INDEX "TimelineEvent_eventType_idx" ON "TimelineEvent"("eventType");

-- CreateIndex
CREATE INDEX "TimelineEvent_state_idx" ON "TimelineEvent"("state");

-- CreateIndex
CREATE INDEX "TimelineEvent_sourceType_sourceId_idx" ON "TimelineEvent"("sourceType", "sourceId");

-- CreateIndex
CREATE INDEX "Insight_patientId_state_idx" ON "Insight"("patientId", "state");

-- CreateIndex
CREATE INDEX "Insight_agentRunId_idx" ON "Insight"("agentRunId");

-- CreateIndex
CREATE INDEX "Insight_category_idx" ON "Insight"("category");

-- CreateIndex
CREATE INDEX "Insight_safetyStatus_idx" ON "Insight"("safetyStatus");

-- CreateIndex
CREATE INDEX "DoctorSummary_patientId_state_idx" ON "DoctorSummary"("patientId", "state");

-- CreateIndex
CREATE INDEX "DoctorSummary_agentRunId_idx" ON "DoctorSummary"("agentRunId");

-- CreateIndex
CREATE INDEX "DoctorSummary_safetyStatus_idx" ON "DoctorSummary"("safetyStatus");

-- CreateIndex
CREATE INDEX "Task_patientId_state_idx" ON "Task"("patientId", "state");

-- CreateIndex
CREATE INDEX "Task_sourceInsightId_idx" ON "Task"("sourceInsightId");

-- CreateIndex
CREATE INDEX "AgentRun_patientId_workflowName_idx" ON "AgentRun"("patientId", "workflowName");

-- CreateIndex
CREATE INDEX "AgentRun_state_idx" ON "AgentRun"("state");

-- CreateIndex
CREATE INDEX "AgentRun_safetyStatus_idx" ON "AgentRun"("safetyStatus");

-- CreateIndex
CREATE INDEX "AgentStep_agentRunId_idx" ON "AgentStep"("agentRunId");

-- CreateIndex
CREATE INDEX "AgentStep_stepName_idx" ON "AgentStep"("stepName");

-- CreateIndex
CREATE INDEX "AgentStep_state_idx" ON "AgentStep"("state");

-- CreateIndex
CREATE INDEX "SourceReference_patientId_idx" ON "SourceReference"("patientId");

-- CreateIndex
CREATE INDEX "SourceReference_agentRunId_idx" ON "SourceReference"("agentRunId");

-- CreateIndex
CREATE INDEX "SourceReference_outputType_outputId_idx" ON "SourceReference"("outputType", "outputId");

-- CreateIndex
CREATE INDEX "SourceReference_sourceType_sourceId_idx" ON "SourceReference"("sourceType", "sourceId");

-- CreateIndex
CREATE INDEX "SafetyReview_patientId_idx" ON "SafetyReview"("patientId");

-- CreateIndex
CREATE INDEX "SafetyReview_agentRunId_idx" ON "SafetyReview"("agentRunId");

-- CreateIndex
CREATE INDEX "SafetyReview_reviewedOutputType_reviewedOutputId_idx" ON "SafetyReview"("reviewedOutputType", "reviewedOutputId");

-- CreateIndex
CREATE INDEX "SafetyReview_status_idx" ON "SafetyReview"("status");

-- CreateIndex
CREATE INDEX "UserFeedback_patientId_idx" ON "UserFeedback"("patientId");

-- CreateIndex
CREATE INDEX "UserFeedback_userId_idx" ON "UserFeedback"("userId");

-- CreateIndex
CREATE INDEX "UserFeedback_feedbackTargetType_feedbackTargetId_idx" ON "UserFeedback"("feedbackTargetType", "feedbackTargetId");

-- CreateIndex
CREATE INDEX "UserFeedback_state_idx" ON "UserFeedback"("state");

