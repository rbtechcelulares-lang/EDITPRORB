'use client';

import React from 'react';
import { CATEGORIAS_EMOJI, EMOJIS } from '@/lib/emojis';
import { EXEMPLOS_INTERFACE } from '@/lib/interface';
import { type Cena, ESTADOS_PERSONAGEM, palavrasDoTexto } from '@/lib/schema';
import { corDoSom } from '@/lib/sons';
import { coresDaCena } from '@/remotion/cores';
import { PERSONAGENS_EMBUTIDOS } from '@/remotion/personagens';
import { adicionarSomNoPlayhead } from '@/store/acoes';
import { type CamadaId, useCenaSelecionada, useEditor } from '@/store/editor';
import { Miniatura } from './Miniatura';
import { Icone, Painel } from './ui';

const COR_TRILHA: Record<CamadaId, string> = {
  fundo: '#8B5CF6',
  personagem: '#F472B6',
  texto: '#FACC15',
  interface: '#22D3EE',
  som: '#FB923C',
};

const NOME: Record<CamadaId, string> = {
  texto: 'Texto',
  interface: 'Interface',
  personagem: 'Personagem',
  som: 'Som',
  fundo: 'Fundo',
};

const ORDEM: CamadaId[] = ['texto', 'interface', 'personagem', 'som', 'fundo'];

const campo =
  'num h-[22px] min-w-0 rounded border border-ui-borda bg-ui-fundo px-1.5 text-[11px] text-st-texto outline-none focus:border-[var(--acento2)]';

/**
 * Camadas da cena atual. Clique numa camada para editar ali mesmo
 * (texto, interface, personagem, sons, fundo). Olho esconde no preview; cadeado trava.
 */
export function Camadas({ className = '' }: { className?: string }) {
  const cena = useCenaSelecionada();
  const projeto = useEditor((s) => s.projeto);
  const camada = useEditor((s) => s.camadaSelecionada);
  const ocultas = useEditor((s) => s.ocultas);
  const travadas = useEditor((s) => s.travadas);
  if (!cena) return null;
  const idx = projeto.cenas.findIndex((c) => c.id === cena.id);
  const st = useEditor.getState;

  return (
    <Painel
      titulo="Camadas"
      className={className}
      direita={
        <span className="num text-[10.5px]">
          cena {String(idx + 1).padStart(2, '0')} · <span className="text-st-texto">{cena.nome}</span>
        </span>
      }
      corpoClassName="overflow-y-auto py-1"
    >
      {ORDEM.map((id) => {
        const ativa = camada === id;
        const oculta = ocultas.includes(id);
        const travada = travadas.includes(id);
        const vazia =
          id === 'texto' ? !cena.texto : id === 'interface' ? !cena.interface : id === 'personagem' ? !cena.personagem : id === 'som' ? !cena.sons.length : false;
        return (
          <div
            key={id}
            data-camada={id}
            onClick={() => st().selecionarCamada(id)}
            className={`group grid min-h-[27px] w-full cursor-pointer grid-cols-[18px_74px_minmax(0,1fr)_38px] items-center gap-1.5 px-3 py-[3px] text-left text-[11.5px] transition ${
              ativa ? 'bg-ui-painel2' : 'hover:bg-white/[0.03]'
            }`}
            style={ativa ? { boxShadow: `inset 2px 0 0 ${COR_TRILHA[id]}` } : undefined}
          >
            <span style={{ color: COR_TRILHA[id], opacity: oculta ? 0.35 : 1 }}>
              <Icone nome={id} />
            </span>
            <span className={oculta ? 'text-st-apagado line-through' : 'text-st-sutil'}>{NOME[id]}</span>
            <span className={`min-w-0 text-st-texto ${vazia && !ativa ? 'opacity-45' : ''} ${oculta ? 'opacity-50' : ''}`}>
              {ativa && !travada ? <Editor camada={id} cena={cena} /> : <Valor camada={id} cena={cena} />}
            </span>
            <span className="flex justify-end gap-1.5">
              <button
                title={oculta ? 'Mostrar no preview' : 'Esconder no preview (não muda a exportação)'}
                aria-pressed={oculta}
                onClick={(e) => {
                  e.stopPropagation();
                  st().alternarOculta(id);
                }}
                className={oculta ? 'text-[#FACC15]' : 'text-st-apagado opacity-60 hover:text-st-texto group-hover:opacity-100'}
              >
                <Icone nome="olho" className="h-3 w-3" />
              </button>
              <button
                title={travada ? 'Destravar' : 'Travar (não deixa editar nem arrastar)'}
                aria-pressed={travada}
                onClick={(e) => {
                  e.stopPropagation();
                  st().alternarTravada(id);
                }}
                className={travada ? 'text-[#FACC15]' : 'text-st-apagado opacity-60 hover:text-st-texto group-hover:opacity-100'}
              >
                <Icone nome="cadeado" className="h-3 w-3" />
              </button>
            </span>
          </div>
        );
      })}
    </Painel>
  );
}

