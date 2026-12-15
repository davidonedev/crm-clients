import type { Prisma, PrismaClient } from '@/generated/prisma/client';
import { PAGE_SIZE, type LeadFilters } from '@/lib/lead-filters';
import { normalizeName } from '@/lib/normalize';

/** Valor do filtro para leads ainda sem status. */
export const NO_STATUS = '__sem_status';

export function buildLeadWhere(filters: LeadFilters): Prisma.LeadWhereInput {
  const tokens = filters.q ? normalizeName(filters.q).split(' ').filter(Boolean) : [];
  return {
    AND: [
      ...tokens.map((token) => ({ nameNormalized: { contains: token } })),
      ...(filters.cidade ? [{ city: filters.cidade }] : []),
      ...(filters.categoria ? [{ category: filters.categoria }] : []),
      ...(filters.etapa ? [{ stage: filters.etapa }] : []),
      ...(filters.scoreMin !== undefined ? [{ score: { gte: filters.scoreMin } }] : []),
      ...(filters.lote ? [{ importBatchId: filters.lote }] : []),
      ...(filters.nunca ? [{ lastContactedAt: null }] : []),
      ...(filters.status === NO_STATUS
        ? [{ prospectStatus: null }]
        : filters.status
          ? [{ prospectStatus: filters.status }]
          : []),
      ...(filters.tag ? [{ tags: { some: { tag: { name: filters.tag } } } }] : []),
    ],
  };
}

const orderBy: Prisma.LeadOrderByWithRelationInput[] = [
  { score: 'desc' },
  { name: 'asc' },
  { id: 'asc' },
];

const listSelect = {
  id: true,
  name: true,
  category: true,
  city: true,
  state: true,
  stage: true,
  score: true,
  doNotContact: true,
  lastContactedAt: true,
  identifiers: { where: { type: 'WHATSAPP' as const }, select: { valueNormalized: true }, take: 1 },
  tags: { select: { tag: { select: { name: true } } } },
} satisfies Prisma.LeadSelect;

export async function searchLeads(db: PrismaClient, filters: LeadFilters) {
  const where = buildLeadWhere(filters);
  const total = await db.lead.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(filters.pagina, pageCount);
  const leads = await db.lead.findMany({
    where,
    select: listSelect,
    orderBy,
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });
  return { leads, total, page, pageCount };
}

/** Valores disponíveis nos filtros (cidade, categoria, lote, tag). */
export async function getFilterOptions(db: PrismaClient) {
  const [cities, categories, batches, tags] = await Promise.all([
    db.lead.findMany({
      where: { city: { not: null } },
      distinct: ['city'],
      select: { city: true },
      orderBy: { city: 'asc' },
    }),
    db.lead.findMany({
      where: { category: { not: null } },
      distinct: ['category'],
      select: { category: true },
      orderBy: { category: 'asc' },
    }),
    db.importBatch.findMany({
      where: { status: 'COMMITTED' },
      select: { id: true, fileName: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    db.tag.findMany({ select: { name: true }, orderBy: { name: 'asc' } }),
  ]);
  return {
    cities: cities.map((c) => c.city!),
    categories: categories.map((c) => c.category!),
    batches,
    tags: tags.map((t) => t.name),
  };
}

/** Todas as linhas do filtro (sem paginar), para exportar. */
export async function exportLeads(db: PrismaClient, filters: LeadFilters) {
  return db.lead.findMany({
    where: buildLeadWhere(filters),
    orderBy,
    select: {
      name: true,
      category: true,
      city: true,
      state: true,
      stage: true,
      score: true,
      doNotContact: true,
      address: true,
      rating: true,
      reviewsCount: true,
      hasWebsite: true,
      instagram: true,
      mapsUrl: true,
      lastContactedAt: true,
      nextFollowUpAt: true,
      prospectStatus: true,
      comment: true,
      identifiers: { select: { type: true, valueNormalized: true } },
      tags: { select: { tag: { select: { name: true } } } },
    },
  });
}

const sheetSelect = {
  id: true,
  name: true,
  category: true,
  city: true,
  state: true,
  address: true,
  mapsUrl: true,
  rating: true,
  reviewsCount: true,
  hasWebsite: true,
  instagram: true,
  stage: true,
  score: true,
  doNotContact: true,
  lastContactedAt: true,
  nextFollowUpAt: true,
  prospectStatus: true,
  comment: true,
  identifiers: { select: { type: true, valueNormalized: true } },
} satisfies Prisma.LeadSelect;

/** Linhas da planilha de prospecção: todos os dados do lead, status e comentário. */
export async function searchSheet(db: PrismaClient, filters: LeadFilters) {
  const where = buildLeadWhere(filters);
  const total = await db.lead.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(filters.pagina, pageCount);
  const leads = await db.lead.findMany({
    where,
    select: sheetSelect,
    orderBy,
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });
  return { leads, total, page, pageCount };
}
