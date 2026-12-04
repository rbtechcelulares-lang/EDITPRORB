/**
 * Os agentes no servidor: cada etapa é UMA chamada ao Claude com saída estruturada
 * (zod → JSON Schema). A chave fica só no servidor (ANTHROPIC_API_KEY).
 */
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { CAMPOS_DO_AGENTE, type Brief, type Etapa, type Saida, SAIDAS } from '../agentes-partes';
import { EXEMPLOS_INTERFACE } from '../interface';
import { ESTADOS_PERSONAGEM, ESTILOS_TEXTO, LAYOUTS, PRESETS_MOVIMENTO, SAIDAS as SAIDAS_PERSONAGEM, TRANSICOES } from '../schema';

export const MODELO = process.env.ANTHROPIC_MODEL || 'claude-opus-5-5';
/** modelos que aceitam o fallback automático do servidor quando um pedido é recusado */
const COM_FALLBACK = ['claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5', 'claude-fable-5-2', 'claude-fable-5-1'];

export const temClaude = () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

let cliente: Anthropic | null = null;
const api = () => (cliente ??= new Anthropic({ timeout: 150_000, maxRetries: 2 }));

export class ErroAgente extends Error {}

const SISTEMA = `Você é um dos 12 agentes do Motion Studio, um editor de comerciais motion (personagens 3D fofos, texto cinético, cartões de interface e efeitos sonoros) gerados por código com Remotion.

O vídeo é um JSON único. Cada agente altera SOMENTE a sua parte; o app descarta qualquer outra mudança:
- cenas: divide a narração em cenas (nome, início, duração)
- texto: texto em tela de cada cena, com UMA palavra-destaque entre *asteriscos*
- voz: escreve a narração (o ElevenLabs gera o áudio com o tempo de cada palavra)
- personagem: personagem e estado de cada cena
- interface: cartão de UI de cada cena
- anim: entrada/saída do personagem e estilo de animação do texto
- física: mola (rigidez/amortecimento) e squash & stretch
- som: efeitos sonoros nos impactos da fala + volume da trilha e ducking
- luz: glow, sombra e brilho
- câmera: zoom, pan e transição de entrada
- cor: paleta e fundo de cada cena
- revisão: só lê e confere

Princípios:
- Público brasileiro, português do Brasil, tom de anúncio de redes sociais (Reels/Stories/TikTok): direto, ritmado, sem clichê vazio.
- Tudo acompanha a voz: cada cena começa quando a sua fala começa; efeitos caem nas palavras de impacto.
- Texto em tela é curto (até 6 palavras) e complementa a fala, sem repeti-la inteira.
- Não invente preços, números, prazos ou condições que não estejam no briefing ou na narração.
- Se o briefing trouxer "instrucoes" ou "cenas" (dicas por cena, na ordem: texto, cartao, personagem), siga as que tocam a sua parte: são pedidos do usuário.
- O briefing traz "direcao": a direção de arte SORTEADA para este vídeo (look, ângulo do roteiro, layouts, fundos, transições, estilos de texto, movimentos e o traço dos personagens novos). Ela existe para cada vídeo sair diferente do anterior, no nível dos anúncios das grandes marcas no Instagram: siga o que toca a sua parte e evite escolhas genéricas e repetidas.
- Responda apenas no formato JSON pedido; ids de cena, de personagem e de som devem ser exatamente os do contexto.`;

const lista = (xs: readonly string[]) => xs.map((x) => `"${x}"`).join(', ');

