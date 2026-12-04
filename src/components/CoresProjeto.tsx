'use client';

import React, { useState } from 'react';
import { useEditor } from '@/store/editor';
import { Painel } from './ui';

type Chave = 'destaque' | 'claro' | 'escuro' | 'texto' | `extra-${number}`;

/** Paleta clicável: clique numa cor para ver e trocar o hex (o preview muda na hora). */
export function CoresProjeto({ className = '' }: { className?: string }) {
  const paleta = useEditor((s) => s.projeto.paleta);
  const atualizar = useEditor((s) => s.atualizarProjeto);
  const [sel, setSel] = useState<Chave>('destaque');

  const lista: { chave: Chave; nome: string; cor: string }[] = [
    { chave: 'destaque', nome: 'destaque', cor: paleta.destaque },
    { chave: 'claro', nome: 'claro', cor: paleta.claro },
    { chave: 'escuro', nome: 'escuro', cor: paleta.escuro },
    { chave: 'texto', nome: 'texto', cor: paleta.texto },
    ...paleta.extras.map((cor, i) => ({ chave: `extra-${i}` as Chave, nome: `extra ${i + 1}`, cor })),
  ];
  const atual = lista.find((l) => l.chave === sel) ?? lista[0];

  function trocar(cor: string) {
    atualizar((p) => {
      const pal = { ...p.paleta, extras: [...p.paleta.extras] };
      if (sel.startsWith('extra-')) pal.extras[Number(sel.slice(6))] = cor;
      else pal[sel as 'destaque' | 'claro' | 'escuro' | 'texto'] = cor;
      return { ...p, paleta: pal };
    });
  }

  return (
    <Painel titulo="Cores do projeto" className={className} corpoClassName="px-3 py-2.5">
      <div className="grid grid-cols-8 gap-1.5">
        {lista.map((l) => (
          <button
            key={l.chave}
            title={`${l.nome} · ${l.cor}`}
            onClick={() => setSel(l.chave)}
            className={`aspect-square rounded-md ring-1 ring-white/10 transition ${sel === l.chave ? 'scale-110 ring-2 ring-white' : 'hover:scale-105'}`}
            style={{ background: l.cor }}
          />
        ))}
      </div>
      <div className="mt-2.5 flex items-center gap-2 text-[11px]">
        <label className="relative h-6 w-6 cursor-pointer overflow-hidden rounded-md ring-1 ring-white/15" style={{ background: atual.cor }}>
          <input type="color" value={atual.cor} onChange={(e) => trocar(e.target.value.toUpperCase())} className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
        <span className="text-st-sutil">{atual.nome}</span>
        <span className="num ml-auto text-st-texto">{atual.cor.toUpperCase()}</span>
      </div>
    </Painel>
  );
}
