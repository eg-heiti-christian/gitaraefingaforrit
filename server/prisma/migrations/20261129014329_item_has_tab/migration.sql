-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PracticeItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "targetBpm" INTEGER,
    "bpmStep" INTEGER NOT NULL DEFAULT 5,
    "tab" TEXT NOT NULL DEFAULT '',
    "hasTab" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "userId" TEXT NOT NULL,
    CONSTRAINT "PracticeItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_PracticeItem" ("bpmStep", "createdAt", "description", "id", "name", "tab", "targetBpm", "updatedAt", "userId") SELECT "bpmStep", "createdAt", "description", "id", "name", "tab", "targetBpm", "updatedAt", "userId" FROM "PracticeItem";
DROP TABLE "PracticeItem";
ALTER TABLE "new_PracticeItem" RENAME TO "PracticeItem";
CREATE INDEX "PracticeItem_userId_createdAt_id_idx" ON "PracticeItem"("userId", "createdAt", "id");
-- Backfill: items that already have a tab.
UPDATE "PracticeItem" SET "hasTab" = true WHERE "tab" <> '';
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
