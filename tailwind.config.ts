import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        // Modo Studio: escuro roxo
        st: {
          bg: '#0B0A12',
          painel: '#12101B',
          painel2: '#181524',
          borda: '#262238',
          bordaForte: '#352F4D',
          texto: '#E9E6F5',
          sutil: '#8A84A6',
          apagado: '#5B5674',
          roxo: '#8B5CF6',
          roxoClaro: '#A78BFA',
        },
        // cores que mudam com o modo (variáveis em globals.css: .tema-studio / .tema-prisma)
        ui: {
          fundo: 'var(--fundo)',
          painel: 'var(--painel)',
          painel2: 'var(--painel2)',
          borda: 'var(--borda)',
          acento: 'var(--acento)',
          acento2: 'var(--acento2)',
        },
        // Modo Prisma
        pr: {
          bg: '#0E0F14',
          painel: '#15171F',
          borda: '#252833',
          azul: '#2F6BFF',
        },
        trilha: {
          cenas: '#8B5CF6',
          personagens: '#F472B6',
          texto: '#FACC15',
          interface: '#22D3EE',
          efeitos: '#FB923C',
          voz: '#A3E635',
        },
      },
      letterSpacing: { titulo: '0.16em' },
    },
  },
  plugins: [],
};

export default config;
