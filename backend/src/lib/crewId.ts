import crypto from 'node:crypto';
import { AppError } from './errors.js';
import { prisma } from './prisma.js';

export async function generateUniqueCrewId(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const digits = crypto.randomInt(10_000_000, 100_000_000);
    const crewId = `HC${digits}`;
    const existing = await prisma.driverProfile.findUnique({
      where: { crewId },
      select: { id: true },
    });
    if (!existing) {
      return crewId;
    }
  }

  throw new AppError(500, 'Could not allocate a unique Crew ID', 'CREW_ID_GENERATION_FAILED');
}