const INSTRUCOES: Record<Exclude<Etapa, 'ajuste'>, string> = {
  roteiro: `Você é o agente VOZ. Escreva a narração do comercial a partir do briefing.
- Cerca de 2,6 palavras por segundo para caber na duração alvo (o contexto traz "palavrasAlvo").
- Primeira frase é o gancho (prende em 1 segundo); depois o benefício concreto; termine com a chamada para ação.
- Frases curtas, fáceis de falar em voz alta. Sem emojis, hashtags, listas ou indicações de cena.
- Se o briefing já trouxer contato (WhatsApp, endereço), use exatamente como veio.
- Use o ângulo criativo de "direcao.angulo" no gancho e na estrutura (POV, pergunta, contagem, antes e depois, mito, segredo, desafio, história de cliente). Fuja de aberturas batidas como "Olha só" ou "Você sabia".
"nome": nome curto do projeto em minúsculas com hífens (ex.: "bateria-nova").`,
  cenas: `Você é o agente CENAS. Divida a narração em 3 a 6 cenas, uma ideia por cena, cortando em fins de frase ou pausas naturais.
O contexto traz "palavras" numeradas (índice: palavra@segundos). Para cada cena, devolva um nome curto (1 ou 2 palavras, ex.: "Gancho", "Virada", "Chamada") e "ultimaPalavra" = índice da última palavra da cena.
Os índices devem crescer e a última cena termina na última palavra. A última cena é a chamada para ação.
Se o briefing trouxer "cenas" (dicas por cena), faça exatamente esse número de cenas, cada uma com a fala que combina com a sua dica.`,
  texto: `Você é o agente TEXTO. Para cada cena, escreva o texto em tela: até 6 palavras, legível no celular, reforçando a fala daquela cena.
Marque exatamente UMA palavra ou expressão curta de destaque com asteriscos, de preferência a mais forte da fala (ex.: "Bateria nova em *30 minutos*").`,
  personagem: `Você é o agente PERSONAGEM. Para cada cena escolha o personagem (id exato) e o estado, ou null para a cena sem personagem.
Onde procurar, nesta ordem:
1. "personagensDisponiveis": os enviados pelo usuário (fotos de aparelhos, mascote) são os protagonistas, use-os nas cenas principais; depois os desenhados do app (pilha, celular, relógio…).
2. "emojis": a biblioteca com centenas de personagens por categoria ("id: etiquetas"). Escolha o que melhor conta a fala da cena (ex.: fala de conserto → "ferramentas" ou "tecnico"; de rapidez → "foguete"; de oferta → "fogo" ou "megafone").
3. Personagens NOVOS desenhados do zero: se "briefing.criarPersonagens" for true, peça de 2 a 3 em "novos" (ids "novo-1", "novo-2", "novo-3") para as ideias centrais do vídeo (o problema, a solução, o produto, o mascote), cada um com uma descrição visual concreta (o que é, pose, expressão, cores) no traço de "direcao.tracoDosPersonagensNovos", e use esses ids nas cenas principais; a biblioteca fica para apoio. Se for false, só crie quando nada da biblioteca representar algo central (no máximo 2); na dúvida, "novos": [].
Estados: ${lista(ESTADOS_PERSONAGEM)} — parado (calmo), quicar (animado), balancar (leve), tremer (problema/medo), tonto (confuso), dormir (cansado/lento), comemorar (vitória/fim).
Varie entre cenas quando fizer sentido; não repita o mesmo emoji em cenas seguidas.`,
  interface: `Você é o agente INTERFACE. Para cada cena, um cartão de UI que reforce a fala, ou null quando não acrescentar nada.
Use exatamente uma destas sintaxes (troque os valores): ${EXEMPLOS_INTERFACE.map((x) => `"${x}"`).join(', ')}.
Preço, saúde de bateria, armazenamento, garantia e números só se estiverem no briefing ou na fala. Não repita o mesmo cartão em cenas seguidas.`,
  anim: `Você é o agente ANIM. Para cada cena escolha:
- preset de entrada do personagem: ${lista(PRESETS_MOVIMENTO)} (quica = cai quicando, pop = cresce elástico, balanca = entra balançando, desliza = entra de lado, rola = entra rolando, nenhum = parado);
- saida no fim da cena: ${lista(SAIDAS_PERSONAGEM)};
- estiloTexto: ${lista(ESTILOS_TEXTO)} (palavra = uma a uma junto com a voz, linha = a frase sobe inteira, gigante = palavra enorme, maquina = máquina de escrever).
Prefira os estilos de "direcao.estilosDeTextoDoLook" e os movimentos de "direcao.movimentosDoLook". Varie para dar ritmo; a última cena não sai (saida "nenhuma").`,
  fisica: `Você é o agente FÍSICA. Para cada cena, a mola do movimento e o squash & stretch:
- rigidez 40–400 (alto = rápido e seco), amortecimento 4–40 (baixo = quica mais), squash 0–0.6 (0 = rígido; 0.15–0.3 = desenho animado).
Combine com o tom: divertido = elástico; premium = suave e contido; urgente = rápido.`,
  som: `Você é o agente SOM. Coloque 1 a 3 efeitos por cena nos impactos da fala, usando o tempo ABSOLUTO em segundos (cada palavra da "fala" vem como palavra@segundo).
Boas práticas: whoosh/swish na troca de cena (no início da cena), impacto/ding/pop na palavra de destaque, caixa registradora em preço, notificação em mensagem, sucesso no fim do vídeo. Não exagere.
"nome" deve ser um id de "sonsDisponiveis". volumeDb entre -12 e 0. trilhaVolumeDb entre -20 e -8 e ducking (abaixar a trilha sob a voz) normalmente true.`,
  luz: `Você é o agente LUZ. Para cada cena: glow 0–1 (halo do destaque), sombra 0–1 (sombra suave do personagem) e brilho (reflexo que passa) true/false.
Use brilho nos momentos de revelação e no fim; sem exagero em todas as cenas.`,
  camera: `Você é o agente CÂMERA. Para cada cena: o "layout" (a composição), zoom ao fim da cena (1.0–1.2, empurrão lento), panX/panY em px (-60 a 60) e a transição de ENTRADA da cena: ${lista(TRANSICOES)} com transicaoDura 0.2–0.6 s.
Layouts: ${lista(LAYOUTS)} — padrao (personagem em cima, texto embaixo), invertido (texto em cima, personagem embaixo), texto-gigante (a frase ocupa a tela, personagem pequeno no canto: ótimo para gancho e números), personagem-gigante (personagem enorme, texto embaixo: ótimo para produto e emoção), lado (personagem de um lado, cartão do outro, texto alinhado à esquerda).
Siga "direcao.layoutsSugeridos" na ordem das cenas, trocando só quando a fala pedir outra composição; não repita o mesmo layout em cenas seguidas. Prefira as transições de "direcao.transicoesDoLook". A primeira cena entra com "corte".`,
  cor: `Você é o agente COR. Devolva a paleta (destaque, claro, escuro, texto em #RRGGBB) e o fundo de cada cena: "claro", "escuro", "destaque" ou um #RRGGBB.
A paleta atual já veio da direção de arte sorteada: devolva a mesma, mudando só o que faltar de contraste ("texto" escuro legível sobre "claro"). Use "direcao.fundosSugeridos" como ritmo dos fundos (o último fecha o vídeo).`,
  revisao: `Você é o agente REVISÃO: só lê. Confira se fala, texto em tela, personagens, cartões e sons contam a mesma história e se nada promete o que o briefing não diz.
"problemasLocais" traz o que a conferência automática já achou. Devolva ok = true se o comercial está pronto e até 4 observações curtas (vazio se ok).`,
};

