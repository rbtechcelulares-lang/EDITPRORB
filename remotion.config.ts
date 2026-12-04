// Configuração do Remotion CLI (render local e `npx remotion lambda sites create`).
import path from 'node:path';
import { Config } from '@remotion/cli/config';

Config.setEntryPoint('src/remotion/index.ts');
// a pasta public do Next tem o Monaco (pesado): o vídeo busca /sons e /trilhas pelo endereço do app
Config.setPublicDir('remotion-public');
Config.setVideoImageFormat('jpeg');
Config.overrideWebpackConfig((c) => ({
  ...c,
  resolve: { ...c.resolve, alias: { ...(c.resolve?.alias ?? {}), '@': path.join(process.cwd(), 'src') } },
}));
