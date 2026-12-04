import type { Metadata, Viewport } from 'next';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/inter/900.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/anton/400.css';
import '@fontsource/dm-serif-display/400.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/space-grotesk/700.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'Motion Studio',
  description: 'Editor de vídeos motion gerados por código, montados ao vivo por 12 agentes de IA.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#0B0A12' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
