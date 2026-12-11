-- CreateEnum
CREATE TYPE "Role" AS ENUM ('OPS_MANAGER', 'INVENTORY_CONTROLLER', 'FLOOR_OPERATOR', 'SUPERVISOR', 'CLIENT_VIEWER', 'TENANT_ADMIN');

-- CreateEnum
CREATE TYPE "Source" AS ENUM ('ERP', 'WMS');

-- CreateEnum
CREATE TYPE "ImportKind" AS ENUM ('ERP_SNAPSHOT', 'WMS_SNAPSHOT', 'EVENTS', 'ORDERS', 'COUNTS', 'MONTHLY_METRICS');

-- CreateEnum
CREATE TYPE "ImportStatus" AS ENUM ('ACCEPTED', 'PARTIAL', 'REJECTED', 'DUPLICATE');

-- CreateEnum
CREATE TYPE "StockStatus" AS ENUM ('SELLABLE', 'RESERVED', 'PICKED', 'STAGED', 'IN_TRANSIT', 'QUARANTINE', 'DAMAGED');

-- CreateEnum
CREATE TYPE "SafetyClass" AS ENUM ('FLOOR', 'UPPER_RACK', 'LIVE_AISLE');

-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('RECEIPT', 'MOVE', 'PICK', 'ADJUSTMENT', 'DAMAGE', 'RETURN', 'ERP_POSTING');

-- CreateEnum
CREATE TYPE "ReconClass" AS ENUM ('MATCHED', 'PENDING_POSTING', 'OVERDUE_POSTING', 'SUSPECTED_DUPLICATE', 'CONFIRMED_DIGITAL_DISCREPANCY', 'MISSING_IN_ERP', 'MISSING_IN_WMS', 'NON_COMPARABLE');

