'use client';

/**
 * Arquivos enviados (personagens, sons, trilha, narração, logo).
 * Com Vercel Blob configurado vão para a nuvem (URL pública, serve para exportar).
 * Sem ele ficam no próprio navegador (IndexedDB) e o projeto guarda "idb:<chave>".
 */

const BANCO = 'motion-studio';
const GAVETA = 'arquivos';

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const r = indexedDB.open(BANCO, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(GAVETA);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}

async function transacao<T>(modo: IDBTransactionMode, fn: (g: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir();
  return new Promise((ok, erro) => {
    const t = db.transaction(GAVETA, modo);
    const r = fn(t.objectStore(GAVETA));
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}

export const ehLocal = (url: string | null | undefined): url is string => !!url && url.startsWith('idb:');

export async function guardarNoNavegador(arquivo: Blob): Promise<string> {
  const chave = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  await transacao('readwrite', (g) => g.put(arquivo, chave));
  return `idb:${chave}`;
}

export async function lerDoNavegador(url: string): Promise<Blob | null> {
  if (!ehLocal(url)) return null;
  return (await transacao('readonly', (g) => g.get(url.slice(4)))) ?? null;
}

export async function apagarDoNavegador(url: string) {
  if (ehLocal(url)) await transacao('readwrite', (g) => g.delete(url.slice(4)));
}

let nuvem: Promise<boolean> | null = null;
export function temNuvem(): Promise<boolean> {
  nuvem ??= fetch('/api/ativos')
    .then((r) => (r.ok ? r.json() : { nuvem: false }))
    .then((j) => !!j.nuvem)
    .catch(() => false);
  return nuvem;
}

export async function enviarParaNuvem(arquivo: Blob, nome: string): Promise<string> {
  const { upload } = await import('@vercel/blob/client');
  const r = await upload(`motion-studio/${nome}`, arquivo, { access: 'public', handleUploadUrl: '/api/ativos' });
  return r.url;
}

/** Guarda o arquivo (nuvem se houver; senão no navegador) e devolve a URL para o projeto. */
export async function guardarArquivo(arquivo: File | Blob, nome = (arquivo as File).name ?? 'arquivo'): Promise<string> {
  if (await temNuvem()) {
    try {
      return await enviarParaNuvem(arquivo, nome);
    } catch (e) {
      console.warn('Vercel Blob falhou, guardando no navegador:', e);
    }
  }
  return guardarNoNavegador(arquivo);
}

/* ───────── idb: → blob: (para o player) ───────── */

const cache = new Map<string, Promise<string>>();

export function urlParaTocar(url: string): Promise<string> {
  if (!ehLocal(url)) return Promise.resolve(url);
  let p = cache.get(url);
  if (!p) {
    p = lerDoNavegador(url).then((b) => (b ? URL.createObjectURL(b) : ''));
    cache.set(url, p);
  }
  return p;
}

/** Duração de um áudio em segundos. */
export function duracaoDoAudio(src: string): Promise<number> {
  return new Promise((ok) => {
    const a = new Audio();
    a.preload = 'metadata';
    a.onloadedmetadata = () => ok(Number.isFinite(a.duration) ? a.duration : 0);
    a.onerror = () => ok(0);
    a.src = src;
  });
}

/** nome-de-arquivo.png → "nome-de-arquivo" com só letras, números e hífen */
export function slug(nome: string) {
  return (
    nome
      .replace(/\.[a-z0-9]+$/i, '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'arquivo'
  );
}