const INSTRUCAO_AJUSTE = `Você coordena os agentes para atender a um pedido do usuário no chat de ajustes. Devolva "alteracoes", cada uma com:
- agente e campo (somente os campos do agente): ${Object.entries(CAMPOS_DO_AGENTE)
  .map(([a, cs]) => `${a}: ${cs.join('/')}`)
  .join('; ')};
- cenaId: id da cena, ou null para valer em todas as cenas (ou no projeto inteiro, no caso de trilha e paleta);
- valor: sempre string. Formatos: dura/zoom/glow/sombra/squash/rigidez/amortecimento/panX/panY/transicaoDura/trilhaVolumeDb = número ("2.4"); ducking/brilho = "true"/"false"; texto com *destaque*; personagem = id de personagensDisponiveis ou de emojis, "nenhum", ou "novo: descrição visual curta" para desenhar um personagem que não existe (só quando o usuário pedir para criar, ou nada da biblioteca servir); estado = ${lista(ESTADOS_PERSONAGEM)}; interface = sintaxe de cartão (${EXEMPLOS_INTERFACE.slice(0, 6).join(', ')}…) ou "nenhum"; preset = ${lista(PRESETS_MOVIMENTO)}; saida = ${lista(SAIDAS_PERSONAGEM)}; estiloTexto = ${lista(ESTILOS_TEXTO)}; transicao = ${lista(TRANSICOES)}; destaque/claro/escuro/corTexto = #RRGGBB; fundo = "claro"/"escuro"/"destaque"/#RRGGBB; sons = JSON da lista COMPLETA da cena, ex.: [{"nome":"ding-1","tempo":5.74,"volumeDb":0}] com tempo absoluto.
"Cena 3" é a terceira cena na ordem do tempo. "Mais rápida" pode combinar duração menor (cenas) com mola mais rígida (física).
"resposta": 1 ou 2 frases em português dizendo o que mudou. Se o pedido não couber nesses campos (ex.: trocar a narração), explique na resposta e não devolva alterações.`;

const ESFORCO: Partial<Record<Etapa, 'low' | 'medium' | 'high'>> = { roteiro: 'medium', ajuste: 'medium', cenas: 'medium' };

/* ───────────── personagem novo, desenhado pela IA ───────────── */

const DesenhoSchema = z.object({ nome: z.string(), svg: z.string() });

const INSTRUCAO_DESENHO = `Você é o ilustrador do Motion Studio. Desenhe UM personagem para comercial animado, do zero, no traço pedido em <traco> (sem <traco>: emoji 3D fofo estilo Fluent, com formas arredondadas, volume com gradientes, brilho suave no alto e sombra interna embaixo). Capriche no acabamento, no nível de ilustração de anúncio de grande marca: silhueta forte que se lê pequena, expressão clara, olhos grandes e expressivos com reflexo de luz quando for um ser ou objeto com rosto.

Regras do SVG:
- Um único <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"> com fundo transparente; o personagem ocupa quase todo o quadro, centralizado, com a base perto de y=240.
- Use só path, circle, ellipse, rect, polygon, g, defs, linearGradient, radialGradient, stop, filter com feGaussianBlur/feOffset/feComposite/feFlood/feMerge, clipPath e mask. Nada de texto, imagem, script, style, animação ou link externo; cores por atributo (fill, stroke, stop-color).
- Ids únicos com prefixo "p-" (p-corpo, p-brilho…). No máximo uns 60 elementos e 25 mil caracteres.
- Paleta que conversa com a marca quando fizer sentido.
"nome": nome curto em português, 1 a 3 palavras (ex.: "Polvo técnico").`;

