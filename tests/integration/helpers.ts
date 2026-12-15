import { prisma } from '@/db/client';
import { normalizeName } from '@/lib/normalize';
import type { DedupRow } from '@/server/dedup';
import type { IdentifierType, Stage } from '@/generated/prisma/client';

export async function resetDb(): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE leads, users, tags, app_settings, import_batches, mapping_templates, message_templates, blocklist_entries RESTART IDENTITY CASCADE',
  );
}

export async function createUser() {
  return prisma.user.create({
    data: { name: 'Teste', email: `t${Date.now()}@teste.local`, passwordHash: 'x' },
  });
}

interface LeadSpec {
  name: string;
  city?: string;
  stage?: Stage;
  doNotContact?: boolean;
  ids?: Partial<Record<IdentifierType, string>>;
}

export async function createLead({
  name,
  city = 'São Paulo',
  stage = 'NEW',
  doNotContact = false,
  ids = {},
}: LeadSpec) {
  return prisma.lead.create({
    data: {
      name,
      nameNormalized: normalizeName(name),
      city,
      stage,
      doNotContact,
      identifiers: {
        create: Object.entries(ids).map(([type, valueNormalized]) => ({
          type: type as IdentifierType,
          valueNormalized,
        })),
      },
    },
  });
}

export function dedupRow(
  rowNumber: number,
  name: string | null,
  ids: Partial<Record<IdentifierType, string>> = {},
  cityKey: string | null = 'sao paulo',
): DedupRow {
  return {
    rowNumber,
    name: name === null ? null : normalizeName(name),
    cityKey,
    identifiers: Object.entries(ids).map(([type, value]) => ({
      type: type as IdentifierType,
      value,
    })),
  };
}

/** Cria no banco de teste os mesmos leads fictícios do seed (inclui "Não contatar" e "Perdido"). */
export async function createSeedLeads() {
  const { buildSeedLeads } = await import('@/db/seed-data');
  const created = [];
  for (const seed of buildSeedLeads()) {
    created.push(
      await createLead({
        name: seed.name,
        city: seed.city,
        stage: seed.stage,
        doNotContact: seed.doNotContact,
        ids: { PHONE: seed.phone, WHATSAPP: seed.phone, PLACE_ID: seed.placeId },
      }),
    );
  }
  return created;
}
