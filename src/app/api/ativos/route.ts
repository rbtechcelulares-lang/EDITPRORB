import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { NextResponse } from 'next/server';

/** Diz ao navegador se há armazenamento na nuvem (Vercel Blob) configurado. */
export async function GET() {
  return NextResponse.json({ nuvem: !!process.env.BLOB_READ_WRITE_TOKEN });
}

/** Gera o token para o navegador enviar o arquivo direto ao Vercel Blob (só com login — o middleware garante). */
export async function POST(request: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ erro: 'Vercel Blob não configurado (BLOB_READ_WRITE_TOKEN)' }, { status: 503 });
  }
  const body = (await request.json()) as HandleUploadBody;
  try {
    const r = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => ({
        allowedContentTypes: ['image/*', 'audio/*', 'video/mp4'],
        maximumSizeInBytes: 60 * 1024 * 1024,
        addRandomSuffix: true,
      }),
    });
    return NextResponse.json(r);
  } catch (e) {
    return NextResponse.json({ erro: (e as Error).message }, { status: 400 });
  }
}
