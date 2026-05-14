-- CreateTable
CREATE TABLE "ParsingJob" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "fileObjectId" TEXT,
    "state" TEXT NOT NULL,
    "parserName" TEXT NOT NULL,
    "inputMimeType" TEXT NOT NULL,
    "extractedText" TEXT,
    "metadataJson" TEXT,
    "errorMessage" TEXT,
    "startedAt" DATETIME,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ParsingJob_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ParsingJob_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "HealthDocument" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ParsingJob_fileObjectId_fkey" FOREIGN KEY ("fileObjectId") REFERENCES "FileObject" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ExtractionJob" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "parsingJobId" TEXT,
    "state" TEXT NOT NULL,
    "documentType" TEXT,
    "warningsJson" TEXT,
    "metadataJson" TEXT,
    "errorMessage" TEXT,
    "startedAt" DATETIME,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ExtractionJob_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ExtractionJob_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "HealthDocument" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ExtractionJob_parsingJobId_fkey" FOREIGN KEY ("parsingJobId") REFERENCES "ParsingJob" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "ParsingJob_patientId_idx" ON "ParsingJob"("patientId");

-- CreateIndex
CREATE INDEX "ParsingJob_documentId_idx" ON "ParsingJob"("documentId");

-- CreateIndex
CREATE INDEX "ParsingJob_fileObjectId_idx" ON "ParsingJob"("fileObjectId");

-- CreateIndex
CREATE INDEX "ParsingJob_state_idx" ON "ParsingJob"("state");

-- CreateIndex
CREATE INDEX "ExtractionJob_patientId_idx" ON "ExtractionJob"("patientId");

-- CreateIndex
CREATE INDEX "ExtractionJob_documentId_idx" ON "ExtractionJob"("documentId");

-- CreateIndex
CREATE INDEX "ExtractionJob_parsingJobId_idx" ON "ExtractionJob"("parsingJobId");

-- CreateIndex
CREATE INDEX "ExtractionJob_state_idx" ON "ExtractionJob"("state");

-- CreateIndex
CREATE INDEX "ExtractionJob_documentType_idx" ON "ExtractionJob"("documentType");
