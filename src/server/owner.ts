import type { PrismaClient } from '@/generated/prisma/client';

/** O CRM é de uso pessoal: o "dono" dos registros é o primeiro usuário (criado se ainda não existir). */
export async function getOwner(db: PrismaClient) {
  const existing = await db.user.findFirst({ orderBy: { createdAt: 'asc' } });
  if (existing) return existing;
  return db.user.create({
    data: { name: 'Eu', email: 'eu@crm.local', passwordHash: 'sem-login', role: 'ADMIN' },
  });
}
