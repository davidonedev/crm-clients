import type { PrismaClient } from '@/generated/prisma/client';
import { UserError } from '@/server/import/errors';
import { hashIdentifier, blockType, isBlockable } from '@/server/lgpd/blocklist';

/**
 * "Excluir dados a pedido" (LGPD): apaga o lead e tudo que depende dele (interações, histórico, tags,
 * origens), limpa os dados brutos de importações que citam os mesmos contatos e guarda só o hash
 * dos contatos numa lista de bloqueio, para o lead não voltar por importação.
 */
export async function eraseLeadData(db: PrismaClient, leadId: string): Promise<void> {
  const lead = await db.lead.findUnique({ where: { id: leadId }, include: { identifiers: true } });
  if (!lead) throw new UserError('Lead não encontrado.');

  const blockable = lead.identifiers.filter((id) => isBlockable(id.type));
  await db.$transaction(async (tx) => {
    await tx.blocklistEntry.createMany({
      data: blockable.map((id) => ({
        type: blockType(id.type),
        valueHash: hashIdentifier(id.type, id.valueNormalized),
      })),
      skipDuplicates: true,
    });

    // Dados brutos da planilha que mencionam os mesmos telefones, e-mails ou CNPJ.
    const phones = blockable
      .filter((id) => id.type === 'PHONE' || id.type === 'WHATSAPP')
      .map((id) => id.valueNormalized);
    const emails = blockable.filter((id) => id.type === 'EMAIL').map((id) => id.valueNormalized);
    await tx.$executeRaw`
      UPDATE import_rows SET "rawData" = '{}'::jsonb, "normalized" = NULL
      WHERE "matchedLeadId" = ${leadId}
         OR ("normalized" IS NOT NULL AND (
              "normalized"->'phones' ?| ${phones}::text[]
           OR "normalized"->>'email' = ANY(${emails}::text[])))`;

    await tx.lead.delete({ where: { id: leadId } });
  });
}
