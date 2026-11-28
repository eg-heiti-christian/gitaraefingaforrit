-- CreateTable
CREATE TABLE "RoutineEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "day" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "userId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    CONSTRAINT "RoutineEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RoutineEntry_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "PracticeItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "RoutineEntry_userId_day_position_idx" ON "RoutineEntry"("userId", "day", "position");

-- CreateIndex
CREATE UNIQUE INDEX "RoutineEntry_itemId_day_key" ON "RoutineEntry"("itemId", "day");
