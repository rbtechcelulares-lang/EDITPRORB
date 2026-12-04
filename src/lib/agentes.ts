/**
 * Os 12 agentes. Cada um altera SOMENTE a sua parte do JSON do projeto (campo `parte`).
 */
export const AGENTES = [
  { id: 'cenas', nome: 'Cenas', cor: '#8B5CF6', parte: 'cenas[].id/nome/em/dura', faz: 'divide a narração em cenas pelos timestamps das palavras' },
  { id: 'texto', nome: 'Texto', cor: '#FACC15', parte: 'cenas[].texto', faz: 'texto em tela e palavra-destaque' },
  { id: 'voz', nome: 'Voz', cor: '#A3E635', parte: 'narracao', faz: 'gera ou alinha a narração (ElevenLabs)' },
  { id: 'personagem', nome: 'Personagem', cor: '#F472B6', parte: 'cenas[].personagem', faz: 'personagem e expressão de cada cena' },
  { id: 'interface', nome: 'Interface', cor: '#22D3EE', parte: 'cenas[].interface', faz: 'cartão de UI de cada cena' },
  { id: 'anim', nome: 'Anim', cor: '#3B82F6', parte: 'cenas[].movimento.preset/saida, animTexto', faz: 'presets de entrada e saída' },
  { id: 'fisica', nome: 'Física', cor: '#10B981', parte: 'cenas[].movimento.mola/squash', faz: 'squash & stretch e molas' },
  { id: 'som', nome: 'Som', cor: '#FB923C', parte: 'cenas[].sons, trilha', faz: 'efeitos nos impactos da fala + ducking' },
  { id: 'luz', nome: 'Luz', cor: '#FEF3C7', parte: 'cenas[].luz', faz: 'brilhos, sombras suaves e glow' },
  { id: 'camera', nome: 'Câmera', cor: '#EF4444', parte: 'cenas[].camera/transicao', faz: 'zoom, pan e transições' },
  { id: 'cor', nome: 'Cor', cor: '#D946EF', parte: 'paleta, cenas[].fundo', faz: 'paleta, fundo e cor do destaque' },
  { id: 'revisao', nome: 'Revisão', cor: '#94A3B8', parte: '(somente leitura)', faz: 'valida tudo e escreve "revisão ok"' },
] as const;

export type AgenteId = (typeof AGENTES)[number]['id'];

export function agente(id: string) {
  const base = id.replace(/-\d+$/, '');
  return AGENTES.find((a) => a.id === base) ?? AGENTES[AGENTES.length - 1];
}

/** "som" + 3 → "som-03" */
export function instancia(id: AgenteId, n: number) {
  return `${id}-${String(n).padStart(2, '0')}`;
}
