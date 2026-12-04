import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE_SESSAO, lerToken } from '@/lib/sessao';

const PUBLICAS = ['/login', '/api/login'];

/** Tudo exige login, menos a tela de login e os arquivos estáticos. */
export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (PUBLICAS.some((p) => pathname === p || pathname.startsWith(p + '/'))) return NextResponse.next();

  const sessao = await lerToken(req.cookies.get(COOKIE_SESSAO)?.value);
  if (sessao) return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ erro: 'não autenticado' }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = pathname !== '/' ? `?de=${encodeURIComponent(pathname + search)}` : '';
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|monaco/|sons/|trilhas/|emoji/).*)'],
};
