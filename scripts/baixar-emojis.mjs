// Baixa os personagens emoji (Microsoft Fluent Emoji, licença MIT) para public/emoji/<id>.svg.
// Uso: npm run baixar-emojis   (os SVGs já vêm no repositório; rode só se mudar src/lib/emojis.json)
// Atrás de proxy: NODE_USE_ENV_PROXY=1 npm run baixar-emojis
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CDN = 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/';
const destino = path.join(raiz, 'public', 'emoji');
const catalogo = JSON.parse(readFileSync(path.join(raiz, 'src/lib/emojis.json'), 'utf8'));
const forcar = process.argv.includes('--forcar');
mkdirSync(destino, { recursive: true });

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function baixar(url) {
  for (let i = 0; i < 6; i++) {
    const r = await fetch(url);
    if (r.ok) return r.text();
    if (r.status === 404) throw new Error('404');
    await espera(700 * (i + 1));
  }
  throw new Error('o CDN recusou várias vezes');
}

let novos = 0;
const falhas = [];
const fila = catalogo.filter((e) => forcar || !existsSync(path.join(destino, `${e.id}.svg`)));
for (let i = 0; i < fila.length; i += 4) {
  await Promise.all(
    fila.slice(i, i + 4).map(async (e) => {
      try {
        const svg = await baixar(CDN + e.fluent.split('/').map(encodeURIComponent).join('/'));
        if (!svg.trimStart().startsWith('<svg')) throw new Error('não é SVG');
        writeFileSync(path.join(destino, `${e.id}.svg`), svg.trim() + '\n');
        novos++;
      } catch (err) {
        falhas.push(`${e.id}: ${err.message}`);
      }
    }),
  );
  process.stdout.write(`\r${Math.min(i + 4, fila.length)}/${fila.length}`);
}
console.log(`\n${novos} baixado(s), ${catalogo.length - fila.length} já existiam.`);
if (falhas.length) {
  console.error('Falharam:\n' + falhas.join('\n'));
  process.exitCode = 1;
}
