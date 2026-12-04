import { NextResponse } from 'next/server';
import { COOKIE_SESSAO, DURACAO_SESSAO, conferirCredenciais, credenciaisConfiguradas, criarToken } from '@/lib/sessao';

// Proteção simples contra tentativa e erro: 5 erros seguidos bloqueiam o IP por 5 minutos.
// (Fica na memória da instância; na Vercel cada instância tem a sua.)
const falhas = new Map<string, { n: number; ate: number }>();
const LIMITE = 5;
const BLOQUEIO_MS = 5 * 60 * 1000;

export async function POST(req: Request) {
  if (!credenciaisConfiguradas()) {
    return NextResponse.json(
      { erro: 'Login não configurado: defina ADMIN_USUARIO e ADMIN_SENHA nas variáveis de ambiente.' },
      { status: 503 },
    );
  }

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const registro = falhas.get(ip);
  if (registro && registro.n >= LIMITE && registro.ate > Date.now()) {
    const min = Math.ceil((registro.ate - Date.now()) / 60000);
    return NextResponse.json({ erro: `Muitas tentativas. Tente de novo em ${min} min.` }, { status: 429 });
  }

  let corpo: { usuario?: unknown; senha?: unknown };
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ erro: 'requisição inválida' }, { status: 400 });
  }
  const usuario = typeof corpo.usuario === 'string' ? corpo.usuario : '';
  const senha = typeof corpo.senha === 'string' ? corpo.senha : '';

  if (!(await conferirCredenciais(usuario, senha))) {
    const n = (registro && registro.ate > Date.now() ? registro.n : 0) + 1;
    falhas.set(ip, { n, ate: Date.now() + BLOQUEIO_MS });
    await new Promise((r) => setTimeout(r, 600));
    return NextResponse.json({ erro: 'Usuário ou senha incorretos.' }, { status: 401 });
  }

  falhas.delete(ip);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE_SESSAO, await criarToken(usuario.trim()), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: DURACAO_SESSAO,
  });
  return res;
}
