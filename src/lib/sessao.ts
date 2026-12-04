/**
 * Sessão de login (admin) por cookie assinado com HMAC-SHA256.
 * Usa só Web Crypto, então roda no middleware (Edge) da Vercel e no Node.
 *
 * Credenciais vêm das variáveis de ambiente ADMIN_USUARIO e ADMIN_SENHA
 * (configure na Vercel em Settings → Environment Variables). Nada de senha no código.
 */
export const COOKIE_SESSAO = 'ms_sessao';
export const DURACAO_SESSAO = 60 * 60 * 24 * 7; // 7 dias

const enc = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let s = '';
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deB64url(s: string) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export function credenciaisConfiguradas() {
  return Boolean(process.env.ADMIN_USUARIO && process.env.ADMIN_SENHA);
}

async function chave() {
  const segredo =
    process.env.SESSAO_SEGREDO ||
    `motion-studio:${process.env.ADMIN_USUARIO ?? ''}:${process.env.ADMIN_SENHA ?? ''}`;
  return crypto.subtle.importKey('raw', enc.encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function criarToken(usuario: string): Promise<string> {
  const payload = b64url(enc.encode(JSON.stringify({ u: usuario, exp: Math.floor(Date.now() / 1000) + DURACAO_SESSAO })));
  const assinatura = new Uint8Array(await crypto.subtle.sign('HMAC', await chave(), enc.encode(payload)));
  return `${payload}.${b64url(assinatura)}`;
}

export async function lerToken(token: string | undefined): Promise<{ u: string } | null> {
  if (!token || !credenciaisConfiguradas()) return null;
  const [payload, assinatura] = token.split('.');
  if (!payload || !assinatura) return null;
  try {
    const ok = await crypto.subtle.verify('HMAC', await chave(), deB64url(assinatura), enc.encode(payload));
    if (!ok) return null;
    const dados = JSON.parse(new TextDecoder().decode(deB64url(payload))) as { u: string; exp: number };
    if (dados.exp < Date.now() / 1000) return null;
    return { u: dados.u };
  } catch {
    return null;
  }
}

/** Compara usuário (sem diferenciar maiúsculas) e senha em tempo constante. */
export async function conferirCredenciais(usuario: string, senha: string): Promise<boolean> {
  if (!credenciaisConfiguradas()) return false;
  const k = await chave();
  const igual = async (a: string, b: string) => {
    const [ha, hb] = await Promise.all([
      crypto.subtle.sign('HMAC', k, enc.encode(a)),
      crypto.subtle.sign('HMAC', k, enc.encode(b)),
    ]);
    const va = new Uint8Array(ha);
    const vb = new Uint8Array(hb);
    let dif = 0;
    for (let i = 0; i < va.length; i++) dif |= va[i] ^ vb[i];
    return dif === 0;
  };
  const u = await igual(usuario.trim().toLowerCase(), process.env.ADMIN_USUARIO!.trim().toLowerCase());
  const s = await igual(senha, process.env.ADMIN_SENHA!);
  return u && s;
}
