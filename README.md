# Motion Studio

Editor de vídeos motion (comerciais animados com personagens 3D, texto cinético, cartões de
interface e efeitos sonoros). O vídeo é **gerado por código** (Remotion) e editado por uma
interface visual. Uma equipe de **12 agentes de IA** (Claude) monta o vídeo ao vivo.

Stack: Next.js 14 (App Router) · TypeScript · Tailwind · Remotion · Zustand · Monaco · zod.

## Rodar localmente

```bash
npm install            # também copia o Monaco para public/monaco
cp .env.example .env.local   # e preencha ADMIN_USUARIO / ADMIN_SENHA
npm run dev            # http://localhost:3000
```

## Publicar na Vercel

1. Em vercel.com → **Add New → Project**, importe o repositório `EDITPRORB` (framework: Next.js, sem configuração extra).
2. Em **Settings → Environment Variables**, cadastre:

| Variável | Para quê |
| --- | --- |
| `ADMIN_USUARIO` | usuário do login admin |
| `ADMIN_SENHA` | senha do login admin |
| `SESSAO_SEGREDO` | (opcional) texto longo e aleatório para assinar o cookie de sessão |
| `ANTHROPIC_API_KEY` | chave da API do Claude (os 12 agentes e o chat de ajustes) |
| `ANTHROPIC_MODEL` | opcional: modelo dos agentes (padrão `claude-opus-5-5`) |
| `ELEVENLABS_API_KEY` | chave da API do ElevenLabs (voz com o tempo de cada palavra e alinhamento de áudio enviado) |
| `ELEVENLABS_VOICE_ID` | opcional: id da voz (sem ele, usa a primeira voz da sua conta) |
| `ELEVENLABS_MODEL_ID` | opcional: modelo de voz (padrão `eleven_multilingual_v2`) |
| `BLOB_READ_WRITE_TOKEN` | opcional: Vercel Blob para guardar os arquivos enviados na nuvem (sem ele ficam no navegador) |
| `REMOTION_AWS_ACCESS_KEY_ID` · `REMOTION_AWS_SECRET_ACCESS_KEY` | exportação MP4 na nuvem (Remotion Lambda) — ver abaixo |
| `REMOTION_AWS_REGION` | opcional: região da AWS (padrão `us-east-1`) |
| `REMOTION_LAMBDA_FUNCTION` · `REMOTION_SERVE_URL` | nome da função Lambda e endereço do site do Remotion (ver abaixo) |

3. Faça o deploy. Todas as páginas e rotas de API exigem login; sem `ADMIN_USUARIO`/`ADMIN_SENHA`
   a tela de login avisa que falta configurar.

As chaves de API ficam só no servidor (rotas `/api/*`), nunca vão para o navegador.

## Estrutura

```
src/
  lib/schema.ts        modelo de dados (fonte única da verdade) validado com zod
  lib/dsl.ts           JSON → código do COMERCIAL.TSX
  lib/dsl-leitura.ts   código → JSON (leitor próprio, sem eval, erros com linha)
  lib/operacoes.ts     edições da timeline (mover, aparar, dividir, duplicar, sons)
  lib/exemplo.ts       projeto de exemplo (3 cenas presas à voz)
  lib/sessao.ts        login: cookie assinado (HMAC) — roda no middleware Edge
  store/editor.ts      estado global (Zustand), salvo no localStorage, com desfazer/refazer
  store/acoes.ts       ações de menu, timeline e atalhos de teclado
  store/montagem.ts    montagem ao vivo: orquestra os agentes, fila de ações, cursores, chat
  lib/agentes-partes.ts contrato dos agentes: saídas (zod), trava por parte, ações, ajustes
  lib/agentes-demo.ts  modo demonstração (sem chave do Claude)
  lib/emojis.ts        biblioteca de emojis (lista em emojis.json, SVGs em public/emoji)
  lib/svg-seguro.ts    limpeza dos SVGs desenhados pela IA
  lib/comando.ts       "cria um vídeo de…" / "cria um personagem…" → briefing
  lib/rbtech.ts        modelo pronto RBTech (roteiro, cenas, cartões, CTA)
  store/exportar.ts    exportação: Lambda (com envio ao Blob) ou pacote para o computador
  lib/servidor/        Claude (agentes e desenho) e ElevenLabs (voz) — só no servidor
  app/api/agentes/     POST /api/agentes/<etapa> · /api/agentes/desenhar · app/api/voz · /api/render · /api/status
  remotion/            composição do vídeo: cenas, personagens, texto cinético, cartões
  components/          interface: palco, timeline, camadas, código, movimento, biblioteca…
  middleware.ts        exige login em tudo, menos /login e os arquivos públicos (sons, trilhas, emoji)
```

