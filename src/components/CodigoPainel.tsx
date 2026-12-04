'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import Editor, { loader, type OnMount } from '@monaco-editor/react';
import type * as Monaco from 'monaco-editor';
import { gerarCodigo } from '@/lib/dsl';
import { useEditor } from '@/store/editor';
import { Painel } from './ui';

// Monaco servido do próprio app (public/monaco), sem depender de CDN.
// URL absoluta: os web workers do Monaco não resolvem caminho relativo.
if (typeof window !== 'undefined') {
  loader.config({ paths: { vs: `${window.location.origin}/monaco/vs` } });
}

function definirTemas(monaco: typeof Monaco) {
  const regras: Monaco.editor.ITokenThemeRule[] = [
    { token: 'comment', foreground: '5B5674', fontStyle: 'italic' },
    { token: 'string', foreground: 'FDE68A' },
    { token: 'number', foreground: '67E8F9' },
    { token: 'keyword', foreground: 'C4B5FD' },
    { token: 'identifier', foreground: 'E9E6F5' },
    { token: 'delimiter', foreground: '8A84A6' },
  ];
  const base = {
    'editor.lineHighlightBackground': '#00000000',
    'editorLineNumber.foreground': '#3E3858',
    'editorLineNumber.activeForeground': '#8A84A6',
    'editorIndentGuide.background1': '#211D31',
    'editorCursor.foreground': '#A78BFA',
    'editorWidget.background': '#181524',
  };
  monaco.editor.defineTheme('motion-studio', {
    base: 'vs-dark',
    inherit: true,
    rules: regras,
    colors: { ...base, 'editor.background': '#12101B', 'editor.selectionBackground': '#8B5CF655' },
  });
  monaco.editor.defineTheme('motion-prisma', {
    base: 'vs-dark',
    inherit: true,
    rules: regras,
    colors: { ...base, 'editor.background': '#15171F', 'editor.selectionBackground': '#2F6BFF55' },
  });
}

/** COMERCIAL.TSX: a composição em DSL legível, com a cena que está tocando em destaque. */
export function CodigoPainel({ className = '' }: { className?: string }) {
  const projeto = useEditor((s) => s.projeto);
  const cenaId = useEditor((s) => s.cenaSelecionadaId);
  const modo = useEditor((s) => s.modo);
  const { codigo, faixas } = useMemo(() => gerarCodigo(projeto), [projeto]);
  const editor = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const decoracoes = useRef<Monaco.editor.IEditorDecorationsCollection | null>(null);
  const monacoRef = useRef<typeof Monaco | null>(null);

  const aoMontar: OnMount = (ed, monaco) => {
    editor.current = ed;
    monacoRef.current = monaco;
    decoracoes.current = ed.createDecorationsCollection();
    monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({ noSemanticValidation: true, noSyntaxValidation: false });
    document.fonts?.ready.then(() => monaco.editor.remeasureFonts());
    destacar();
  };

  function destacar() {
    const ed = editor.current;
    const monaco = monacoRef.current;
    if (!ed || !monaco || !decoracoes.current) return;
    const f = faixas.find((x) => x.cenaId === cenaId);
    if (!f) {
      decoracoes.current.clear();
      return;
    }
    decoracoes.current.set([
      {
        range: new monaco.Range(f.linhaInicio, 1, f.linhaFim, 1),
        options: { isWholeLine: true, className: 'cena-tocando', linesDecorationsClassName: 'cena-tocando-margem' },
      },
    ]);
    ed.revealLinesInCenterIfOutsideViewport(f.linhaInicio, f.linhaFim);
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(destacar, [cenaId, faixas]);

  return (
    <Painel
      titulo={<span className="num normal-case tracking-[0.08em]">COMERCIAL.TSX</span>}
      className={className}
      direita={
        <>
          <span className="rounded bg-ui-painel2 px-1.5 py-px text-[10px] text-st-apagado" title="Editar o código chega na etapa 2 (sincronização nos dois sentidos)">
            gerado do JSON
          </span>
          <span className="num text-[10.5px]">{codigo.split('\n').length} linhas</span>
        </>
      }
    >
      <Editor
        height="100%"
        language="javascript"
        value={codigo}
        theme={modo === 'prisma' ? 'motion-prisma' : 'motion-studio'}
        beforeMount={definirTemas}
        onMount={aoMontar}
        loading={<div className="titulo-painel pulsar p-4 text-st-apagado">carregando editor…</div>}
        options={{
          readOnly: true,
          fontFamily: '"JetBrains Mono", ui-monospace, monospace',
          fontSize: 12,
          lineHeight: 19,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          renderLineHighlight: 'none',
          lineNumbersMinChars: 3,
          glyphMargin: false,
          folding: true,
          padding: { top: 8, bottom: 8 },
          wordWrap: 'off',
          overviewRulerLanes: 0,
          scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
          guides: { indentation: true },
          domReadOnly: false,
        }}
      />
    </Painel>
  );
}
