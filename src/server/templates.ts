import { z } from 'zod';
import type { PrismaClient } from '@/generated/prisma/client';
import { UserError } from '@/server/import/errors';

export const TEMPLATE_VARIABLES = ['nome', 'cidade', 'categoria'] as const;

const unknownVariables = (body: string): string[] =>
  [...body.matchAll(/\{([^{}]*)\}/g)]
    .map((match) => match[1])
    .filter((name) => !(TEMPLATE_VARIABLES as readonly string[]).includes(name));

export const templateSchema = z.object({
  name: z.string().trim().min(1, 'Dê um nome ao modelo.').max(60),
  channel: z.enum(['WHATSAPP', 'CALL', 'EMAIL', 'VISIT', 'INSTAGRAM']),
  body: z
    .string()
    .trim()
    .min(1, 'Escreva a mensagem.')
    .max(1000)
    .superRefine((body, ctx) => {
      const unknown = unknownVariables(body);
      if (unknown.length > 0) {
        ctx.addIssue({
          code: 'custom',
          message: `Variável desconhecida: {${unknown[0]}}. Use {nome}, {cidade} ou {categoria}.`,
        });
      }
    }),
});

export type TemplateInput = z.input<typeof templateSchema>;

export const listTemplates = (db: PrismaClient) =>
  db.messageTemplate.findMany({ orderBy: [{ name: 'asc' }, { id: 'asc' }] });

export async function saveTemplate(
  db: PrismaClient,
  id: string | null,
  input: unknown,
): Promise<void> {
  const parsed = templateSchema.safeParse(input);
  if (!parsed.success) throw new UserError(parsed.error.issues[0].message);
  if (id === null) {
    await db.messageTemplate.create({ data: parsed.data });
    return;
  }
  const found = await db.messageTemplate.updateMany({ where: { id }, data: parsed.data });
  if (found.count === 0) throw new UserError('Modelo não encontrado.');
}

export async function deleteTemplate(db: PrismaClient, id: string): Promise<void> {
  await db.messageTemplate.deleteMany({ where: { id } });
}
