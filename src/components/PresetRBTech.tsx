'use client';

import React, { useEffect, useRef, useState } from 'react';
import { narracaoRBTech, type Oferta, OfertaSchema, WHATSAPP_RBTECH } from '@/lib/rbtech';
import { useEditor } from '@/store/editor';
import { carregarServicos, useMontagem } from '@/store/montagem';
import { CHAVE_RASCUNHO_RBTECH, fecharRBTech, montarRBTech, useRBTech } from '@/store/rbtech';
import { Icone } from './ui';

const PADRAO: Oferta = {
  modelo: '',
  armazenamento: '128 GB',
  condicao: 'seminovo',
  bateria: 89,
  precoVista: '',
  precoParcelado: '',
  garantia: '3 meses',
  aceitaTroca: true,
  whatsapp: WHATSAPP_RBTECH,
};

const campo = 'h-8 w-full rounded-md border border-ui-borda bg-ui-fundo px-2.5 text-[12px] text-st-texto placeholder:text-st-apagado focus:border-ui-acento focus:outline-none';

function Campo({ rotulo, children, dica }: { rotulo: string; children: React.ReactNode; dica?: string }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 flex items-baseline gap-1.5">
        <span className="titulo-painel text-[10px] text-st-sutil">{rotulo}</span>
        {dica && <span className="text-[10px] text-st-apagado">{dica}</span>}
      </span>
      {children}
    </label>
  );
}