## Etapas

1. ✅ Layout dos dois modos (Studio e Prisma) + modelo de dados + Player tocando o exemplo · login admin
2. ✅ Timeline funcional + sincronização JSON ↔ código ↔ painéis
3. ✅ Biblioteca (upload de personagens, sons, trilha, narração, logo) + áudio no vídeo
4. ✅ Componentes do Remotion completos (texto cinético no ritmo da voz, personagens com motion blur, cartões de loja, logo, transições)
5. ✅ Agentes com Claude + ElevenLabs + montagem ao vivo com cursores + chat de ajustes
6. ✅ Exportação MP4 (Remotion Lambda ou pacote para o computador) + modelo RBTech + biblioteca de 313 emojis, personagem novo desenhado pela IA e vídeo por comando

## Agentes

**Agentes → Gerar com agentes…** (ou o botão no topo) abre o briefing: do que é o vídeo, narração
pronta (opcional), público, tom, duração e formato. A montagem segue esta ordem:

1. **voz** escreve o roteiro (Claude) e gera o áudio com o tempo de cada palavra (ElevenLabs `with-timestamps`);
2. **cenas** divide a fala em cenas pelos índices das palavras;
3. **texto, personagem, interface, anim, física, som, luz, câmera e cor** trabalham em paralelo;
4. **revisão** só lê, confere e termina com `revisão ok`.

Cada agente é uma chamada ao Claude com saída estruturada (zod → JSON Schema) e só altera a sua parte
do JSON: a função `restringir` (`src/lib/agentes-partes.ts`) descarta qualquer outra mudança.
As respostas viram pequenas ações numa fila, aplicadas uma a uma com o cursor colorido de cada instância
(`texto-04`, `som-03`…) na timeline e no palco. A montagem inteira é **um** passo de desfazer.

O **chat de ajustes** (painel Agentes) entende pedidos como “deixa a cena 3 mais rápida”: o Claude
escolhe os agentes e campos certos, o app valida cada alteração e a revisão confere no fim.

### Vídeo por comando

Escreva o vídeo numa frase na **barra de comando** do topo (“Descreva o vídeo e aperte Enter”) ou no chat
(“cria um vídeo de 20 s da troca de tela de iPhone, tom urgente”): formato (9:16, 16:9, 4:5), tom e duração
saem da própria frase e os 12 agentes montam tudo ao vivo. No chat, “cria um personagem…” desenha um personagem.

### Direção de arte: cada comando sai com outra cara

Cada geração sorteia uma **direção de arte** (`src/lib/direcao.ts`), e o mesmo comando dá um vídeo diferente
a cada vez:

- **12 looks** (Neon, Pop, Editorial, Tech, Aurora, Oferta, Minimal, Retrô, Verão, Luxo, Story, Clássico).
  Cada um combina fundo animado (malha de gradiente, grade, listras, raios, bolinhas, ondas…), tipografia
  (Inter, Anton, DM Serif, Fredoka, Space Grotesk, JetBrains Mono), estilo de destaque (sublinhado,
  marca-texto, caixa, cor, contorno, neon), acabamento do personagem (sombra, adesivo, brilho), textura (grão,
  scanlines, retícula), legenda estilo Reels, barra de progresso e tremor no impacto. Cada look tem várias
  paletas.
- **5 layouts por cena** (padrão, invertido, texto gigante, personagem gigante, lado a lado). O texto
  encolhe até caber na sua faixa, sem invadir personagem, cartão ou legenda.
- **8 ângulos de roteiro** (pergunta, POV, contagem, antes e depois, mito, segredo, desafio, história de
  cliente).
- **Personagens desenhados do zero**: o agente Personagem pede até 3 personagens novos no traço do look, e o
  Claude desenha todos em paralelo.
- O sorteio puxa looks que combinam com o tom e evita os últimos 4 usados. As combinações com as paletas,
  layouts, transições e ângulos passam de milhões.

