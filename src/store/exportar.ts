'use client';

/**
 * Exportação: prepara os arquivos do projeto e renderiza.
 *  - nuvem (Remotion Lambda): arquivos guardados só no navegador (idb:) sobem para o Vercel Blob antes;
 *  - pacote para o computador: os arquivos do navegador vão embutidos no JSON (data:), e o
 *    `npm run render -- pacote.json` gera o MP4.
 */
import { create } from 'zustand';
import { ehLocal, enviarParaNuvem, lerDoNavegador, slug } from '@/lib/armazenamento';
import type { Projeto } from '@/lib/schema';
import { useEditor } from './editor';

export type Qualidade = 'rapida' | 'boa' | 'maxima';
export const ROTULO_QUALIDADE: Record<Qualidade, string> = { rapida: 'Rápida', boa: 'Boa', maxima: 'Máxima' };
export const CRF: Record<Qualidade, number> = { rapida: 28, boa: 20, maxima: 16 };

type Fase = 'parado' | 'enviando' | 'renderizando' | 'pronto' | 'erro';

interface EstadoExportar {
  aberto: boolean;
  fase: Fase;
  progresso: number;
  mensagem: string;
  url: string | null;
  custo: string | null;
}

export const useExportar = create<EstadoExportar>()(() => ({
  aberto: false,
  fase: 'parado',
  progresso: 0,
  mensagem: '',
  url: null,
  custo: null,
}));

const set = (p: Partial<EstadoExportar>) => useExportar.setState(p);
export const abrirExportar = () => set({ aberto: true, ...(useExportar.getState().fase === 'pronto' || useExportar.getState().fase === 'erro' ? { fase: 'parado', progresso: 0, mensagem: '', url: null } : {}) });
export const fecharExportar = () => set({ aberto: false });

/** Todos os endereços de arquivo do projeto, com uma função para trocar cada um. */
function enderecos(p: Projeto) {
  const lista: { url: string; nome: string }[] = [];
  const add = (url: string | null | undefined, nome: string) => url && lista.push({ url, nome });
  add(p.logo, 'logo');
  add(p.narracao.arquivo, 'narracao');
  add(p.trilha.arquivo, slug(p.trilha.nome) || 'trilha');
  p.ativos.personagens.forEach((a) => add(a.url, a.id));
  p.ativos.sons.forEach((a) => add(a.url, a.id));
  return lista;
}

function trocar(p: Projeto, mapa: Map<string, string>): Projeto {
  const t = (u: string | null) => (u && mapa.has(u) ? mapa.get(u)! : u);
  return {
    ...p,
    logo: t(p.logo),
    narracao: { ...p.narracao, arquivo: t(p.narracao.arquivo) },
    trilha: { ...p.trilha, arquivo: t(p.trilha.arquivo) },
    ativos: {
      personagens: p.ativos.personagens.map((a) => ({ ...a, url: t(a.url)! })),
      sons: p.ativos.sons.map((a) => ({ ...a, url: t(a.url)! })),
    },
  };
}

export function arquivosLocais(p: Projeto) {
  return enderecos(p).filter((e) => ehLocal(e.url));
}

const extensao = (tipo: string) => (tipo.includes('png') ? 'png' : tipo.includes('svg') ? 'svg' : tipo.includes('webp') ? 'webp' : tipo.includes('jpeg') ? 'jpg' : tipo.includes('wav') ? 'wav' : tipo.includes('ogg') ? 'ogg' : 'mp3');

/** Sobe para o Vercel Blob o que está só no navegador e já atualiza o projeto (não sobe de novo depois). */
export async function enviarLocaisParaNuvem(aoAndar?: (feitos: number, total: number) => void): Promise<Projeto> {
  const p = useEditor.getState().projeto;
  const locais = arquivosLocais(p);
  const mapa = new Map<string, string>();
  let i = 0;
  for (const e of locais) {
    const blob = await lerDoNavegador(e.url);
    if (!blob) throw new Error(`arquivo “${e.nome}” não está mais neste navegador`);
    mapa.set(e.url, await enviarParaNuvem(blob, `${e.nome}.${extensao(blob.type)}`));
    aoAndar?.(++i, locais.length);
  }
  if (!mapa.size) return p;
  useEditor.getState().alterar((x) => trocar(x, mapa), { origem: 'arquivo' });
  return useEditor.getState().projeto;
}

function paraDataUrl(blob: Blob): Promise<string> {
  return new Promise((ok, erro) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => erro(r.error);
    r.readAsDataURL(blob);
  });
}

/** Pacote para renderizar no computador: JSON com os arquivos do navegador embutidos. */
export async function baixarPacote(nomeArquivo: string, qualidade: Qualidade, fps: number) {
  const p = useEditor.getState().projeto;
  const mapa = new Map<string, string>();
  for (const e of arquivosLocais(p)) {
    const blob = await lerDoNavegador(e.url);
    if (blob) mapa.set(e.url, await paraDataUrl(blob));
  }
  const pacote = { tipo: 'motion-studio-pacote', versao: 1, crf: CRF[qualidade], saida: `${nomeArquivo}.mp4`, projeto: { ...trocar(p, mapa), fps } };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(pacote)], { type: 'application/json' }));
  a.download = `${nomeArquivo}.pacote.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** Renderiza no Remotion Lambda e acompanha o progresso até o link do MP4. */
export async function renderizarNaNuvem(nomeArquivo: string, qualidade: Qualidade, fps: number, temBlob: boolean) {
  const ed = useEditor.getState();
  useEditor.setState({ status: 'exportando' });
  set({ fase: 'enviando', progresso: 0, mensagem: 'preparando os arquivos…', url: null, custo: null });
  try {
    let projeto = ed.projeto;
    if (arquivosLocais(projeto).length) {
      if (!temBlob) throw new Error('há arquivos só neste navegador e o Vercel Blob não está configurado');
      projeto = await enviarLocaisParaNuvem((i, n) => set({ mensagem: `enviando arquivos para a nuvem ${i}/${n}…`, progresso: (0.1 * i) / n }));
    }
    set({ fase: 'renderizando', mensagem: 'começando no Lambda…', progresso: 0.1 });
    const r = await fetch('/api/render', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projeto: { ...projeto, fps }, qualidade, nomeArquivo, base: window.location.origin }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.erro ?? `erro ${r.status}`);
    const { renderId, bucketName } = j as { renderId: string; bucketName: string };
    for (let tentativas = 0; tentativas < 600; tentativas++) {
      await espera(1500);
      const pr = await fetch(`/api/render?renderId=${encodeURIComponent(renderId)}&bucketName=${encodeURIComponent(bucketName)}`, { cache: 'no-store' });
      const pj = await pr.json();
      if (!pr.ok) throw new Error(pj.erro ?? `erro ${pr.status}`);
      if (pj.erro) throw new Error(pj.erro);
      set({ progresso: 0.1 + 0.9 * (pj.progresso ?? 0), mensagem: `renderizando ${Math.round((pj.progresso ?? 0) * 100)}%`, custo: pj.custo });
      if (pj.pronto && pj.url) {
        set({ fase: 'pronto', progresso: 1, url: pj.url, mensagem: 'pronto!' });
        return;
      }
    }
    throw new Error('a renderização demorou demais');
  } catch (e) {
    set({ fase: 'erro', mensagem: e instanceof Error ? e.message : String(e) });
  } finally {
    useEditor.setState({ status: 'salvo' });
  }
}
