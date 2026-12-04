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

3. Faça o deploy. Todas as páginas e rotas de API exigem login; sem `ADMIN_USUARIO`/`ADMIN_SENHA`
   a tela de login avisa que falta configurar.

As chaves de API ficam só no servidor (rotas `/api/*`), nunca vão para o navegador.

## Estrutura

```
src/
  lib/schema.ts        modelo de dados (fonte única da verdade) validado com zod
  lib/dsl.ts           JSON → código do COMERCIAL.TSX
  lib/exemplo.ts       projeto de exemplo (3 cenas presas à voz)
  lib/sessao.ts        login: cookie assinado (HMAC) — roda no middleware Edge
  store/editor.ts      estado global (Zustand), salvo no localStorage
  remotion/            composição do vídeo: cenas, personagens, texto cinético, cartões
  components/          interface: palco, timeline, camadas, código, movimento, biblioteca…
  middleware.ts        exige login em tudo, menos /login
```

## Etapas

1. ✅ Layout dos dois modos (Studio e Prisma) + modelo de dados + Player tocando o exemplo · login admin
2. Timeline funcional + sincronização JSON ↔ código ↔ painéis
3. Biblioteca (upload de personagens, sons, trilha, narração, logo)
4. Componentes do Remotion completos (texto cinético, personagens, cartões, transições)
5. Agentes com Claude + ElevenLabs + montagem ao vivo com cursores
6. Exportação MP4 + preset RBTech
