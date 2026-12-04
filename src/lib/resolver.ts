'use client';

import { useEffect, useMemo, useState } from 'react';
import { ehLocal, urlParaTocar } from './armazenamento';
import type { Projeto } from './schema';

/** Todas as URLs "idb:" que o projeto usa. */
export function urlsLocais(p: Projeto): string[] {
  const todas = [
    p.logo,
    p.trilha.arquivo,
    p.narracao.arquivo,
    ...p.ativos.personagens.map((a) => a.url),
    ...p.ativos.sons.map((a) => a.url),
  ];
  return [...new Set(todas.filter(ehLocal))];
}

/** Troca as URLs do projeto pelo mapa dado (as que faltarem ficam como estão). */
export function trocarUrls(p: Projeto, mapa: Record<string, string>): Projeto {
  const t = (u: string | null) => (u && mapa[u] !== undefined ? mapa[u] : u);
  return {
    ...p,
    logo: t(p.logo),
    trilha: { ...p.trilha, arquivo: t(p.trilha.arquivo) },
    narracao: { ...p.narracao, arquivo: t(p.narracao.arquivo) },
    ativos: {
      personagens: p.ativos.personagens.map((a) => ({ ...a, url: t(a.url) ?? '' })),
      sons: p.ativos.sons.map((a) => ({ ...a, url: t(a.url) ?? '' })),
    },
  };
}

/** Projeto com os arquivos do navegador (idb:) já como blob: para o player tocar. */
export function useProjetoResolvido(p: Projeto): Projeto {
  const locais = urlsLocais(p);
  const chave = locais.join('|');
  const [mapa, setMapa] = useState<Record<string, string>>({});
  useEffect(() => {
    let vivo = true;
    Promise.all(locais.map(async (u) => [u, await urlParaTocar(u)] as const)).then((pares) => {
      if (vivo) setMapa(Object.fromEntries(pares));
    });
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  return useMemo(() => {
    if (!locais.length) return p;
    // enquanto não resolveu, esconde (string vazia) para o player não tentar abrir "idb:"
    const m = Object.fromEntries(locais.map((u) => [u, mapa[u] ?? '']));
    return trocarUrls(p, m);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, mapa, chave]);
}

/** Uma URL só (miniaturas, prévia de som). */
export function useUrl(url: string | null | undefined): string {
  const [r, setR] = useState(ehLocal(url) ? '' : url ?? '');
  useEffect(() => {
    let vivo = true;
    if (!url) setR('');
    else urlParaTocar(url).then((u) => vivo && setR(u));
    return () => {
      vivo = false;
    };
  }, [url]);
  return r;
}
