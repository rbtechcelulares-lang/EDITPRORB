'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AGENTES } from '@/lib/agentes';

function FormLogin() {
  const router = useRouter();
  const params = useSearchParams();
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(null);
    try {
      const r = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario, senha }),
      });
      const dados = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErro(dados.erro ?? 'Não foi possível entrar.');
        setEnviando(false);
        return;
      }
      const destino = params.get('de');
      router.replace(destino && destino.startsWith('/') && !destino.startsWith('//') ? destino : '/');
      router.refresh();
    } catch {
      setErro('Sem conexão com o servidor.');
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={entrar} className="w-full max-w-[380px] rounded-2xl border border-st-borda bg-st-painel/90 p-8 shadow-2xl shadow-black/50 backdrop-blur">
      <div className="mb-7 flex items-center gap-3">
        <Logo />
        <div>
          <div className="text-[17px] font-semibold tracking-tight text-st-texto">Motion Studio</div>
          <div className="titulo-painel mt-0.5 text-st-sutil">RBTech · acesso admin</div>
        </div>
      </div>

      <label className="titulo-painel mb-1.5 block text-st-sutil" htmlFor="usuario">
        Usuário
      </label>
      <input
        id="usuario"
        autoComplete="username"
        autoFocus
        value={usuario}
        onChange={(e) => setUsuario(e.target.value)}
        className="mb-4 w-full rounded-lg border border-st-borda bg-st-bg px-3 py-2.5 text-sm text-st-texto outline-none transition focus:border-st-roxo focus:ring-2 focus:ring-st-roxo/25"
        placeholder="seu usuário"
      />

      <label className="titulo-painel mb-1.5 block text-st-sutil" htmlFor="senha">
        Senha
      </label>
      <input
        id="senha"
        type="password"
        autoComplete="current-password"
        value={senha}
        onChange={(e) => setSenha(e.target.value)}
        className="w-full rounded-lg border border-st-borda bg-st-bg px-3 py-2.5 text-sm text-st-texto outline-none transition focus:border-st-roxo focus:ring-2 focus:ring-st-roxo/25"
        placeholder="sua senha"
      />

      {erro && (
        <div role="alert" className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[13px] text-red-300">
          {erro}
        </div>
      )}

      <button
        type="submit"
        disabled={enviando || !usuario || !senha}
        className="mt-6 w-full rounded-lg bg-gradient-to-r from-st-roxo to-[#6D4AE8] py-2.5 text-sm font-semibold text-white shadow-lg shadow-st-roxo/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {enviando ? 'Entrando…' : 'Entrar'}
      </button>

      <div className="mt-7 flex items-center justify-between border-t border-st-borda pt-4">
        <span className="titulo-painel text-st-apagado">12 agentes</span>
        <div className="flex -space-x-1">
          {AGENTES.map((a) => (
            <span key={a.id} title={a.nome} className="h-3.5 w-3.5 rounded-full ring-2 ring-st-painel" style={{ background: a.cor }} />
          ))}
        </div>
      </div>
    </form>
  );
}

function Logo() {
  return (
    <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-st-roxoClaro to-[#2F6BFF] shadow-lg shadow-st-roxo/30">
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-white">
        <path d="M7 4.5v15l12-7.5z" />
      </svg>
    </div>
  );
}

export default function PaginaLogin() {
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-st-bg px-4">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage:
            'linear-gradient(#1c1930 1px, transparent 1px), linear-gradient(90deg, #1c1930 1px, transparent 1px)',
          backgroundSize: '40px 40px',
          maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)',
        }}
      />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-st-roxo/20 blur-[120px]" />
      <Suspense>
        <FormLogin />
      </Suspense>
    </main>
  );
}
