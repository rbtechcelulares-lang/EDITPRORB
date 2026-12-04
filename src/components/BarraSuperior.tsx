'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AGENTES } from '@/lib/agentes';
import { lerJsonDoEditor } from '@/lib/prompt-json';
import { ESTADOS_PERSONAGEM, FORMATOS, type Formato } from '@/lib/schema';
import { PERSONAGENS_EMBUTIDOS } from '@/remotion/personagens';
import {
  adicionarSomNoPlayhead,
  aplicarPersonagem,
  ATALHOS,
  dividirNoPlayhead,
  duplicarCenaAtual,
  excluirCenaAtual,
  novaCena,
  removerSelecao,
} from '@/store/acoes';
import { enviarSons, enviarTrilha } from '@/store/ativos';
import { useCenaSelecionada, useEditor } from '@/store/editor';
import { abrirGerar, carregarServicos, gerarComAgentes, gerarPorComando, novoVisual, outraVersao, useMontagem } from '@/store/montagem';
import { LOOKS } from '@/lib/direcao';
import { abrirExportar } from '@/store/exportar';
import { abrirRBTech } from '@/store/rbtech';
import { Exportar } from './Exportar';
import { PresetRBTech } from './PresetRBTech';
import { GerarAgentes } from './GerarAgentes';
import { Icone } from './ui';

interface ItemMenu {
  rotulo?: string;
  atalho?: string;
  acao?: () => void;
  desabilitado?: boolean;
  dica?: string;
  marcado?: boolean;
  separador?: boolean;
}