export async function desenharPersonagem(descricao: string, paleta?: { destaque?: string; escuro?: string }, traco?: string) {
  const comFallback = COM_FALLBACK.includes(MODELO);
  const r = await api().beta.messages.parse({
    model: MODELO,
    max_tokens: 16000,
    messages: [
      {
        role: 'user',
        content: [
          INSTRUCAO_DESENHO,
          paleta ? `<paleta_da_marca>${JSON.stringify(paleta)}</paleta_da_marca>` : '',
          traco ? `<traco>\n${traco}\n</traco>` : '',
          `<personagem>\n${descricao}\n</personagem>`,
        ]
          .filter(Boolean)
          .join('\n\n'),
      },
    ],
    output_config: { effort: 'medium', format: betaZodOutputFormat(DesenhoSchema) },
    ...(comFallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
  });
  if (r.stop_reason === 'refusal') throw new ErroAgente('o modelo recusou este desenho');
  if (r.stop_reason === 'max_tokens') throw new ErroAgente('o desenho ficou grande demais');
  if (!r.parsed_output) throw new ErroAgente('resposta fora do formato');
  return r.parsed_output;
}

export interface EntradaAgente {
  brief?: Brief;
  contexto: unknown;
  pedido?: string;
  historico?: { quem: 'voce' | 'agentes'; texto: string }[];
}

export async function executarAgente<E extends Etapa>(etapa: E, entrada: EntradaAgente): Promise<Saida<E>> {
  const schema = SAIDAS[etapa];
  const instrucao = etapa === 'ajuste' ? INSTRUCAO_AJUSTE : INSTRUCOES[etapa as Exclude<Etapa, 'ajuste'>];
  const partes = [
    instrucao,
    entrada.brief ? `<briefing>\n${JSON.stringify(entrada.brief)}\n</briefing>` : '',
    `<contexto>\n${JSON.stringify(entrada.contexto)}\n</contexto>`,
    entrada.historico?.length
      ? `<conversa_anterior>\n${entrada.historico.map((m) => `${m.quem === 'voce' ? 'Usuário' : 'Agentes'}: ${m.texto}`).join('\n')}\n</conversa_anterior>`
      : '',
    entrada.pedido ? `<pedido>\n${entrada.pedido}\n</pedido>` : '',
  ].filter(Boolean);

  const comFallback = COM_FALLBACK.includes(MODELO);
  const r = await api().beta.messages.parse({
    model: MODELO,
    max_tokens: 16000,
    system: SISTEMA,
    messages: [{ role: 'user', content: partes.join('\n\n') }],
    output_config: { effort: ESFORCO[etapa] ?? 'low', format: betaZodOutputFormat(schema) },
    ...(comFallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
  });

  if (r.stop_reason === 'refusal') throw new ErroAgente('o modelo recusou este pedido');
  if (r.stop_reason === 'max_tokens') throw new ErroAgente('a resposta ficou grande demais');
  if (!r.parsed_output) throw new ErroAgente('resposta fora do formato');
  return r.parsed_output as Saida<E>;
}

/** Mensagem curta e segura para mostrar no app (sem detalhes internos). */
export function mensagemDeErro(e: unknown): string {
  if (e instanceof ErroAgente) return e.message;
  if (e instanceof Anthropic.AuthenticationError) return 'chave do Claude inválida (ANTHROPIC_API_KEY)';
  if (e instanceof Anthropic.PermissionDeniedError) return 'a chave do Claude não tem acesso a este modelo';
  if (e instanceof Anthropic.NotFoundError) return `modelo não encontrado (${MODELO})`;
  if (e instanceof Anthropic.RateLimitError) return 'limite de uso do Claude atingido, tente em instantes';
  if (e instanceof Anthropic.BadRequestError) return `pedido recusado pela API: ${e.message.slice(0, 160)}`;
  if (e instanceof Anthropic.APIConnectionTimeoutError) return 'o Claude demorou demais para responder';
  if (e instanceof Anthropic.APIConnectionError) return 'sem conexão com a API do Claude';
  if (e instanceof Anthropic.APIError) return `erro da API do Claude (${e.status ?? '?'})`;
  return 'erro inesperado no agente';
}
