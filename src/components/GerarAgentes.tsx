'use client';

import React, { useEffect, useState } from 'react';
import { AGENTES } from '@/lib/agentes';
import { type Brief, ROTULO_TOM, TONS } from '@/lib/agentes-partes';
import { FORMATOS, type Formato } from '@/lib/schema';
import { carregarServicos, fecharGerar, gerarComAgentes, useMontagem } from '@/store/montagem';
import { Icone } from './ui';

const CHAVE = 'motion-studio:brief';
const DURACOES = [10, 15, 20, 30];

type Rascunho = Pick<Brief, 'assunto' | 'narracao' | 'publico' | 'tom' | 'duracao' | 'formato' | 'voz'>;

const PADRAO: Rascunho = { assunto: '', narracao: '', publico: '', tom: 'divertido', duracao: 15, formato: '9:16', voz: true };

function Opcoes<T extends string | number>({ valor, opcoes, rotulo, aoMudar }: { valor: T; opcoes: readonly T[]; rotulo: (v: T) => string; aoMudar: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1">
      {opcoes.map((o) => (
        <button
          key={String(o)}
          type="button"
          onClick={() => aoMudar(o)}
          aria-pressed={o === valor}
          className={`h-7 rounded-md border px-2.5 text-[11.5px] ${
            o === valor ? 'border-ui-acento bg-ui-acento text-white' : 'border-ui-borda text-st-sutil hover:bg-ui-painel2 hover:text-st-texto'
          }`}
        >
          {rotulo(o)}
        </button>
      ))}
    </div>
  );
}

function Rotulo({ children, dica }: { children: React.ReactNode; dica?: string }) {
  return (
    <div className="mb-1 flex items-baseline gap-2">
      <span className="titulo-painel text-[10px] text-st-sutil">{children}</span>
      {dica && <span className="text-[10.5px] text-st-apagado">{dica}</span>}
    </div>
  );
}

