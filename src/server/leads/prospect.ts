import type { PrismaClient } from '@/generated/prisma/client';
import { UserError } from '@/server/import/errors';
import { getAppSettings } from '@/server/settings';

export interface ProspectUpdate {
  /** undefined = não mexe; null = limpa. */
  status?: string | null;
  comment?: string | null;
}

export const MAX_COMMENT = 2000;

/** Atualiza o status da prospecção e/ou o comentário do lead (campos livres de controle pessoal). */
export async function updateProspect(
  db: PrismaClient,
  leadId: string,
  update: ProspectUpdate,
): Promise<void> {
  const lead = await db.lead.findUnique({
    where: { id: leadId },
    select: { prospectStatus: true },
  });
  if (!lead) throw new UserError('Lead não encontrado.');

  const data: { prospectStatus?: string | null; comment?: string | null } = {};
  if (update.status !== undefined) {
    const status = update.status?.trim() || null;
    if (status !== null && status !== lead.prospectStatus) {
      const { prospectStatuses } = await getAppSettings(db);
      if (!prospectStatuses.includes(status)) throw new UserError('Status inválido.');
    }
    data.prospectStatus = status;
  }
  if (update.comment !== undefined) {
    const comment = update.comment?.trim() || null;
    if (comment !== null && comment.length > MAX_COMMENT)
      throw new UserError(`O comentário passa de ${MAX_COMMENT} caracteres.`);
    data.comment = comment;
  }
  if (Object.keys(data).length > 0) await db.lead.update({ where: { id: leadId }, data });
}
