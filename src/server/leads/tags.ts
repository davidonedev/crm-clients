import type { PrismaClient } from '@/generated/prisma/client';
import { UserError } from '@/server/import/errors';

export async function addTag(db: PrismaClient, leadId: string, rawName: string): Promise<void> {
  const name = rawName.trim();
  if (!name) throw new UserError('Digite o nome da etiqueta.');
  if (name.length > 40) throw new UserError('A etiqueta pode ter até 40 caracteres.');
  const tag = await db.tag.upsert({ where: { name }, update: {}, create: { name } });
  await db.leadTag.createMany({ data: [{ leadId, tagId: tag.id }], skipDuplicates: true });
}

export async function removeTag(db: PrismaClient, leadId: string, tagId: string): Promise<void> {
  await db.leadTag.deleteMany({ where: { leadId, tagId } });
}
