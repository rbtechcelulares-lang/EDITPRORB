// Render local do comercial em MP4 (no seu computador; a Vercel não roda o renderizador).
// Uso:  npm run render -- [projeto.json] [saida.mp4]
//   projeto.json = Exportar → Baixar pacote (ou Arquivo → Baixar JSON); sem ele, usa o projeto de exemplo
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const [arqProjeto, saidaArg] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
let saida = saidaArg ?? 'comercial.mp4';
let crf = 20;
const navegador = process.env.REMOTION_CHROME ?? (existsSync('/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell')
  ? '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell'
  : undefined);

const inputProps = {};
if (arqProjeto) {
  const j = JSON.parse(readFileSync(arqProjeto, 'utf8'));
  inputProps.projeto = j.projeto ?? j;
  if (j.tipo === 'motion-studio-pacote') {
    if (typeof j.crf === 'number') crf = j.crf;
    if (!saidaArg && j.saida) saida = j.saida;
  }
  const locais = JSON.stringify(inputProps.projeto).match(/"idb:[^"]+"/g);
  if (locais) {
    console.error(`Atenção: ${locais.length} arquivo(s) estão só no navegador (idb:). Configure o Vercel Blob ou baixe o pacote pelo modal Exportar.`);
  }
}

// só sons e trilhas vão para o bundle (o Monaco fica de fora)
const pub = mkdtempSync(path.join(tmpdir(), 'motion-public-'));
for (const d of ['sons', 'trilhas', 'emoji'].filter((d) => existsSync(path.join(raiz, 'public', d)))) cpSync(path.join(raiz, 'public', d), path.join(pub, d), { recursive: true });

console.log('Empacotando…');
const serveUrl = await bundle({
  entryPoint: path.join(raiz, 'src/remotion/index.ts'),
  publicDir: pub,
  webpackOverride: (c) => ({ ...c, resolve: { ...c.resolve, alias: { ...(c.resolve?.alias ?? {}), '@': path.join(raiz, 'src') } } }),
});
const composition = await selectComposition({ serveUrl, id: 'Comercial', inputProps, browserExecutable: navegador });
console.log(`Renderizando ${composition.width}×${composition.height} · ${composition.fps} fps · ${composition.durationInFrames} quadros…`);
let ultimo = -1;
await renderMedia({
  composition,
  serveUrl,
  codec: 'h264',
  crf,
  outputLocation: path.resolve(saida),
  inputProps,
  browserExecutable: navegador,
  imageFormat: 'jpeg',
  jpegQuality: 90,
  onProgress: ({ progress }) => {
    const p = Math.floor(progress * 20);
    if (p !== ultimo) {
      ultimo = p;
      process.stdout.write(`\r${'█'.repeat(p)}${'░'.repeat(20 - p)} ${Math.round(progress * 100)}%`);
    }
  },
});
rmSync(pub, { recursive: true, force: true });
console.log(`\nPronto: ${path.resolve(saida)}`);
