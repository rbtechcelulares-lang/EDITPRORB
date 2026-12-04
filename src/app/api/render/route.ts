import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ProjetoSchema } from '@/lib/schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Exportação MP4 na nuvem com o Remotion Lambda (a Vercel não roda o renderizador).
 * As credenciais da AWS são lidas pelo @remotion/lambda das variáveis
 * REMOTION_AWS_ACCESS_KEY_ID e REMOTION_AWS_SECRET_ACCESS_KEY — nunca vão ao navegador.
 */
function config() {
  const functionName = process.env.REMOTION_LAMBDA_FUNCTION;
  const serveUrl = process.env.REMOTION_SERVE_URL;
  const ok = !!(process.env.REMOTION_AWS_ACCESS_KEY_ID && process.env.REMOTION_AWS_SECRET_ACCESS_KEY && functionName && serveUrl);
  return { ok, functionName: functionName ?? '', serveUrl: serveUrl ?? '', region: (process.env.REMOTION_AWS_REGION || 'us-east-1') as 'us-east-1' };
}

const QUALIDADE = { rapida: { crf: 28, jpegQuality: 75 }, boa: { crf: 20, jpegQuality: 88 }, maxima: { crf: 16, jpegQuality: 96 } } as const;

const PedidoSchema = z.object({
  projeto: ProjetoSchema,
  qualidade: z.enum(['rapida', 'boa', 'maxima']).default('boa'),
  nomeArquivo: z.string().trim().min(1).max(80),
  /** endereço do app: o Lambda busca /sons e /trilhas aqui */
  base: z.string().url(),
});

const erro = (msg: string, status = 400) => NextResponse.json({ erro: msg }, { status });

/** POST → começa a renderização. Devolve { renderId, bucketName }. */
export async function POST(req: Request) {
  const c = config();
  if (!c.ok) return erro('Remotion Lambda não configurado (veja o README: REMOTION_AWS_*, REMOTION_LAMBDA_FUNCTION, REMOTION_SERVE_URL)', 503);
  const r = PedidoSchema.safeParse(await req.json().catch(() => null));
  if (!r.success) return erro(`dados inválidos: ${r.error.issues[0]?.path.join('.')} ${r.error.issues[0]?.message}`);
  const { projeto, qualidade, nomeArquivo, base } = r.data;
  if (JSON.stringify(projeto).includes('"idb:')) return erro('há arquivos guardados só no navegador; envie-os para a nuvem antes de renderizar');

  try {
    const { renderMediaOnLambda } = await import('@remotion/lambda/client');
    const nome = nomeArquivo.replace(/[^\w\-]+/g, '_');
    const out = await renderMediaOnLambda({
      region: c.region,
      functionName: c.functionName,
      serveUrl: c.serveUrl,
      composition: 'Comercial',
      inputProps: { projeto, base },
      codec: 'h264',
      imageFormat: 'jpeg',
      ...QUALIDADE[qualidade],
      maxRetries: 1,
      privacy: 'public',
      downloadBehavior: { type: 'download', fileName: `${nome}.mp4` },
    });
    return NextResponse.json({ renderId: out.renderId, bucketName: out.bucketName });
  } catch (e) {
    console.error('[render]', e);
    return erro(`o Lambda recusou: ${(e as Error).message?.slice(0, 200) ?? 'erro'}`, 502);
  }
}

/** GET ?renderId=…&bucketName=… → { progresso 0–1, pronto, url, erro } */
export async function GET(req: Request) {
  const c = config();
  if (!c.ok) return erro('Remotion Lambda não configurado', 503);
  const u = new URL(req.url);
  const renderId = u.searchParams.get('renderId');
  const bucketName = u.searchParams.get('bucketName');
  if (!renderId || !bucketName) return erro('faltam renderId e bucketName');
  try {
    const { getRenderProgress } = await import('@remotion/lambda/client');
    const p = await getRenderProgress({ renderId, bucketName, functionName: c.functionName, region: c.region });
    return NextResponse.json({
      progresso: p.overallProgress,
      pronto: p.done,
      url: p.outputFile,
      erro: p.fatalErrorEncountered ? p.errors[0]?.message ?? 'falha na renderização' : null,
      custo: p.costs?.displayCost ?? null,
    });
  } catch (e) {
    console.error('[render progresso]', e);
    return erro(`não consegui ler o progresso: ${(e as Error).message?.slice(0, 160)}`, 502);
  }
}
