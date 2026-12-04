'use client';

import React, { useEffect } from 'react';
import { tocarOuPausar } from '@/lib/player';
import { useEditor } from '@/store/editor';
import { AgentesLog } from './AgentesLog';
import { AgentesProgresso } from './AgentesProgresso';
import { BarraSuperior } from './BarraSuperior';
import { Biblioteca, BibliotecaFaixa } from './Biblioteca';
import { Camadas } from './Camadas';
import { CodigoPainel } from './CodigoPainel';
import { CoresProjeto } from './CoresProjeto';
import { Movimento } from './Movimento';
import { Palco } from './Palco';
import { Timeline } from './Timeline';

/** Raiz do editor: escolhe o modo (Studio ou Prisma) pelo menu Exibir. */
export default function Editor() {
  const modo = useEditor((s) => s.modo);
  useAtalhos();
  return modo === 'prisma' ? <LayoutPrisma /> : <LayoutStudio />;
}

/** Atalhos básicos (os demais — J/K/L, setas por quadro, desfazer — chegam na etapa 2). */
function useAtalhos() {
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      if (alvo.closest('input, textarea, select, [contenteditable], .monaco-editor')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        tocarOuPausar();
      }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, []);
}

/** Modo Studio: tela larga, tema escuro roxo. */
function LayoutStudio() {
  return (
    <div className="tema-studio flex h-screen flex-col overflow-hidden bg-ui-fundo text-st-texto">
      <BarraSuperior />
      <div
        className="grid min-h-0 flex-1 gap-1.5 p-1.5"
        style={{ gridTemplateColumns: 'minmax(210px, 236px) minmax(0, 1fr) minmax(300px, 25vw) minmax(240px, 264px)' }}
      >
        <Biblioteca />
        <div className="flex min-h-0 min-w-0 flex-col gap-1.5">
          <Palco variante="studio" className="min-h-0 flex-1" />
          <div className="grid h-[200px] shrink-0 grid-cols-2 gap-1.5">
            <Camadas />
            <AgentesLog />
          </div>
        </div>
        <CodigoPainel />
        <div className="flex min-h-0 flex-col gap-1.5">
          <Movimento className="shrink-0" />
          <CoresProjeto className="shrink-0" />
          <AgentesProgresso className="min-h-0 flex-1" />
        </div>
      </div>
      <div className="h-[244px] shrink-0 px-1.5 pb-1.5">
        <Timeline className="h-full" />
      </div>
    </div>
  );
}

/** Modo Prisma: empilhado, bom para tablet e tela estreita. */
function LayoutPrisma() {
  return (
    <div className="tema-prisma flex h-screen flex-col overflow-hidden bg-ui-fundo text-st-texto">
      <BarraSuperior />
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-2.5 p-2.5">
          <Palco variante="prisma" className="h-[min(58vh,640px)] min-h-[300px]" />
          <div className="grid gap-2.5 md:grid-cols-2">
            <Camadas className="h-[210px]" />
            <AgentesLog className="h-[210px]" />
          </div>
          <Timeline className="h-[244px]" />
          <BibliotecaFaixa className="h-[140px]" />
        </div>
      </main>
    </div>
  );
}
