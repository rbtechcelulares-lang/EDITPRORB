'use client';

import dynamic from 'next/dynamic';

// O editor depende de window (Player, Monaco, localStorage): carrega só no navegador.
const Editor = dynamic(() => import('@/components/Editor'), {
  ssr: false,
  loading: () => (
    <div className="grid h-screen place-items-center bg-st-bg">
      <div className="titulo-painel pulsar text-st-sutil">carregando o Motion Studio…</div>
    </div>
  ),
});

export default function Pagina() {
  return <Editor />;
}
