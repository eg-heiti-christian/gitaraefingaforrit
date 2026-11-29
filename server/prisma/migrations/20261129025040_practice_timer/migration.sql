-- AlterTable
ALTER TABLE "PracticeItem" ADD COLUMN "practiceMinutes" INTEGER;

-- CreateTable
CREATE TABLE "PracticeTime" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "date" TEXT NOT NULL,
    "seconds" INTEGER NOT NULL,
    "updatedAt" DATETIME NOT NULL,
    "userId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    CONSTRAINT "PracticeTime_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PracticeTime_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "PracticeItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "PracticeTime_userId_date_idx" ON "PracticeTime"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "PracticeTime_itemId_date_key" ON "PracticeTime"("itemId", "date");