export function BarraSuperior() {
  const projeto = useEditor((s) => s.projeto);
  const modo = useEditor((s) => s.modo);
  const status = useEditor((s) => s.status);
  const cena = useCenaSelecionada();
  const podeDesfazer = useEditor((s) => s.passado.length > 0);
  const podeRefazer = useEditor((s) => s.futuro.length > 0);
  const temSelecao = useEditor((s) => s.selecao !== null);
  const areaSeguraLigada = useEditor((s) => s.areaSegura);
  const st = useEditor.getState;
  const [aviso, setAviso] = useState<string | null>(null);
  const [verAtalhos, setVerAtalhos] = useState(false);
  const arquivo = useRef<HTMLInputElement>(null);
  const sons = useRef<HTMLInputElement>(null);
  const trilha = useRef<HTMLInputElement>(null);
  const ocupado = useMontagem((s) => s.gerando || s.ajustando);
  const temPedido = useMontagem((s) => !!s.ultimoPedido);
  const acoesAgentes = useMontagem((s) => s.acoes);
  const agentesProntos = useEditor((s) => AGENTES.filter((a) => (s.progresso[a.id] ?? 0) >= 100).length);

  function avisar(msg: string) {
    setAviso(msg);
    window.setTimeout(() => setAviso(null), Math.max(2600, msg.length * 50));
  }

  function baixarJson() {
    const blob = new Blob([JSON.stringify(projeto, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${projeto.nome}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  /** Projeto pronto abre na hora; um prompt (.json com "assunto") vai para os 12 agentes montarem. */
  async function abrirJson(f: File) {
    let texto: string;
    try {
      texto = await f.text();
    } catch {
      return avisar('Não consegui ler esse arquivo');
    }
    const r = lerJsonDoEditor(texto);
    if (r.tipo === 'erro') return avisar(r.mensagem);
    if (r.tipo === 'projeto') {
      st().carregarProjeto(r.projeto);
      return avisar(`Projeto “${r.projeto.nome}” aberto`);
    }
    if (ocupado) return avisar('Espere os agentes terminarem o vídeo atual');
    avisar(`Prompt “${r.brief.nome || f.name.replace(/\.json$/i, '')}”: os agentes estão montando o vídeo`);
    gerarComAgentes(r.brief);
  }

  function baixarPromptExemplo() {
    const a = document.createElement('a');
    a.href = '/exemplos/anuncio-reparo-simples.json';
    a.download = 'anuncio-reparo-simples.json';
    a.click();
  }

  async function sair() {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/login';
  }

  const setFormato = (formato: Formato) => st().atualizarProjeto((p) => ({ ...p, formato }));

  const menus: { nome: string; itens: ItemMenu[] }[] = [
    {
      nome: 'Arquivo',
      itens: [
        { rotulo: 'Novo anúncio RBTech…', acao: abrirRBTech },
        {
          rotulo: 'Projeto de exemplo',
          acao: () => {
            if (confirm('Trocar o projeto atual pelo exemplo de 3 cenas?')) st().restaurarExemplo();
          },
        },
        { rotulo: 'Abrir JSON… (projeto ou prompt)', acao: () => arquivo.current?.click() },
        { rotulo: 'Baixar JSON', acao: baixarJson },
        { rotulo: 'Baixar prompt de exemplo (reparo)', acao: baixarPromptExemplo },
        { separador: true },
        ...(Object.keys(FORMATOS) as Formato[]).map((f) => ({
          rotulo: `Formato ${FORMATOS[f].rotulo}`,
          marcado: projeto.formato === f,
          acao: () => setFormato(f),
        })),
        { separador: true },
        { rotulo: 'Sair', acao: sair },
      ],
    },
    {
      nome: 'Editar',
      itens: [
        { rotulo: 'Desfazer', atalho: '⌘Z', desabilitado: !podeDesfazer, acao: () => st().desfazer() },
        { rotulo: 'Refazer', atalho: '⇧⌘Z', desabilitado: !podeRefazer, acao: () => st().refazer() },
        { separador: true },
        { rotulo: 'Apagar o selecionado', atalho: 'Del', desabilitado: !temSelecao, acao: removerSelecao },
      ],
    },
    {
      nome: 'Cena',
      itens: [
        { rotulo: 'Nova cena no fim', acao: novaCena },
        { rotulo: 'Duplicar cena', atalho: '⌘D', acao: duplicarCenaAtual },
        { rotulo: 'Dividir no playhead', atalho: 'S', acao: dividirNoPlayhead },
        { rotulo: 'Excluir cena', desabilitado: projeto.cenas.length <= 1, dica: projeto.cenas.length <= 1 ? 'única cena' : undefined, acao: excluirCenaAtual },
        { separador: true },
        ...(['claro', 'escuro'] as const).map((f) => ({
          rotulo: `Fundo ${f}`,
          marcado: cena?.fundo === f,
          acao: () => cena && st().atualizarCena(cena.id, { fundo: f }),
        })),
        {
          rotulo: 'Fundo cor sólida (destaque)',
          marcado: !!cena && cena.fundo.startsWith('#'),
          acao: () => cena && st().atualizarCena(cena.id, { fundo: projeto.paleta.destaque }),
        },
      ],
    },
    {
      nome: 'Personagem',
      itens: [
        {
          rotulo: 'Criar personagem com IA…',
          acao: () => document.querySelector<HTMLInputElement>('[aria-label="Descreva um personagem novo"]')?.focus(),
        },
        {
          rotulo: 'Buscar emoji na biblioteca…',
          acao: () => document.querySelector<HTMLInputElement>('[aria-label="Buscar emoji"]')?.focus(),
        },
        { separador: true },
        ...Object.entries(PERSONAGENS_EMBUTIDOS).map(([id, p]) => ({
          rotulo: p.nome,
          marcado: cena?.personagem?.id === id,
          acao: () => cena && aplicarPersonagem(cena.id, id),
        })),
        { separador: true },
        ...ESTADOS_PERSONAGEM.map((e) => ({
          rotulo: `Estado: ${e}`,
          marcado: cena?.personagem?.estado === e,
          desabilitado: !cena?.personagem,
          acao: () => cena?.personagem && st().atualizarCena(cena.id, { personagem: { ...cena.personagem, estado: e } }),
        })),
      ],
    },
    {
      nome: 'Som',
      itens: [
        { rotulo: 'Adicionar efeito no playhead', acao: () => adicionarSomNoPlayhead() },
        { rotulo: 'Enviar efeitos sonoros…', acao: () => sons.current?.click() },
        { rotulo: 'Enviar trilha…', acao: () => trilha.current?.click() },
        { separador: true },
        {
          rotulo: 'Ducking da trilha sob a voz',
          marcado: projeto.trilha.ducking,
          acao: () => st().atualizarProjeto((p) => ({ ...p, trilha: { ...p.trilha, ducking: !p.trilha.ducking } })),
        },
      ],
    },
    {
      nome: 'Agentes',
      itens: [
        { rotulo: 'Gerar com agentes…', desabilitado: ocupado, acao: abrirGerar },
        {
          rotulo: 'Chat de ajustes',
          acao: () => document.querySelector<HTMLInputElement>('input[aria-label="Pedido de ajuste"]')?.focus(),
        },
      ],
    },
    {
      nome: 'Visual',
      itens: [
        { rotulo: 'Novo visual sorteado (instantâneo)', desabilitado: ocupado, acao: () => novoVisual() },
        { rotulo: 'Outra versão completa (agentes refazem tudo)', desabilitado: ocupado || !temPedido, acao: () => outraVersao() },
        { separador: true },
        ...LOOKS.map((l) => ({
          rotulo: `${l.nome} · ${l.descricao.split(/[,.:]/)[0]}`,
          marcado: projeto.estilo.look === l.nome,
          desabilitado: ocupado,
          acao: () => novoVisual(l.id),
        })),
      ],
    },
    {
      nome: 'Exibir',
      itens: [
        { rotulo: 'Modo Studio (tela larga)', marcado: modo === 'studio', acao: () => st().setModo('studio') },
        { rotulo: 'Modo Prisma (empilhado)', marcado: modo === 'prisma', acao: () => st().setModo('prisma') },
        { separador: true },
        { rotulo: 'Área segura (Reels/Stories)', marcado: areaSeguraLigada, acao: () => st().setAreaSegura(!areaSeguraLigada) },
        { rotulo: 'Atalhos do teclado', acao: () => setVerAtalhos(true) },
      ],
    },
  ];

  const montando = status === 'montando';
  const exportando = status === 'exportando';

  return (
    <header className="relative z-30 flex h-11 shrink-0 items-center gap-3 border-b border-ui-borda bg-ui-fundo px-3">
      <div className="flex items-center gap-2 pr-1">
        <div className="grid h-6 w-6 place-items-center rounded-md bg-gradient-to-br from-st-roxoClaro to-[#2F6BFF]">
          <svg viewBox="0 0 24 24" className="h-2.5 w-2.5 fill-white">
            <path d="M7 4.5v15l12-7.5z" />
          </svg>
        </div>
        <span className="hidden whitespace-nowrap text-[13px] font-semibold tracking-tight xl:block">Motion Studio</span>
      </div>

      <Menus menus={menus} />

      <div className="flex-1 md:hidden" />
      <div className="mx-auto hidden min-w-0 items-center gap-2 text-[12px] md:flex">
        <NomeProjeto />
        <span className="text-st-apagado">·</span>
        {montando ? (
          <span className="flex items-center gap-1.5 text-[#A3E635]">
            <span className="pulsar h-1.5 w-1.5 rounded-full bg-[#A3E635]" /> montando ao vivo
            <span className="num text-st-sutil" data-status-montagem>
              · {agentesProntos}/12 agentes · {acoesAgentes} ações
            </span>
          </span>
        ) : (
          <span className="whitespace-nowrap text-st-sutil">
            salvo · <span className="num">{projeto.cenas.length}</span> cenas
            {projeto.estilo.look && projeto.estilo.look !== 'clássico' && (
              <span className="hidden xl:inline" data-look-atual>
                {' '}
                · look <b className="font-semibold text-st-texto">{projeto.estilo.look}</b>
              </span>
            )}
          </span>
        )}
      </div>

      <BarraComando />
      <StatusIA />

      <div className="hidden items-center -space-x-1.5 2xl:flex" title="Agentes">
        {AGENTES.map((a) => (
          <span
            key={a.id}
            title={`${a.nome}: ${a.faz}`}
            className="grid h-[22px] w-[22px] place-items-center rounded-full text-[9px] font-bold text-black/80 ring-2 ring-[var(--fundo)]"
            style={{ background: a.cor }}
          >
            {a.nome[0]}
          </span>
        ))}
      </div>

      <button
        onClick={() => novoVisual()}
        disabled={ocupado}
        title="Novo visual: sorteia outro look (fundo, fonte, destaque, paleta, layouts, transições) e veste o vídeo atual. Instantâneo e grátis; Ctrl+Z desfaz."
        className="flex h-7 items-center gap-1.5 rounded-md border border-ui-borda px-2.5 text-[12px] text-st-texto hover:bg-ui-painel2 disabled:opacity-50"
        data-novo-visual
      >
        <Icone nome="raio" /> <span className="hidden lg:inline">Novo visual</span>
      </button>
      {temPedido && (
        <button
          onClick={() => outraVersao()}
          disabled={ocupado}
          title="Outra versão: os agentes refazem o último pedido com outra direção de arte, outro ângulo de roteiro e personagens novos"
          className="hidden h-7 items-center gap-1.5 rounded-md border border-ui-borda px-2.5 text-[12px] text-st-texto hover:bg-ui-painel2 disabled:opacity-50 md:flex"
          data-outra-versao
        >
          <Icone nome="brilho" /> <span className="hidden xl:inline">Outra versão</span>
        </button>
      )}
      <button
        onClick={abrirGerar}
        disabled={ocupado}
        title="Gerar um vídeo novo com os 12 agentes"
        className="flex h-7 items-center gap-1.5 rounded-md border border-ui-acento px-2.5 text-[12px] font-semibold text-st-texto hover:bg-ui-painel2 disabled:opacity-50"
      >
        <Icone nome="brilho" /> <span className="hidden lg:inline">Gerar com agentes</span>
      </button>
      <button
        onClick={async () => {
          await navigator.clipboard?.writeText(window.location.origin);
          avisar('Link do Motion Studio copiado');
        }}
        className="flex h-7 items-center gap-1.5 rounded-md border border-ui-borda px-2.5 text-[12px] text-st-texto hover:bg-ui-painel2"
      >
        <Icone nome="compartilhar" /> <span className="hidden lg:inline">Compartilhar</span>
      </button>
      <button
        onClick={abrirExportar}
        className="flex h-7 items-center gap-1.5 rounded-md bg-ui-acento px-3 text-[12px] font-semibold text-white shadow-lg shadow-black/30 hover:brightness-110"
      >
        <Icone nome="exportar" /> {exportando ? 'Exportando…' : 'Exportar'}
      </button>

      <input
        ref={arquivo}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) abrirJson(f);
          e.target.value = '';
        }}
      />

      <input
        ref={sons}
        type="file"
        accept="audio/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const fs = Array.from(e.target.files ?? []);
          if (fs.length) enviarSons(fs).then(() => avisar(`${fs.length} som(ns) na biblioteca`));
          e.target.value = '';
        }}
      />
      <input
        ref={trilha}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) enviarTrilha(f).then(() => avisar('Trilha trocada'));
          e.target.value = '';
        }}
      />

      {verAtalhos && <Atalhos fechar={() => setVerAtalhos(false)} />}
      <GerarAgentes />
      <Exportar />
      <PresetRBTech />

      {aviso && (
        <div className="absolute right-3 top-12 rounded-lg border border-ui-borda bg-ui-painel2 px-3 py-2 text-[12px] text-st-texto shadow-xl">
          {aviso}
        </div>
      )}
    </header>
  );
}