-- CreateEnum
CREATE TYPE "PhysicalState" AS ENUM ('NONE', 'MATCHED', 'MISMATCH', 'STALE', 'PARTIAL');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('OPEN', 'ALLOCATED', 'PICKING', 'STAGED', 'SHIPPED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CaseState" AS ENUM ('OPEN', 'TRIAGED', 'VERIFICATION_ASSIGNED', 'EVIDENCE_RECEIVED', 'INVESTIGATION', 'CORRECTION_PROPOSED', 'AWAITING_APPROVAL', 'SOURCE_ACTION_PENDING', 'ACK_RECEIVED', 'REVERIFIED', 'RESOLVED', 'PARTIALLY_RESOLVED', 'BLOCKED_CLIENT_DECISION', 'CANCELLED');

-- CreateEnum
CREATE TYPE "HypothesisStatus" AS ENUM ('SUSPECTED', 'CONFIRMED', 'REJECTED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "TaskKind" AS ENUM ('ORDER_VERIFICATION', 'PREVENTIVE', 'RANDOM_AUDIT', 'MANDATORY');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('PROPOSED', 'ASSIGNED', 'IN_PROGRESS', 'SUBMITTED', 'RECOUNT_REQUESTED', 'DEFERRED_SAFETY', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ProposalStatus" AS ENUM ('PROPOSED', 'APPROVED', 'REJECTED', 'EXPORTED', 'ACKNOWLEDGED');

-- CreateEnum
CREATE TYPE "PlanStatus" AS ENUM ('DRAFT', 'APPROVED', 'SUPERSEDED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ReportKind" AS ENUM ('DAMAGE', 'RETURN');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('QUARANTINED', 'PENDING_INSPECTION', 'RELEASED_SELLABLE', 'RETURN_TO_VENDOR', 'WRITE_OFF_PROPOSED');

-- CreateTable
CREATE TABLE "Tenant" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "scenario" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Tenant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Site" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Riyadh',
    "postingGraceMins" INTEGER NOT NULL DEFAULT 240,
    "physicalStaleHours" INTEGER NOT NULL DEFAULT 72,
    "dispatchSlaHours" INTEGER NOT NULL DEFAULT 48,
    "correctionBufferMins" INTEGER NOT NULL DEFAULT 60,

    CONSTRAINT "Site_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Client" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "qualifications" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Membership" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "siteId" UUID,
    "clientId" UUID,
    "role" "Role" NOT NULL,

    CONSTRAINT "Membership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoginAttempt" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoginAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sku" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "baseUom" TEXT NOT NULL DEFAULT 'EA',
    "unitCostHalalas" INTEGER,
    "abcClass" TEXT NOT NULL DEFAULT 'C',

    CONSTRAINT "Sku_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SkuAlias" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "source" "Source" NOT NULL,
    "alias" TEXT NOT NULL,
    "skuId" UUID NOT NULL,
    "uom" TEXT NOT NULL DEFAULT 'EA',
    "factor" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "SkuAlias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryStatusMapping" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "source" "Source" NOT NULL,
    "rawStatus" TEXT NOT NULL,
    "status" "StockStatus" NOT NULL,
    "netOfReservations" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "InventoryStatusMapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Location" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "siteId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "zone" TEXT NOT NULL,
    "aisle" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "safetyClass" "SafetyClass" NOT NULL DEFAULT 'FLOOR',
    "travelMins" INTEGER NOT NULL DEFAULT 2,
    "accessFromMin" INTEGER,
    "accessToMin" INTEGER,
    "requiredQualification" TEXT,

    CONSTRAINT "Location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportBatch" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "siteId" UUID NOT NULL,
    "kind" "ImportKind" NOT NULL,
    "fileName" TEXT NOT NULL,
    "checksum" TEXT NOT NULL,
    "schemaVersion" TEXT NOT NULL DEFAULT '1',
    "cutoffAt" TIMESTAMP(3),
    "status" "ImportStatus" NOT NULL,
    "rowCount" INTEGER NOT NULL,
    "acceptedCount" INTEGER NOT NULL,
    "rejectedCount" INTEGER NOT NULL,
    "duplicateOfId" UUID,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportRowError" (
    "id" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "rowNumber" INTEGER NOT NULL,
    "field" TEXT,
    "code" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "raw" JSONB NOT NULL,

    CONSTRAINT "ImportRowError_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SnapshotRow" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "source" "Source" NOT NULL,
    "skuId" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "locationId" UUID,
    "status" "StockStatus" NOT NULL,
    "rawStatus" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "raw" JSONB NOT NULL,

    CONSTRAINT "SnapshotRow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryEvent" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "source" "Source" NOT NULL,
    "sourceEventId" TEXT NOT NULL,
    "businessRef" TEXT,
    "type" "EventType" NOT NULL,
    "skuId" UUID NOT NULL,
    "locationId" UUID,
    "quantity" INTEGER NOT NULL,
    "effectiveAt" TIMESTAMP(3) NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL,
    "reversalOfSourceEventId" TEXT,
    "raw" JSONB NOT NULL,

    CONSTRAINT "InventoryEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "orderNo" TEXT NOT NULL,
    "customerRef" TEXT NOT NULL,
    "status" "OrderStatus" NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 3,
    "authorizedAt" TIMESTAMP(3) NOT NULL,
    "dispatchDeadline" TIMESTAMP(3) NOT NULL,
    "pickStartAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderLine" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "lineNo" INTEGER NOT NULL,
    "skuId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "status" "OrderStatus" NOT NULL,

    CONSTRAINT "OrderLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Allocation" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "orderLineId" UUID NOT NULL,
    "skuId" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ALLOCATED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Allocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DispatchOutcome" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "orderLineId" UUID NOT NULL,
    "shippedQty" INTEGER NOT NULL,
    "shortQty" INTEGER NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recordedById" UUID,
    "note" TEXT,

    CONSTRAINT "DispatchOutcome_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderDecision" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "orderLineId" UUID NOT NULL,
    "decision" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "decidedById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderDecision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReconciliationRun" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "siteId" UUID NOT NULL,
    "cutoffAt" TIMESTAMP(3) NOT NULL,
    "erpBatchId" UUID,
    "wmsBatchId" UUID,
    "inputsHash" TEXT NOT NULL,
    "totals" JSONB NOT NULL,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReconciliationRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReconciliationRow" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "runId" UUID NOT NULL,
    "skuId" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "status" "StockStatus" NOT NULL,
    "erpQty" INTEGER,
    "wmsQty" INTEGER,
    "physicalQty" INTEGER,
    "erpWmsDelta" INTEGER,
    "wmsPhysDelta" INTEGER,
    "classification" "ReconClass" NOT NULL,
    "physicalState" "PhysicalState" NOT NULL,
    "reasons" JSONB NOT NULL,
    "evidence" JSONB NOT NULL,
    "pendingDueAt" TIMESTAMP(3),
    "affectedLines" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ReconciliationRow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PhysicalCount" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "skuId" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "observedQty" INTEGER NOT NULL,
    "uom" TEXT NOT NULL DEFAULT 'EA',
    "countedAt" TIMESTAMP(3) NOT NULL,
    "scope" TEXT NOT NULL DEFAULT 'LOCATION',
    "countedById" UUID,
    "taskId" UUID,
    "importBatchId" UUID,
    "blind" BOOLEAN NOT NULL DEFAULT true,
    "safetyChecks" JSONB,
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PhysicalCount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExceptionCase" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "caseNo" TEXT NOT NULL,
    "skuId" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "locationId" UUID,
    "runId" UUID,
    "reconRowKey" TEXT,
    "title" TEXT NOT NULL,
    "state" "CaseState" NOT NULL DEFAULT 'OPEN',
    "priority" INTEGER NOT NULL DEFAULT 3,
    "ownerId" UUID,
    "rootCauseCode" TEXT,
    "rootCauseStatus" "HypothesisStatus" NOT NULL DEFAULT 'UNKNOWN',
    "inventoryResolution" TEXT,
    "orderResolution" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "ExceptionCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RootCauseHypothesis" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "caseId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "status" "HypothesisStatus" NOT NULL DEFAULT 'SUSPECTED',
    "score" INTEGER NOT NULL,
    "evidence" JSONB NOT NULL,
    "missingInfo" JSONB NOT NULL,
    "reviewedById" UUID,
    "reviewReason" TEXT,

    CONSTRAINT "RootCauseHypothesis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseAction" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "caseId" UUID NOT NULL,
    "actorId" UUID,
    "fromState" "CaseState",
    "toState" "CaseState",
    "kind" TEXT NOT NULL,
    "note" TEXT,
    "data" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CaseAction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CorrectionProposal" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "caseId" UUID NOT NULL,
    "source" "Source" NOT NULL,
    "skuId" UUID NOT NULL,
    "locationId" UUID,
    "deltaQty" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "ProposalStatus" NOT NULL DEFAULT 'PROPOSED',
    "proposedById" UUID NOT NULL,
    "approvedById" UUID,
    "decisionReason" TEXT,
    "exportedAt" TIMESTAMP(3),
    "ackMode" TEXT,
    "ackBatchId" UUID,
    "ackAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CorrectionProposal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CountTask" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "planId" UUID,
    "caseId" UUID,
    "skuId" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "kind" "TaskKind" NOT NULL,
    "status" "TaskStatus" NOT NULL DEFAULT 'ASSIGNED',
    "assignedToId" UUID,
    "durationMins" INTEGER NOT NULL,
    "scheduledStartMin" INTEGER,
    "dueAt" TIMESTAMP(3),
    "deferReason" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CountTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FieldReport" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "kind" "ReportKind" NOT NULL,
    "skuId" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "safeToHandle" BOOLEAN NOT NULL,
    "status" "ReportStatus" NOT NULL,
    "reportedById" UUID NOT NULL,
    "decidedById" UUID,
    "decisionNote" TEXT,
    "sourceAckAt" TIMESTAMP(3),
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FieldReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffShift" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "shiftStart" TIMESTAMP(3) NOT NULL,
    "shiftEnd" TIMESTAMP(3) NOT NULL,
    "countMinutes" INTEGER NOT NULL,

    CONSTRAINT "StaffShift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationPlan" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "policy" TEXT NOT NULL,
    "solver" TEXT NOT NULL,
    "solverStatus" TEXT NOT NULL,
    "budgetMins" INTEGER NOT NULL,
    "inputsHash" TEXT NOT NULL,
    "input" JSONB NOT NULL,
    "result" JSONB NOT NULL,
    "status" "PlanStatus" NOT NULL DEFAULT 'DRAFT',
    "createdById" UUID NOT NULL,
    "approvedById" UUID,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModelVersion" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "algorithm" TEXT NOT NULL,
    "checksum" TEXT NOT NULL,
    "trainedAt" TIMESTAMP(3) NOT NULL,
    "dataMode" TEXT NOT NULL,
    "metrics" JSONB NOT NULL,
    "card" JSONB NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModelVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Prediction" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "modelVersion" TEXT NOT NULL,
    "skuId" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "calibrated" BOOLEAN NOT NULL,
    "rank" INTEGER NOT NULL,
    "features" JSONB NOT NULL,
    "explanation" JSONB NOT NULL,
    "dataQuality" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Prediction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SimulationRun" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "saved" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL,
    "config" JSONB NOT NULL,
    "result" JSONB,
    "error" TEXT,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "SimulationRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonthlyMetric" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "month" TEXT NOT NULL,
    "rootCause" TEXT NOT NULL,
    "causeStatus" "HypothesisStatus" NOT NULL,
    "oversoldLines" INTEGER NOT NULL,
    "adjustmentCount" INTEGER NOT NULL,
    "adjustmentGrossHalalas" BIGINT,
    "batchId" UUID NOT NULL,

    CONSTRAINT "MonthlyMetric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditEvent" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "actorId" UUID,
    "actorRole" "Role",
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "prev" JSONB,
    "next" JSONB,
    "reason" TEXT,
    "correlationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Site_tenantId_code_key" ON "Site"("tenantId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Client_tenantId_code_key" ON "Client"("tenantId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_userId_tenantId_role_key" ON "Membership"("userId", "tenantId", "role");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "LoginAttempt_key_createdAt_idx" ON "LoginAttempt"("key", "createdAt");

-- CreateIndex
CREATE INDEX "Sku_tenantId_clientId_idx" ON "Sku"("tenantId", "clientId");

-- CreateIndex
CREATE UNIQUE INDEX "Sku_tenantId_code_key" ON "Sku"("tenantId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "SkuAlias_tenantId_source_alias_key" ON "SkuAlias"("tenantId", "source", "alias");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryStatusMapping_tenantId_source_rawStatus_key" ON "InventoryStatusMapping"("tenantId", "source", "rawStatus");

-- CreateIndex
CREATE UNIQUE INDEX "Location_tenantId_code_key" ON "Location"("tenantId", "code");

-- CreateIndex
CREATE INDEX "ImportBatch_tenantId_kind_cutoffAt_idx" ON "ImportBatch"("tenantId", "kind", "cutoffAt");

-- CreateIndex
CREATE INDEX "ImportBatch_tenantId_checksum_idx" ON "ImportBatch"("tenantId", "checksum");

-- CreateIndex
CREATE INDEX "ImportRowError_batchId_idx" ON "ImportRowError"("batchId");

-- CreateIndex
CREATE INDEX "SnapshotRow_tenantId_batchId_skuId_idx" ON "SnapshotRow"("tenantId", "batchId", "skuId");

-- CreateIndex
CREATE INDEX "InventoryEvent_tenantId_skuId_effectiveAt_idx" ON "InventoryEvent"("tenantId", "skuId", "effectiveAt");

-- CreateIndex
CREATE INDEX "InventoryEvent_tenantId_businessRef_idx" ON "InventoryEvent"("tenantId", "businessRef");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryEvent_tenantId_source_sourceEventId_key" ON "InventoryEvent"("tenantId", "source", "sourceEventId");

-- CreateIndex
CREATE INDEX "Order_tenantId_dispatchDeadline_idx" ON "Order"("tenantId", "dispatchDeadline");

-- CreateIndex
CREATE UNIQUE INDEX "Order_tenantId_orderNo_key" ON "Order"("tenantId", "orderNo");

-- CreateIndex
CREATE INDEX "OrderLine_tenantId_skuId_idx" ON "OrderLine"("tenantId", "skuId");

-- CreateIndex
CREATE UNIQUE INDEX "OrderLine_orderId_lineNo_key" ON "OrderLine"("orderId", "lineNo");

-- CreateIndex
CREATE INDEX "Allocation_tenantId_skuId_locationId_idx" ON "Allocation"("tenantId", "skuId", "locationId");

-- CreateIndex
CREATE INDEX "ReconciliationRun_tenantId_cutoffAt_idx" ON "ReconciliationRun"("tenantId", "cutoffAt");

-- CreateIndex
CREATE UNIQUE INDEX "ReconciliationRun_tenantId_inputsHash_key" ON "ReconciliationRun"("tenantId", "inputsHash");

-- CreateIndex
CREATE INDEX "ReconciliationRow_tenantId_runId_classification_idx" ON "ReconciliationRow"("tenantId", "runId", "classification");

-- CreateIndex
CREATE UNIQUE INDEX "PhysicalCount_taskId_key" ON "PhysicalCount"("taskId");

-- CreateIndex
CREATE UNIQUE INDEX "PhysicalCount_idempotencyKey_key" ON "PhysicalCount"("idempotencyKey");

-- CreateIndex
CREATE INDEX "PhysicalCount_tenantId_skuId_locationId_countedAt_idx" ON "PhysicalCount"("tenantId", "skuId", "locationId", "countedAt");

-- CreateIndex
CREATE INDEX "ExceptionCase_tenantId_state_idx" ON "ExceptionCase"("tenantId", "state");

-- CreateIndex
CREATE UNIQUE INDEX "ExceptionCase_tenantId_caseNo_key" ON "ExceptionCase"("tenantId", "caseNo");

-- CreateIndex
CREATE INDEX "CaseAction_caseId_createdAt_idx" ON "CaseAction"("caseId", "createdAt");

-- CreateIndex
CREATE INDEX "CountTask_tenantId_assignedToId_status_idx" ON "CountTask"("tenantId", "assignedToId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "FieldReport_idempotencyKey_key" ON "FieldReport"("idempotencyKey");

-- CreateIndex
CREATE INDEX "FieldReport_tenantId_status_idx" ON "FieldReport"("tenantId", "status");

-- CreateIndex
CREATE INDEX "StaffShift_tenantId_shiftStart_idx" ON "StaffShift"("tenantId", "shiftStart");

-- CreateIndex
CREATE INDEX "VerificationPlan_tenantId_createdAt_idx" ON "VerificationPlan"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ModelVersion_version_key" ON "ModelVersion"("version");

-- CreateIndex
CREATE INDEX "Prediction_tenantId_asOf_idx" ON "Prediction"("tenantId", "asOf");

-- CreateIndex
CREATE INDEX "Prediction_tenantId_skuId_locationId_idx" ON "Prediction"("tenantId", "skuId", "locationId");

-- CreateIndex
CREATE INDEX "SimulationRun_tenantId_createdAt_idx" ON "SimulationRun"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "MonthlyMetric_tenantId_month_rootCause_causeStatus_key" ON "MonthlyMetric"("tenantId", "month", "rootCause", "causeStatus");

-- CreateIndex
CREATE INDEX "AuditEvent_tenantId_createdAt_idx" ON "AuditEvent"("tenantId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditEvent_tenantId_entity_entityId_idx" ON "AuditEvent"("tenantId", "entity", "entityId");

-- AddForeignKey
ALTER TABLE "Site" ADD CONSTRAINT "Site_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Client" ADD CONSTRAINT "Client_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportRowError" ADD CONSTRAINT "ImportRowError_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ImportBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SnapshotRow" ADD CONSTRAINT "SnapshotRow_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ImportBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderLine" ADD CONSTRAINT "OrderLine_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Allocation" ADD CONSTRAINT "Allocation_orderLineId_fkey" FOREIGN KEY ("orderLineId") REFERENCES "OrderLine"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DispatchOutcome" ADD CONSTRAINT "DispatchOutcome_orderLineId_fkey" FOREIGN KEY ("orderLineId") REFERENCES "OrderLine"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderDecision" ADD CONSTRAINT "OrderDecision_orderLineId_fkey" FOREIGN KEY ("orderLineId") REFERENCES "OrderLine"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReconciliationRow" ADD CONSTRAINT "ReconciliationRow_runId_fkey" FOREIGN KEY ("runId") REFERENCES "ReconciliationRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RootCauseHypothesis" ADD CONSTRAINT "RootCauseHypothesis_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "ExceptionCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseAction" ADD CONSTRAINT "CaseAction_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "ExceptionCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CorrectionProposal" ADD CONSTRAINT "CorrectionProposal_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "ExceptionCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;