Comandos e botões:

- No comando: “cria um vídeo… **estilo neon**”, “… **POV**”, “… **3 motivos**”, “… **antes e depois**”.
- **Novo visual** (topo, ou menu **Visual**): veste o vídeo atual com outro look na hora, sem refazer o
  roteiro e sem gastar crédito. Ctrl+Z desfaz. O menu Visual também escolhe um look pelo nome.
- **Outra versão**: os agentes refazem o último pedido com outra direção, outro ângulo e personagens novos.
- No chat: “muda o visual”, “troca o estilo pra luxo”, “faz outra versão”.

### Prompt em JSON

**Arquivo → Abrir JSON…** aceita o projeto pronto **ou um prompt**: um `.json` com o pedido do vídeo, que vai
direto para os 12 agentes. Exemplo pronto: `public/exemplos/anuncio-reparo-simples.json` (também em
**Arquivo → Baixar prompt de exemplo (reparo)**).

```json
{
  "tipo": "prompt",
  "nome": "anuncio-reparo-simples",
  "assunto": "do que é o anúncio, com os fatos (serviço, prazo, garantia, contato)",
  "narracao": "fala pronta (opcional; sem ela o agente Voz escreve)",
  "tom": "urgente", "duracao": 15, "formato": "9:16", "voz": true,
  "cenas": [
    { "texto": "Tela *quebrada*?", "cartao": "bateria 8%", "personagem": "gritando" },
    { "texto": "Chama no *WhatsApp*", "cartao": "whatsapp 48 99675-3360", "personagem": "me-liga" }
  ],
  "instrucoes": ["Cena 1 é o problema: personagem tremendo e som de impacto em 'quebrada'."]
}
```

- Só `assunto` é obrigatório. `tom`: divertido, urgente, premium ou didatico; `formato`: 9:16, 16:9 ou 4:5
  (aceita “vertical”/“horizontal”); `duracao` de 6 a 60 s.
- `cenas` são dicas por cena, na ordem: o texto em tela (com `*destaque*`), o cartão (as mesmas sintaxes do
  painel; `null` = sem cartão) e o id do personagem (Biblioteca → Personagens). O que vier aqui vence a escolha
  dos agentes, e o número de cenas segue o número de dicas.
- `instrucoes` vão para os agentes do Claude como pedidos de direção (som, luz, transições…).
- Chaves com acento (“narração”, “cartão”) também valem; `"personagens": ["a", "b"]` é um atalho para o
  personagem de cada cena.
- Direção de arte (opcional): `"look": "neon"` (ou `"estilo"`; vazio = sortear), `"angulo": "pov"`,
  `"criarPersonagens": true` (desenha personagens novos) e `"manterCores": true` (mantém o destaque da marca).

### Personagens: biblioteca de emojis e personagens novos

- **313 emojis** (Microsoft Fluent Emoji, licença MIT, em `public/emoji`) em 10 categorias, com busca em
  português na Biblioteca; clique para usar na cena ou arraste para o palco/timeline. Os agentes recebem o
  catálogo (`src/lib/emojis.json`, com etiquetas de uso) e escolhem o que conta melhor cada fala.
- **Criar com IA**: descreva (“polvo técnico com chave inglesa”) e o Claude desenha um personagem novo em SVG
  no estilo dos emojis; o SVG passa por uma limpeza (`src/lib/svg-seguro.ts`) e fica guardado no projeto.
  Durante a montagem, o agente Personagem desenha até 3 personagens novos no traço do look sorteado
  (com `criarPersonagens`, o padrão nos comandos), em paralelo. Sem a chave do Claude, o app usa o emoji mais parecido.
- `npm run baixar-emojis` baixa de novo os SVGs a partir da lista (só se você mudar `src/lib/emojis.json`).

### Modelo RBTech

**Arquivo → Novo anúncio RBTech…**: aparelho, armazenamento, condição, saúde da bateria, preço à vista e
parcelado, garantia, troca, WhatsApp (padrão 48 99675-3360), fotos do aparelho (viram os personagens), logo e
cores. **Montar agora** cria o vídeo 9:16 na hora (uma cena por frase, cartões da loja, efeitos e o fim
“Chama no WhatsApp: 48 99675-3360” com o botão e o logo); **Montar com os agentes** passa tudo como briefing
para os 12 agentes.

