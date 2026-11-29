-- CreateTable
CREATE TABLE "Tag" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    CONSTRAINT "Tag_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "_PracticeItemToTag" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,
    CONSTRAINT "_PracticeItemToTag_A_fkey" FOREIGN KEY ("A") REFERENCES "PracticeItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "_PracticeItemToTag_B_fkey" FOREIGN KEY ("B") REFERENCES "Tag" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Tag_userId_key_key" ON "Tag"("userId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "_PracticeItemToTag_AB_unique" ON "_PracticeItemToTag"("A", "B");

-- CreateIndex
CREATE INDEX "_PracticeItemToTag_B_index" ON "_PracticeItemToTag"("B");
