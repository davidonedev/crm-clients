import { NextResponse } from 'next/server';
import { prisma } from '@/db/client';
import { getOwner } from '@/server/owner';
import { messageOf, UserError } from '@/server/import/errors';
import { MAX_FILE_BYTES, parseSpreadsheet } from '@/server/import/parse';
import { createBatch } from '@/server/import/stage';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) throw new UserError('Escolha um arquivo para enviar.');
    if (file.size > MAX_FILE_BYTES) throw new UserError('O arquivo passa de 20 MB.');

    const sheet = parseSpreadsheet(file.name, new Uint8Array(await file.arrayBuffer()));
    const source = String(form.get('source') ?? '').trim() || undefined;
    const owner = await getOwner(prisma);
    const batchId = await createBatch(prisma, {
      fileName: file.name,
      sheet,
      createdById: owner.id,
      source,
    });
    return NextResponse.json({ batchId });
  } catch (error) {
    if (!(error instanceof UserError)) console.error(error);
    return NextResponse.json(
      { error: messageOf(error) },
      { status: error instanceof UserError ? 400 : 500 },
    );
  }
}