Sem `ANTHROPIC_API_KEY`, tudo funciona em **modo demonstração** (regras simples, selo DEMO no painel).
Se o Claude falhar num agente, aquele agente usa a versão automática e o log avisa.
Pedidos que o modelo recusar seguem para outro modelo automaticamente (fallback do próprio servidor da API).

Com `ELEVENLABS_API_KEY`, ao enviar uma narração própria o app pede o **alinhamento** do áudio com o
texto (tempo real de cada palavra); sem a chave, o tempo é estimado.

## Atalhos

| Tecla | Faz |
| --- | --- |
| Espaço | tocar / pausar |
| J · K · L | trás · pausa · frente (de novo = 2x, 4x) |
| ← → | 1 quadro (⇧ = 1 segundo) |
| ↑ ↓ | cena anterior / próxima |
| S | dividir a cena no playhead |
| Delete | apagar o selecionado |
| ⌘/Ctrl Z · ⇧⌘/Ctrl Z | desfazer · refazer |
| ⌘/Ctrl D | duplicar cena |
| Ctrl + rolagem · + − · 0 | zoom da timeline |

Na timeline, arraste clipes e bordas (o ímã gruda nas palavras da voz, no playhead e nas bordas das cenas; Alt desliga).
Arraste sons e personagens da biblioteca para a timeline ou o palco.

## Arquivos e áudio

- Os efeitos sonoros (`public/sons`) e a trilha lo-fi (`public/trilhas`) são gerados por síntese:
  `node scripts/gerar-sons.mjs` (já vêm prontos no repositório).
- Personagens, sons, trilha, narração e logo enviados vão para o **Vercel Blob** quando
  `BLOB_READ_WRITE_TOKEN` existe (crie um Blob Store no painel da Vercel e conecte ao projeto).
  Sem ele, ficam guardados no próprio navegador (IndexedDB) — funcionam no editor, mas para
  exportar MP4 na nuvem é preciso o Blob.
- Ao enviar a narração, as cenas esticam/encolhem para acompanhar a duração da voz.

## Exportar MP4

O botão **Exportar** abre o resumo (H.264, fps, duração, cenas, personagens, sons, voz), a qualidade
(rápida, boa, máxima) e dois caminhos:

### Na nuvem (Remotion Lambda)

A Vercel não roda o renderizador de vídeo; quem renderiza é uma função Lambda da sua conta AWS.
Configuração única, no seu computador, na pasta do projeto:

1. Crie um usuário IAM com as permissões do Remotion (guia: remotion.dev/docs/lambda/setup) e exporte
   `REMOTION_AWS_ACCESS_KEY_ID` e `REMOTION_AWS_SECRET_ACCESS_KEY`.
2. `npx remotion lambda functions deploy` → anote o nome da função (`REMOTION_LAMBDA_FUNCTION`).
3. `npx remotion lambda sites create src/remotion/index.ts --site-name=motion-studio` → anote a URL
   (`REMOTION_SERVE_URL`). Rode de novo sempre que mudar os componentes em `src/remotion`.
4. Cadastre as quatro variáveis (e `REMOTION_AWS_REGION`, se não for `us-east-1`) na Vercel.

O Lambda busca sons, trilhas e emojis no endereço do app (`/sons`, `/trilhas`, `/emoji` ficam fora do login);
se a Vercel estiver com *Deployment Protection* ligada, libere esses caminhos ou use o domínio de produção.
Arquivos guardados só no navegador sobem para o Vercel Blob antes de renderizar (precisa do `BLOB_READ_WRITE_TOKEN`).
O link do MP4 aparece no modal ao terminar.

### No seu computador

**Baixar pacote** gera um `.pacote.json` com o projeto e os arquivos do navegador embutidos:

```bash
npm run render -- nome.pacote.json            # gera nome.mp4 com a qualidade escolhida
npm run render -- projeto.json comercial.mp4  # também aceita o JSON de Arquivo → Baixar JSON
```

Usa `@remotion/renderer` com o Chrome Headless Shell (baixado pelo Remotion na primeira vez, ou
`REMOTION_CHROME=/caminho/do/chrome`).

## Testes

```bash
npm test        # leitor do código, timeline, trava dos agentes, emojis, SVG da IA, comandos e modelo RBTech
npm run typecheck
```