/* ───────────── leitura ───────────── */

function Valor({ camada, cena }: { camada: CamadaId; cena: Cena }) {
  const projeto = useEditor((s) => s.projeto);
  switch (camada) {
    case 'texto':
      return cena.texto ? (
        <span className="block truncate">
          {palavrasDoTexto(cena.texto).map((p, i) => (
            <span key={i} style={p.destaque ? { color: '#FACC15', textDecoration: 'underline', textUnderlineOffset: 2 } : undefined}>
              {p.palavra}{' '}
            </span>
          ))}
        </span>
      ) : (
        <span className="text-st-apagado">—</span>
      );
    case 'interface':
      return <span className="num block truncate">{cena.interface ?? '—'}</span>;
    case 'personagem':
      return cena.personagem ? (
        <span className="flex min-w-0 items-center gap-1.5">
          <Miniatura id={cena.personagem.id} estado={cena.personagem.estado} projeto={projeto} className="h-4 w-4" />
          <span className="truncate">
            {cena.personagem.id} <span className="text-st-apagado">· {cena.personagem.estado}</span>
          </span>
        </span>
      ) : (
        <span className="text-st-apagado">—</span>
      );
    case 'som':
      return (
        <span className="flex min-w-0 items-center gap-1">
          {cena.sons.map((s, i) => (
            <span key={i} className="h-2 w-2 shrink-0 rotate-45 rounded-[1px]" style={{ background: corDoSom(s.nome) }} title={`${s.nome} @ ${s.tempo.toFixed(2)}`} />
          ))}
          <span className="ml-1 truncate text-st-sutil">
            {cena.sons.length} {cena.sons.length === 1 ? 'efeito' : 'efeitos'}
          </span>
        </span>
      );
    case 'fundo': {
      const cores = coresDaCena(cena, projeto.paleta);
      return (
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm ring-1 ring-white/20" style={{ background: cores.fundo }} />
          <span className="num">{cena.fundo}</span>
        </span>
      );
    }
  }
}

/* ───────────── edição ───────────── */

