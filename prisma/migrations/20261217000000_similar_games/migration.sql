-- AlterTable
ALTER TABLE "User" ADD COLUMN     "similarSyncedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "GameScrape" (
    "steamId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "image" TEXT NOT NULL,
    "isGame" BOOLEAN NOT NULL,
    "scrapedAt" TIMESTAMP(3),
    "claimedAt" TIMESTAMP(3),
    "failures" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "GameScrape_pkey" PRIMARY KEY ("steamId")
);

-- CreateTable
CREATE TABLE "GameRelation" (
    "sourceSteamId" TEXT NOT NULL,
    "relatedSteamId" TEXT NOT NULL,
    "relatedName" TEXT NOT NULL,
    "relatedImage" TEXT NOT NULL,

    CONSTRAINT "GameRelation_pkey" PRIMARY KEY ("sourceSteamId","relatedSteamId")
);

-- CreateIndex
CREATE INDEX "GameRelation_relatedSteamId_idx" ON "GameRelation"("relatedSteamId");