function NomeProjeto() {
  const nome = useEditor((s) => s.projeto.nome);
  const atualizar = useEditor((s) => s.atualizarProjeto);
  return (
    <input
      value={nome}
      onChange={(e) => atualizar((p) => ({ ...p, nome: e.target.value.replace(/[^\w\-]/g, '_') }))}
      spellCheck={false}
      className="num w-[130px] min-w-0 rounded bg-transparent px-1 text-right text-[12px] font-semibold text-st-texto outline-none hover:bg-ui-painel2 focus:bg-ui-painel2"
      title="Nome do projeto (vira o nome do arquivo exportado)"
    />
  );
}

function Menus({ menus }: { menus: { nome: string; itens: ItemMenu[] }[] }) {
  const [aberto, setAberto] = useState<string | null>(null);
  const raiz = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node)) setAberto(null);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(null);
    window.addEventListener('pointerdown', fora);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('pointerdown', fora);
      window.removeEventListener('keydown', esc);
    };
  }, [aberto]);

  return (
    <nav ref={raiz} className="flex items-center">
      {menus.map((m) => (
        <div key={m.nome} className="relative">
          <button
            onClick={() => setAberto(aberto === m.nome ? null : m.nome)}
            onPointerEnter={() => aberto && setAberto(m.nome)}
            className={`rounded px-2 py-1 text-[12px] transition ${aberto === m.nome ? 'bg-ui-painel2 text-st-texto' : 'text-st-sutil hover:text-st-texto'}`}
          >
            {m.nome}
          </button>
          {aberto === m.nome && (
            <div className="absolute left-0 top-full mt-1 min-w-[230px] rounded-lg border border-ui-borda bg-ui-painel2 p-1 shadow-2xl shadow-black/60">
              {m.itens.map((it, i) =>
                it.separador ? (
                  <div key={i} className="my-1 h-px bg-ui-borda" />
                ) : (
                  <button
                    key={i}
                    disabled={it.desabilitado}
                    title={it.dica}
                    onClick={() => {
                      it.acao?.();
                      setAberto(null);
                    }}
                    className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[12px] text-st-texto hover:bg-ui-acento hover:text-white disabled:cursor-not-allowed disabled:text-st-apagado disabled:hover:bg-transparent"
                  >
                    <span className="w-3 text-[11px]">{it.marcado ? '✓' : ''}</span>
                    <span className="flex-1">{it.rotulo}</span>
                    {it.dica && <span className="text-[10px] text-st-apagado">{it.dica}</span>}
                    {it.atalho && !it.dica && <span className="num text-[10px] text-st-apagado">{it.atalho}</span>}
                  </button>
                ),
              )}
            </div>
          )}
        </div>
      ))}
    </nav>
  );
}

