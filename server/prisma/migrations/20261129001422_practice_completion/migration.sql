-- CreateTable
CREATE TABLE "PracticeCompletion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "date" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    CONSTRAINT "PracticeCompletion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PracticeCompletion_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "PracticeItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "PracticeCompletion_userId_date_idx" ON "PracticeCompletion"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "PracticeCompletion_itemId_date_key" ON "PracticeCompletion"("itemId", "date");
