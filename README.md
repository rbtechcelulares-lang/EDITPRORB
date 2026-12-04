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
| `ANTHROPIC_API_KEY` | chave da API do Claude (agentes, etapa 5) |
| `ELEVENLABS_API_KEY` | chave da API do ElevenLabs (narração, etapa 5) |
| `BLOB_READ_WRITE_TOKEN` | opcional: Vercel Blob para guardar os arquivos enviados na nuvem (sem ele ficam no navegador) |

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
  remotion/            composição do vídeo: cenas, personagens, texto cinético, cartões
  components/          interface: palco, timeline, camadas, código, movimento, biblioteca…
  middleware.ts        exige login em tudo, menos /login
```

## Etapas

1. ✅ Layout dos dois modos (Studio e Prisma) + modelo de dados + Player tocando o exemplo · login admin
2. ✅ Timeline funcional + sincronização JSON ↔ código ↔ painéis
3. ✅ Biblioteca (upload de personagens, sons, trilha, narração, logo) + áudio no vídeo
4. ✅ Componentes do Remotion completos (texto cinético no ritmo da voz, personagens com motion blur, cartões de loja, logo, transições)
5. Agentes com Claude + ElevenLabs + montagem ao vivo com cursores
6. Exportação MP4 + preset RBTech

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

## Renderizar MP4 no seu computador

```bash
npm run render -- projeto.json comercial.mp4   # projeto.json = Arquivo → Baixar JSON
```

Usa `@remotion/renderer` com o Chrome Headless Shell (baixado pelo Remotion na primeira vez, ou
`REMOTION_CHROME=/caminho/do/chrome`). Na Vercel, a exportação usa o Remotion Lambda (etapa 6).

## Testes

```bash
npm test        # leitor do código e operações da timeline
npm run typecheck
```
