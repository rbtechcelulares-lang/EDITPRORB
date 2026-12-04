import { NextResponse } from 'next/server';
import { MODELO, temClaude } from '@/lib/servidor/claude';

export const dynamic = 'force-dynamic';

/** Quais serviços estão configurados (só diz sim/não, nunca as chaves). */
export async function GET() {
  return NextResponse.json({
    claude: temClaude(),
    modelo: temClaude() ? MODELO : null,
    elevenlabs: !!process.env.ELEVENLABS_API_KEY,
    nuvem: !!process.env.BLOB_READ_WRITE_TOKEN,
    lambda: !!(
      process.env.REMOTION_AWS_ACCESS_KEY_ID &&
      process.env.REMOTION_AWS_SECRET_ACCESS_KEY &&
      process.env.REMOTION_LAMBDA_FUNCTION &&
      process.env.REMOTION_SERVE_URL
    ),
  });
}
