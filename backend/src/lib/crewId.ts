import { prisma } from './prisma.js';

let sequenceReady = false;

async function ensureCrewIdSequence() {
  if (sequenceReady) return;
  await prisma.$executeRawUnsafe(
    'CREATE SEQUENCE IF NOT EXISTS public.crew_id_seq START WITH 1 INCREMENT BY 1',
  );
  sequenceReady = true;
}

export async function generateUniqueCrewId(): Promise<string> {
  await ensureCrewIdSequence();

  const rows = await prisma.$queryRawUnsafe<Array<{ seq: bigint }>>(
    "SELECT nextval('public.crew_id_seq')::bigint AS seq",
  );
  const nextNumber = Number(rows[0]?.seq ?? 1);
  return `HC${String(nextNumber).padStart(8, '0')}`;
}
