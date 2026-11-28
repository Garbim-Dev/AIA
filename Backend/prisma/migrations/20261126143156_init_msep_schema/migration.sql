-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'COORDENADOR', 'INSTRUTOR');

-- CreateEnum
CREATE TYPE "Modality" AS ENUM ('PRESENCIAL', 'HIBRIDA', 'EAD');

-- CreateEnum
CREATE TYPE "LearningStrategy" AS ENUM ('SITUACAO_PROBLEMA', 'ESTUDO_DE_CASO', 'PROJETO_INTEGRADOR', 'PESQUISA_APLICADA');

-- CreateEnum
CREATE TYPE "SaStatus" AS ENUM ('RASCUNHO', 'EM_VALIDACAO', 'AJUSTE_SOLICITADO', 'APROVADA');

-- CreateEnum
CREATE TYPE "BatchStatus" AS ENUM ('PENDENTE', 'PROCESSANDO', 'CONCLUIDO', 'CONCLUIDO_COM_ERROS', 'ERRO');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'INSTRUTOR',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "curricular_units" (
    "id" TEXT NOT NULL,
    "courseName" TEXT NOT NULL,
    "moduleName" TEXT NOT NULL,
    "unitName" TEXT NOT NULL,
    "totalWorkloadHours" INTEGER NOT NULL,
    "generalObjective" TEXT,
    "basicCapabilities" JSONB NOT NULL DEFAULT '[]',
    "technicalCapabilities" JSONB NOT NULL DEFAULT '[]',
    "socioemotionalCapabilities" JSONB NOT NULL DEFAULT '[]',
    "knowledgeItems" JSONB NOT NULL DEFAULT '[]',
    "rawPlanText" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "curricular_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_batches" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" "BatchStatus" NOT NULL DEFAULT 'PENDENTE',
    "totalItems" INTEGER NOT NULL DEFAULT 0,
    "completedItems" INTEGER NOT NULL DEFAULT 0,
    "failedItems" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "generation_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batch_items" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "requestedStrategy" "LearningStrategy" NOT NULL,
    "requestedWorkload" INTEGER NOT NULL,
    "modality" "Modality" NOT NULL DEFAULT 'PRESENCIAL',
    "classProfile" TEXT,
    "executionPeriod" TEXT,
    "status" "BatchStatus" NOT NULL DEFAULT 'PENDENTE',
    "errorMessage" TEXT,
    "learningSituationId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "batch_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_situations" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "docenteId" TEXT NOT NULL,
    "validatedById" TEXT,
    "title" TEXT NOT NULL,
    "strategy" "LearningStrategy" NOT NULL,
    "workloadHours" INTEGER NOT NULL,
    "executionPeriod" TEXT,
    "modality" "Modality" NOT NULL DEFAULT 'PRESENCIAL',
    "contextualization" TEXT NOT NULL,
    "challenge" TEXT NOT NULL,
    "expectedResults" TEXT NOT NULL,
    "basicCapabilities" JSONB NOT NULL DEFAULT '[]',
    "technicalCapabilities" JSONB NOT NULL DEFAULT '[]',
    "socioemotionalCapabilities" JSONB NOT NULL DEFAULT '[]',
    "knowledgeItems" JSONB NOT NULL DEFAULT '[]',
    "teachingStrategies" TEXT NOT NULL,
    "eadStrategies" TEXT,
    "didacticResources" TEXT NOT NULL,
    "pedagogicalEnvironments" TEXT NOT NULL,
    "evaluationInstruments" TEXT NOT NULL,
    "bibliographicReferences" TEXT NOT NULL,
    "evaluationCriteriaMatrix" JSONB NOT NULL DEFAULT '{}',
    "lessonPlanConsolidation" JSONB NOT NULL DEFAULT '[]',
    "status" "SaStatus" NOT NULL DEFAULT 'RASCUNHO',
    "coordinatorNotes" TEXT,
    "msepAuditReport" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "learning_situations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "batch_items_learningSituationId_key" ON "batch_items"("learningSituationId");

-- AddForeignKey
ALTER TABLE "curricular_units" ADD CONSTRAINT "curricular_units_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_batches" ADD CONSTRAINT "generation_batches_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_items" ADD CONSTRAINT "batch_items_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "generation_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_items" ADD CONSTRAINT "batch_items_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "curricular_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_items" ADD CONSTRAINT "batch_items_learningSituationId_fkey" FOREIGN KEY ("learningSituationId") REFERENCES "learning_situations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_situations" ADD CONSTRAINT "learning_situations_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "curricular_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_situations" ADD CONSTRAINT "learning_situations_docenteId_fkey" FOREIGN KEY ("docenteId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_situations" ADD CONSTRAINT "learning_situations_validatedById_fkey" FOREIGN KEY ("validatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