/** Janela "Gerar com agentes": o briefing que os 12 agentes vão transformar em vídeo. */
export function GerarAgentes() {
  const aberto = useMontagem((s) => s.modalAberto);
  const servicos = useMontagem((s) => s.servicos);
  const [r, setR] = useState<Rascunho>(PADRAO);

  useEffect(() => {
    if (!aberto) return;
    carregarServicos(true);
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE) ?? 'null');
      if (salvo) setR({ ...PADRAO, ...salvo });
    } catch {
      /* rascunho novo */
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fecharGerar();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [aberto]);

  if (!aberto) return null;
  const muda = (p: Partial<Rascunho>) => setR((x) => ({ ...x, ...p }));
  const valido = r.assunto.trim().length >= 3;

  function gerar(e: React.FormEvent) {
    e.preventDefault();
    if (!valido) return;
    try {
      localStorage.setItem(CHAVE, JSON.stringify(r));
    } catch {
      /* sem armazenamento */
    }
    gerarComAgentes({ ...r, voz: r.voz && !!servicos?.elevenlabs });
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-sm" onClick={fecharGerar}>
      <form
        role="dialog"
        aria-label="Gerar com agentes"
        onSubmit={gerar}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-full w-[560px] max-w-full flex-col overflow-hidden rounded-xl border border-ui-borda bg-ui-painel text-[12px] text-st-texto shadow-2xl"
      >
        <header className="flex items-center gap-2 border-b border-ui-borda px-4 py-3">
          <div className="flex -space-x-1">
            {AGENTES.slice(0, 6).map((a) => (
              <span key={a.id} className="h-3 w-3 rounded-full ring-2 ring-[var(--painel)]" style={{ background: a.cor }} />
            ))}
          </div>
          <span className="text-[13px] font-semibold">Gerar com agentes</span>
          <span className="text-st-apagado">· 12 agentes montam o vídeo ao vivo</span>
          <button type="button" onClick={fecharGerar} className="ml-auto text-[16px] leading-none text-st-sutil hover:text-st-texto" aria-label="Fechar">
            ×
          </button>
        </header>

        <div className="flex min-h-0 flex-col gap-3.5 overflow-y-auto px-4 py-3.5">
          <label className="block">
            <Rotulo dica="produto, oferta, diferencial, contato">Do que é o vídeo?</Rotulo>
            <textarea
              aria-label="Assunto do vídeo"
              autoFocus
              rows={3}
              value={r.assunto}
              onChange={(e) => muda({ assunto: e.target.value })}
              placeholder="Troca de bateria de iPhone em 30 minutos na RBTech, com 3 meses de garantia. WhatsApp 48 99675-3360."
              className="w-full resize-none rounded-md border border-ui-borda bg-ui-fundo px-2.5 py-2 text-[12px] leading-relaxed placeholder:text-st-apagado focus:border-ui-acento focus:outline-none"
            />
          </label>

          <label className="block">
            <Rotulo dica="opcional · vazio = o agente Voz escreve">Narração pronta</Rotulo>
            <textarea
              aria-label="Narração pronta"
              rows={2}
              value={r.narracao}
              onChange={(e) => muda({ narracao: e.target.value })}
              placeholder="Seu celular morre antes do almoço? Na RBTech a troca de bateria sai em trinta minutos."
              className="w-full resize-none rounded-md border border-ui-borda bg-ui-fundo px-2.5 py-2 text-[12px] leading-relaxed placeholder:text-st-apagado focus:border-ui-acento focus:outline-none"
            />
          </label>

          <label className="block">
            <Rotulo dica="opcional">Público</Rotulo>
            <input
              aria-label="Público"
              value={r.publico}
              onChange={(e) => muda({ publico: e.target.value })}
              placeholder="quem tem iPhone com a bateria fraca, em Florianópolis"
              className="h-8 w-full rounded-md border border-ui-borda bg-ui-fundo px-2.5 text-[12px] placeholder:text-st-apagado focus:border-ui-acento focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Rotulo>Tom</Rotulo>
              <Opcoes valor={r.tom} opcoes={TONS} rotulo={(t) => ROTULO_TOM[t]} aoMudar={(tom) => muda({ tom })} />
            </div>
            <div>
              <Rotulo>Duração alvo</Rotulo>
              <Opcoes valor={r.duracao} opcoes={DURACOES} rotulo={(d) => `${d} s`} aoMudar={(duracao) => muda({ duracao })} />
            </div>
            <div>
              <Rotulo>Formato</Rotulo>
              <Opcoes
                valor={r.formato}
                opcoes={Object.keys(FORMATOS) as Formato[]}
                rotulo={(f) => (f === '9:16' ? '9:16 Reels' : f === '16:9' ? '16:9' : '4:5 Feed')}
                aoMudar={(formato) => muda({ formato })}
              />
            </div>
            <div>
              <Rotulo>Voz</Rotulo>
              <label className={`flex h-7 items-center gap-2 text-[11.5px] ${servicos?.elevenlabs ? '' : 'opacity-50'}`}>
                <input
                  type="checkbox"
                  aria-label="Gerar a voz com ElevenLabs"
                  disabled={!servicos?.elevenlabs}
                  checked={r.voz && !!servicos?.elevenlabs}
                  onChange={(e) => muda({ voz: e.target.checked })}
                  className="accent-[var(--acento)]"
                />
                gerar a narração com ElevenLabs
              </label>
            </div>
          </div>

          <div className="rounded-lg border border-ui-borda bg-ui-fundo px-3 py-2 text-[11.5px] leading-relaxed" data-servicos>
            <div className="flex items-center gap-2">
              <span className={`h-1.5 w-1.5 rounded-full ${servicos?.claude ? 'bg-[#A3E635]' : 'bg-[#FACC15]'}`} />
              {servicos === null ? (
                <span className="text-st-apagado">verificando os serviços…</span>
              ) : servicos.claude ? (
                <span>
                  Claude conectado <span className="num text-st-apagado">· {servicos.modelo}</span>
                </span>
              ) : (
                <span>
                  <b>Modo demonstração</b> <span className="text-st-sutil">— sem ANTHROPIC_API_KEY os agentes usam regras simples.</span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className={`h-1.5 w-1.5 rounded-full ${servicos?.elevenlabs ? 'bg-[#A3E635]' : 'bg-st-apagado'}`} />
              {servicos?.elevenlabs ? (
                <span>ElevenLabs conectado · voz real com o tempo de cada palavra</span>
              ) : (
                <span className="text-st-sutil">Sem ELEVENLABS_API_KEY: sem áudio de voz, o tempo das palavras é estimado.</span>
              )}
            </div>
          </div>
        </div>

        <footer className="flex items-center gap-2 border-t border-ui-borda px-4 py-3">
          <span className="text-[11px] text-st-apagado">Substitui as cenas atuais · ⌘Z desfaz tudo de uma vez</span>
          <button type="button" onClick={fecharGerar} className="ml-auto h-8 rounded-md border border-ui-borda px-3 text-st-sutil hover:bg-ui-painel2">
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!valido}
            className="flex h-8 items-center gap-1.5 rounded-md bg-ui-acento px-3.5 font-semibold text-white shadow-lg shadow-black/30 hover:brightness-110 disabled:opacity-40"
          >
            <Icone nome="brilho" /> Gerar com 12 agentes
          </button>
        </footer>
      </form>
    </div>
  );
}