function Editor({ camada, cena }: { camada: CamadaId; cena: Cena }) {
  const projeto = useEditor((s) => s.projeto);
  const selecao = useEditor((s) => s.selecao);
  const atualizar = (patch: Partial<Cena>) => useEditor.getState().atualizarCena(cena.id, patch);
  const parar = (e: React.SyntheticEvent) => e.stopPropagation();

  switch (camada) {
    case 'texto':
      return (
        <input
          aria-label="Texto da cena"
          className={`${campo} w-full font-sans`}
          value={cena.texto}
          placeholder="use *asteriscos* na palavra-destaque"
          title="Use *asteriscos* para marcar a palavra-destaque"
          onClick={parar}
          onChange={(e) => atualizar({ texto: e.target.value })}
        />
      );
    case 'interface':
      return (
        <>
          <input
            aria-label="Interface da cena"
            className={`${campo} w-full`}
            list="exemplos-interface"
            value={cena.interface ?? ''}
            placeholder="bateria 12%, contador 100→12…"
            onClick={parar}
            onChange={(e) => atualizar({ interface: e.target.value.trim() ? e.target.value : null })}
          />
          <datalist id="exemplos-interface">
            {EXEMPLOS_INTERFACE.map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </>
      );
    case 'personagem': {
      const opcoes = [
        ...Object.entries(PERSONAGENS_EMBUTIDOS).map(([id, p]) => ({ id, nome: p.nome })),
        ...projeto.ativos.personagens.map((a) => ({ id: a.id, nome: a.nome })),
      ];
      const grupos = Object.entries(CATEGORIAS_EMOJI).map(([cat, c]) => ({ nome: `${c.glyph} ${c.nome}`, itens: EMOJIS.filter((e) => e.categoria === cat) }));
      return (
        <span className="flex min-w-0 items-center gap-1" onClick={parar}>
          {cena.personagem && <Miniatura id={cena.personagem.id} estado={cena.personagem.estado} projeto={projeto} className="h-4 w-4 shrink-0" />}
          <select
            aria-label="Personagem"
            className={`${campo} flex-1 cursor-pointer`}
            value={cena.personagem?.id ?? ''}
            onChange={(e) =>
              atualizar({ personagem: e.target.value ? { id: e.target.value, estado: cena.personagem?.estado ?? 'quicar' } : null })
            }
          >
            <option value="">— nenhum</option>
            <optgroup label="Do projeto">
              {opcoes.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.id}
                </option>
              ))}
            </optgroup>
            {grupos.map((g) => (
              <optgroup key={g.nome} label={g.nome}>
                {g.itens.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.glyph} {e.id}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {cena.personagem && (
            <select
              aria-label="Estado do personagem"
              className={`${campo} w-[78px] cursor-pointer`}
              value={cena.personagem.estado}
              onChange={(e) => atualizar({ personagem: { ...cena.personagem!, estado: e.target.value as (typeof ESTADOS_PERSONAGEM)[number] } })}
            >
              {ESTADOS_PERSONAGEM.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>
          )}
        </span>
      );
    }
    case 'som':
      return (
        <span className="flex min-w-0 flex-wrap items-center gap-1" onClick={parar}>
          {cena.sons.map((s, i) => {
            const escolhido = selecao?.tipo === 'som' && selecao.cenaId === cena.id && selecao.indice === i;
            return (
              <button
                key={i}
                onClick={() => useEditor.getState().selecionar({ tipo: 'som', cenaId: cena.id, indice: i })}
                title={`${s.nome} @ ${s.tempo.toFixed(2)}s — edite na barra da timeline`}
                className={`num flex items-center gap-1 rounded px-1 text-[10px] ${escolhido ? 'bg-white/15 text-st-texto' : 'bg-ui-fundo text-st-sutil hover:text-st-texto'}`}
              >
                <span className="h-1.5 w-1.5 rotate-45 rounded-[1px]" style={{ background: corDoSom(s.nome) }} />
                {s.nome.replace(/-\d+$/, '')}
              </button>
            );
          })}
          <button
            onClick={() => adicionarSomNoPlayhead()}
            title="Adicionar efeito no playhead"
            className="grid h-4 w-4 place-items-center rounded bg-ui-fundo text-st-sutil hover:text-st-texto"
          >
            <Icone nome="mais" className="h-2.5 w-2.5" />
          </button>
        </span>
      );
    case 'fundo': {
      const hex = /^#[0-9a-f]{6}$/i.test(cena.fundo) ? cena.fundo : cena.fundo === 'escuro' ? projeto.paleta.escuro : projeto.paleta.claro;
      return (
        <span className="flex items-center gap-1" onClick={parar}>
          {(['claro', 'escuro'] as const).map((f) => (
            <button
              key={f}
              onClick={() => atualizar({ fundo: f })}
              className={`rounded px-1.5 py-px text-[10.5px] ${cena.fundo === f ? 'bg-white/15 text-st-texto' : 'text-st-sutil hover:text-st-texto'}`}
            >
              {f}
            </button>
          ))}
          <label
            title="Cor sólida"
            className={`relative flex cursor-pointer items-center gap-1 rounded px-1 py-px text-[10.5px] ${cena.fundo.startsWith('#') ? 'bg-white/15 text-st-texto' : 'text-st-sutil'}`}
          >
            <span className="h-3 w-3 rounded-sm ring-1 ring-white/25" style={{ background: hex }} />
            <span className="num">{cena.fundo.startsWith('#') ? cena.fundo : 'cor'}</span>
            <input
              aria-label="Cor do fundo"
              type="color"
              value={hex}
              onChange={(e) => atualizar({ fundo: e.target.value.toUpperCase() })}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
        </span>
      );
    }
  }
}