function Atalhos({ fechar }: { fechar: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fechar();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [fechar]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 backdrop-blur-sm" onClick={fechar}>
      <div
        role="dialog"
        aria-label="Atalhos do teclado"
        onClick={(e) => e.stopPropagation()}
        className="w-[420px] rounded-xl border border-ui-borda bg-ui-painel p-4 text-[12px] text-st-texto shadow-2xl"
      >
        <div className="mb-3 flex items-center">
          <span className="titulo-painel text-[10.5px] text-st-sutil">Atalhos do teclado</span>
          <button onClick={fechar} className="ml-auto text-st-sutil hover:text-st-texto" aria-label="Fechar">
            ×
          </button>
        </div>
        <div className="grid grid-cols-[120px_1fr] gap-x-3 gap-y-1.5">
          {ATALHOS.map(([tecla, faz]) => (
            <React.Fragment key={tecla}>
              <span className="num text-right text-[11px] text-st-texto">
                <kbd className="rounded border border-ui-borda bg-ui-painel2 px-1.5 py-px">{tecla}</kbd>
              </span>
              <span className="text-st-sutil">{faz}</span>
            </React.Fragment>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-st-apagado">Na timeline: arraste clipes e bordas; Alt desliga o ímã. Ctrl + rolagem dá zoom.</p>
      </div>
    </div>
  );
}

/** Mostra se o Claude (IA) e a voz estão ligados no servidor; clique para checar de novo. */
function StatusIA() {
  const servicos = useMontagem((s) => s.servicos);
  useEffect(() => {
    carregarServicos(true);
    // a chave pode entrar na Vercel com a aba aberta: checa de novo quando a aba volta ao foco
    const aoVoltar = () => document.visibilityState === 'visible' && carregarServicos(true);
    document.addEventListener('visibilitychange', aoVoltar);
    return () => document.removeEventListener('visibilitychange', aoVoltar);
  }, []);
  if (!servicos) return null;
  const ia = servicos.claude;
  const titulo = [
    servicos.claude ? `IA ligada: os 12 agentes usam o Claude (${servicos.modelo})` : 'Modo demonstração: o servidor não tem ANTHROPIC_API_KEY (na Vercel: Settings → Environment Variables, depois Redeploy)',
    servicos.elevenlabs ? 'Voz: ElevenLabs ligado' : 'Voz: sem ELEVENLABS_API_KEY (vídeo sem narração falada)',
    'Clique para checar de novo',
  ].join('\n');
  return (
    <button
      onClick={() => carregarServicos(true)}
      title={titulo}
      data-status-ia={ia ? 'ligada' : 'demo'}
      className={`hidden h-7 shrink-0 items-center gap-1.5 rounded-md border px-2 text-[11px] font-semibold md:flex ${
        ia ? 'border-[#A3E635]/40 text-[#A3E635]' : 'border-[#FACC15]/40 text-[#FACC15]'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${ia ? 'bg-[#A3E635]' : 'bg-[#FACC15]'}`} />
      {ia ? 'IA ligada' : 'Modo demo'}
      {!servicos.elevenlabs && <span className="font-normal text-st-apagado">· sem voz</span>}
    </button>
  );
}

/** Comando: descreva o vídeo numa frase e os 12 agentes montam (formato, tom e duração saem da própria frase). */
function BarraComando() {
  const [texto, setTexto] = useState('');
  const ocupado = useMontagem((s) => s.gerando || s.ajustando);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (texto.trim().length < 3 || ocupado) return;
        gerarPorComando(texto);
        setTexto('');
      }}
      title="Ex.: “vídeo de 20 s da troca de tela de iPhone em 1 hora, tom urgente” · substitui as cenas atuais (⌘Z desfaz)"
      className="hidden h-7 w-[min(340px,28vw)] items-center gap-1.5 rounded-md border border-ui-borda bg-ui-painel px-2 focus-within:border-ui-acento lg:flex"
      data-barra-comando
    >
      <span className="text-[var(--acento2)]">
        <Icone nome="brilho" />
      </span>
      <input
        aria-label="Comando para criar o vídeo"
        value={texto}
        disabled={ocupado}
        onChange={(e) => setTexto(e.target.value)}
        placeholder={ocupado ? 'Os agentes estão montando…' : 'Descreva o vídeo e aperte Enter'}
        className="h-full min-w-0 flex-1 bg-transparent text-[12px] text-st-texto outline-none placeholder:text-st-apagado disabled:cursor-wait"
      />
      <kbd className="num rounded border border-ui-borda px-1 text-[9.5px] text-st-apagado">↵</kbd>
    </form>
  );
}
