CREATE TABLE "SiteNotice" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "text" TEXT NOT NULL DEFAULT '',
    "href" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SiteNotice_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Showreel" ADD COLUMN "posterUrl" TEXT;
ALTER TABLE "Showreel" ADD COLUMN "duration" TEXT;
