/** Tipos de arrasto (HTML5 drag & drop) da biblioteca para a timeline e o palco. */
export const TIPO_ARRASTO_SOM = 'application/x-motion-som';
export const TIPO_ARRASTO_PERSONAGEM = 'application/x-motion-personagem';

export function aceitaArrasto(e: { dataTransfer: DataTransfer }) {
  const t = e.dataTransfer.types;
  return t.includes(TIPO_ARRASTO_SOM) || t.includes(TIPO_ARRASTO_PERSONAGEM);
}