/** Modelo pronto RBTech: anúncio 9:16 de um aparelho, com os cartões da loja e o CTA do WhatsApp. */
export function PresetRBTech() {
  const aberto = useRBTech((s) => s.aberto);
  const montando = useRBTech((s) => s.montando);
  const servicos = useMontagem((s) => s.servicos);
  const paleta = useEditor((s) => s.projeto.paleta);
  const fotosNoProjeto = useEditor((s) => s.projeto.ativos.personagens.length);
  const [o, setO] = useState<Oferta>(PADRAO);
  const [fotos, setFotos] = useState<File[]>([]);
  const [logo, setLogo] = useState<File | null>(null);
  const [cores, setCores] = useState({ destaque: paleta.destaque, escuro: paleta.escuro });
  const [narracaoPronta, setNarracaoPronta] = useState(true);
  const [voz, setVoz] = useState(true);
  const selFotos = useRef<HTMLInputElement>(null);
  const selLogo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!aberto) return;
    carregarServicos(true);
    setCores({ destaque: useEditor.getState().projeto.paleta.destaque, escuro: useEditor.getState().projeto.paleta.escuro });
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE_RASCUNHO_RBTECH) ?? 'null');
      if (salvo) setO({ ...PADRAO, ...salvo });
    } catch {
      /* rascunho novo */
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fecharRBTech();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [aberto]);

  if (!aberto) return null;
  const muda = (p: Partial<Oferta>) => setO((x) => ({ ...x, ...p }));
  const valido = OfertaSchema.safeParse(o).success;
  const roteiro = valido ? narracaoRBTech(OfertaSchema.parse(o)) : '';

  function montar(modo: 'pronto' | 'agentes') {
    if (!valido || montando) return;
    try {
      localStorage.setItem(CHAVE_RASCUNHO_RBTECH, JSON.stringify(o));
    } catch {
      /* sem armazenamento */
    }
    montarRBTech({ oferta: o, fotos, logo, ...cores, modo, narracaoPronta, voz: voz && !!servicos?.elevenlabs });
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-sm" onClick={() => !montando && fecharRBTech()}>
      <form
        role="dialog"
        aria-label="Modelo RBTech"
        onSubmit={(e) => {
          e.preventDefault();
          montar('pronto');
        }}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-full w-[620px] max-w-full flex-col overflow-hidden rounded-xl border border-ui-borda bg-ui-painel text-[12px] text-st-texto shadow-2xl"
      >
        <header className="flex items-center gap-2 border-b border-ui-borda px-4 py-3">
          <span className="grid h-5 w-5 place-items-center rounded bg-ui-acento text-[10px] font-bold text-white">RB</span>
          <span className="text-[13px] font-semibold">Anúncio RBTech</span>
          <span className="text-st-apagado">· 9:16 · cartões da loja · fim “Chama no WhatsApp”</span>
          <button type="button" onClick={fecharRBTech} className="ml-auto text-[16px] leading-none text-st-sutil hover:text-st-texto" aria-label="Fechar">
            ×
          </button>
        </header>

        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-4 py-3.5">
          <div className="grid grid-cols-[1.6fr_1fr] gap-3">
            <Campo rotulo="Aparelho">
              <input aria-label="Modelo do aparelho" autoFocus value={o.modelo} onChange={(e) => muda({ modelo: e.target.value })} placeholder="iPhone 13 Pro" className={campo} />
            </Campo>
            <Campo rotulo="Armazenamento">
              <input aria-label="Armazenamento" value={o.armazenamento} onChange={(e) => muda({ armazenamento: e.target.value })} placeholder="128 GB" className={campo} />
            </Campo>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Campo rotulo="Condição">
              <div className="flex gap-1">
                {(['seminovo', 'novo'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={o.condicao === c}
                    onClick={() => muda({ condicao: c, bateria: c === 'novo' ? null : o.bateria ?? 89 })}
                    className={`h-8 flex-1 rounded-md border text-[11.5px] capitalize ${o.condicao === c ? 'border-ui-acento bg-ui-acento text-white' : 'border-ui-borda text-st-sutil hover:bg-ui-painel2'}`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </Campo>
            <Campo rotulo="Saúde da bateria" dica="%">
              <input
                aria-label="Saúde da bateria"
                inputMode="numeric"
                value={o.bateria ?? ''}
                onChange={(e) => muda({ bateria: e.target.value ? Math.min(100, Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1)) : null })}
                placeholder={o.condicao === 'novo' ? '—' : '89'}
                className={campo}
              />
            </Campo>
            <Campo rotulo="Garantia">
              <input aria-label="Garantia" value={o.garantia} onChange={(e) => muda({ garantia: e.target.value })} placeholder="3 meses" className={campo} />
            </Campo>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Preço à vista">
              <input aria-label="Preço à vista" value={o.precoVista} onChange={(e) => muda({ precoVista: e.target.value })} placeholder="R$ 3.499" className={campo} />
            </Campo>
            <Campo rotulo="Parcelado">
              <input aria-label="Preço parcelado" value={o.precoParcelado} onChange={(e) => muda({ precoParcelado: e.target.value })} placeholder="12x de R$ 320" className={campo} />
            </Campo>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="WhatsApp">
              <input aria-label="WhatsApp" value={o.whatsapp} onChange={(e) => muda({ whatsapp: e.target.value })} className={`${campo} num`} />
            </Campo>
            <label className="flex items-end gap-2 pb-2 text-[11.5px]">
              <input type="checkbox" aria-label="Aceita troca" checked={o.aceitaTroca} onChange={(e) => muda({ aceitaTroca: e.target.checked })} className="accent-[var(--acento)]" />
              aceitamos seu usado na troca
            </label>
          </div>

          <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-3">
            <Campo rotulo="Fotos do aparelho" dica="frente, verso, cores">
              <input ref={selFotos} type="file" accept="image/png,image/webp,image/jpeg,image/svg+xml" multiple hidden onChange={(e) => setFotos([...(e.target.files ?? [])])} />
              <button type="button" onClick={() => selFotos.current?.click()} className={`${campo} flex items-center gap-1.5 text-left text-st-sutil hover:bg-ui-painel2`}>
                <Icone nome="upload" /> {fotos.length ? `${fotos.length} foto(s)` : fotosNoProjeto ? `usar as ${fotosNoProjeto} da biblioteca` : 'enviar PNG (fundo transparente)'}
              </button>
            </Campo>
            <Campo rotulo="Logo">
              <input ref={selLogo} type="file" accept="image/*" hidden onChange={(e) => setLogo(e.target.files?.[0] ?? null)} />
              <button type="button" onClick={() => selLogo.current?.click()} className={`${campo} flex items-center gap-1.5 truncate text-left text-st-sutil hover:bg-ui-painel2`}>
                <Icone nome="upload" /> {logo ? logo.name : useEditor.getState().projeto.logo ? 'manter a atual' : 'enviar'}
              </button>
            </Campo>
            <Campo rotulo="Cores da marca">
              <div className="flex h-8 items-center gap-2">
                <input type="color" aria-label="Cor de destaque" value={cores.destaque} onChange={(e) => setCores((c) => ({ ...c, destaque: e.target.value.toUpperCase() }))} className="h-7 w-9 cursor-pointer rounded border border-ui-borda bg-transparent" />
                <input type="color" aria-label="Cor escura" value={cores.escuro} onChange={(e) => setCores((c) => ({ ...c, escuro: e.target.value.toUpperCase() }))} className="h-7 w-9 cursor-pointer rounded border border-ui-borda bg-transparent" />
                <span className="num text-[10.5px] text-st-apagado">{cores.destaque}</span>
              </div>
            </Campo>
          </div>

          {roteiro && (
            <div className="rounded-lg border border-ui-borda bg-ui-fundo px-3 py-2" data-roteiro-rbtech>
              <div className="titulo-painel mb-1 text-[10px] text-st-sutil">Narração do modelo</div>
              <p className="text-[11.5px] leading-relaxed text-st-texto">{roteiro}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px]">
            <label className={`flex items-center gap-1.5 ${servicos?.elevenlabs ? '' : 'opacity-50'}`}>
              <input type="checkbox" aria-label="Voz com ElevenLabs" disabled={!servicos?.elevenlabs} checked={voz && !!servicos?.elevenlabs} onChange={(e) => setVoz(e.target.checked)} className="accent-[var(--acento)]" />
              voz com ElevenLabs
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" aria-label="IA escreve a narração" checked={!narracaoPronta} onChange={(e) => setNarracaoPronta(!e.target.checked)} className="accent-[var(--acento)]" />
              com os agentes, a IA escreve a narração
            </label>
          </div>
        </div>

        <footer className="flex items-center gap-2 border-t border-ui-borda px-4 py-3">
          <span className="text-[11px] text-st-apagado">Substitui as cenas · ⌘Z desfaz</span>
          <button
            type="button"
            onClick={() => montar('agentes')}
            disabled={!valido || montando}
            title="Os 12 agentes montam ao vivo a partir destes dados"
            className="ml-auto flex h-8 items-center gap-1.5 rounded-md border border-ui-acento px-3 text-st-texto hover:bg-ui-painel2 disabled:opacity-40"
          >
            <Icone nome="brilho" /> Montar com os agentes
          </button>
          <button
            type="submit"
            disabled={!valido || montando}
            className="flex h-8 items-center gap-1.5 rounded-md bg-ui-acento px-3.5 font-semibold text-white shadow-lg shadow-black/30 hover:brightness-110 disabled:opacity-40"
          >
            <Icone nome="raio" /> {montando ? 'Montando…' : 'Montar agora'}
          </button>
        </footer>
      </form>
    </div>
  );
}
