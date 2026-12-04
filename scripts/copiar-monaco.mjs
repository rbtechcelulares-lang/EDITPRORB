// Copia o Monaco (build AMD) para public/, para o editor de código funcionar sem CDN.
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const origem = join(raiz, 'node_modules', 'monaco-editor', 'min', 'vs');
const destino = join(raiz, 'public', 'monaco', 'vs');

if (!existsSync(origem)) {
  console.warn('[copiar-monaco] monaco-editor não encontrado; pulei a cópia.');
  process.exit(0);
}
mkdirSync(dirname(destino), { recursive: true });
cpSync(origem, destino, { recursive: true });
console.log('[copiar-monaco] Monaco copiado para public/monaco/vs');
