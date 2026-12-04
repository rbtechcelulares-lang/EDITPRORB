'use client';

/** Modelo RBTech: janela, rascunho salvo e os dois jeitos de montar (pronto ou com os agentes). */
import { create } from 'zustand';
import { guardarArquivo } from '@/lib/armazenamento';
import { briefRBTech, narracaoRBTech, type Oferta, OfertaSchema, projetoRBTech } from '@/lib/rbtech';
import { buscar, pausar } from './acoes';
import { enviarLogo, enviarPersonagens } from './ativos';
import { useEditor } from './editor';
import { anotarLog, base64ParaBlob, carregarServicos, gerarComAgentes } from './montagem';

export const CHAVE_RASCUNHO_RBTECH = 'motion-studio:rbtech';

export const useRBTech = create<{ aberto: boolean; montando: boolean }>()(() => ({ aberto: false, montando: false }));
export const abrirRBTech = () => useRBTech.setState({ aberto: true });
export const fecharRBTech = () => useRBTech.setState({ aberto: false });

export interface PedidoRBTech {
  oferta: Oferta;
  fotos: File[];
  logo: File | null;
  destaque: string;
  escuro: string;
  modo: 'pronto' | 'agentes';
  /** com os agentes: a narração vai pronta (modelo da loja) ou a IA escreve */
  narracaoPronta: boolean;
  voz: boolean;
}

export async function montarRBTech(pedido: PedidoRBTech) {
  const oferta = OfertaSchema.parse(pedido.oferta);
  const ed = useEditor.getState;
  useRBTech.setState({ montando: true });
  try {
    // marca primeiro: paleta, logo e fotos do aparelho (as fotos viram personagens)
    ed().alterar((p) => ({ ...p, formato: '9:16', paleta: { ...p.paleta, destaque: pedido.destaque, escuro: pedido.escuro } }), { origem: 'arquivo' });
    if (pedido.logo) await enviarLogo(pedido.logo);
    const antes = new Set(ed().projeto.ativos.personagens.map((a) => a.id));
    if (pedido.fotos.length) await enviarPersonagens(pedido.fotos);
    const novas = ed().projeto.ativos.personagens.filter((a) => !antes.has(a.id)).map((a) => a.id);
    // sem foto nova, usa as fotos que já estavam na biblioteca
    const fotos = novas.length ? novas : ed().projeto.ativos.personagens.map((a) => a.id);
    fecharRBTech();

    if (pedido.modo === 'agentes') {
      await gerarComAgentes({ ...briefRBTech(oferta, pedido.narracaoPronta), voz: pedido.voz });
      return;
    }

    // pronto: monta na hora; com ElevenLabs, troca o tempo estimado pelo da voz real
    pausar();
    const chave = `gesto:rbtech-${Date.now()}`;
    ed().alterar((p) => projetoRBTech(oferta, p, fotos), { origem: 'agente', chave });
    useEditor.setState({ cenaSelecionadaId: 's1', selecao: null, log: [] });
    anotarLog('você', `modelo RBTech: ${oferta.modelo}`, { tipo: 'voce' });
    anotarLog('cenas-01', `montou ${ed().projeto.cenas.length} cenas do modelo RBTech`);
    buscar(0);
    const servicos = await carregarServicos();
    if (pedido.voz && servicos.elevenlabs) {
      const texto = narracaoRBTech(oferta);
      try {
        const r = await fetch('/api/voz', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texto }) });
        const j = await r.json();
        if (!r.ok) throw new Error(j.erro ?? `erro ${r.status}`);
        const arquivo = await guardarArquivo(base64ParaBlob(j.audio, 'audio/mpeg'), `${ed().projeto.nome}-voz.mp3`);
        ed().alterar(
          (p) => {
            const q = projetoRBTech(oferta, p, fotos, j.palavras);
            return { ...q, narracao: { ...q.narracao, arquivo, voz: j.voz } };
          },
          { origem: 'agente', chave },
        );
        anotarLog('voz-01', `gerou a voz (${j.voz}) · ${j.palavras.length} palavras`);
      } catch (e) {
        anotarLog('voz-01', `ElevenLabs falhou (${e instanceof Error ? e.message : e}) — tempo estimado`, { tipo: 'erro' });
      }
    } else {
      anotarLog('voz-01', 'tempo da fala estimado (sem ElevenLabs)');
    }
    anotarLog('revisao-01', 'revisão ok');
  } finally {
    useRBTech.setState({ montando: false });
  }
}
