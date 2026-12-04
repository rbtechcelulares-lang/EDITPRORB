'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Editor, { loader, type OnMount } from '@monaco-editor/react';
import type * as Monaco from 'monaco-editor';
import { type FaixaCena, gerarCodigo } from '@/lib/dsl';
import { type ErroDsl, lerCodigo } from '@/lib/dsl-leitura';
import { EMOJIS } from '@/lib/emojis';
import { EXEMPLOS_INTERFACE } from '@/lib/interface';
import { ESTADOS_PERSONAGEM, ESTILOS_TEXTO, PRESETS_MOVIMENTO, SAIDAS, TRANSICOES } from '@/lib/schema';
import { SONS } from '@/lib/sons';
import { PERSONAGENS_EMBUTIDOS } from '@/remotion/personagens';
import { useEditor } from '@/store/editor';
import { Painel } from './ui';

// Monaco servido do próprio app (public/monaco), sem depender de CDN.
// URL absoluta: os web workers do Monaco não resolvem caminho relativo.
if (typeof window !== 'undefined') {
  loader.config({ paths: { vs: `${window.location.origin}/monaco/vs` } });
}

const ESPERA_MS = 350;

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
    'editorSuggestWidget.background': '#181524',
    'editorSuggestWidget.border': '#352F4D',
    'editorSuggestWidget.selectedBackground': '#2A2540',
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
  // a DSL é lida pelo nosso parser; os avisos do JavaScript só atrapalhariam
  monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({ noSemanticValidation: true, noSyntaxValidation: true });
  registrarAutocompletar(monaco);
}

/* ───────────── autocompletar da DSL ───────────── */

let autocompletarRegistrado = false;

function registrarAutocompletar(monaco: typeof Monaco) {
  if (autocompletarRegistrado) return;
  autocompletarRegistrado = true;
  const K = monaco.languages.CompletionItemKind;
  const metodos: [string, string, string][] = [
    ['add', 'add(personagem("${1:pilha-cheia}", "${2:quicar}"));', 'personagem da cena'],
    ['texto', 'texto("${1:Seu texto com *destaque*}");', 'texto em tela; destaque entre *asteriscos*'],
    ['interface', 'interface("${1:bateria 12%}");', 'cartão de interface'],
    ['fundo', 'fundo("${1|claro,escuro,#2F6BFF|}");', 'claro, escuro ou cor sólida'],
    ['movimento', 'movimento("${1|quica,pop,balanca,desliza,rola|}", { x: 0, y: 0, escala: 1, rotacao: 0, opacidade: 1, saida: "nenhuma" });', 'preset e transformação'],
    ['easing', 'easing(${1:0.34}, ${2:1.56}, ${3:0.64}, ${4:1});', 'curva bezier'],
    ['fisica', 'fisica({ rigidez: ${1:140}, amortecimento: ${2:11}, squash: ${3:0.15} });', 'mola e squash & stretch'],
    ['camera', 'camera({ zoom: ${1:1.1}, pan: [${2:0}, ${3:0}] });', 'zoom e pan'],
    ['transicao', 'transicao("${1|corte,blur,wipe,zoom|}", ${2:0.3});', 'transição de entrada'],
    ['luz', 'luz({ glow: ${1:0.3}, sombra: ${2:0.5}, brilho: ${3|false,true|} });', 'glow, sombra e brilho'],
  ];
  const opcoesDe = (antes: string): string[] | null => {
    if (/som\(\s*"[^"]*$/.test(antes)) return SONS.map((s) => s.id);
    if (/personagem\(\s*"[^"]*$/.test(antes)) return [...Object.keys(PERSONAGENS_EMBUTIDOS), ...useEditor.getState().projeto.ativos.personagens.map((a) => a.id), ...EMOJIS.map((e) => e.id)];
    if (/personagem\(\s*"[^"]*",\s*"[^"]*$/.test(antes)) return [...ESTADOS_PERSONAGEM];
    if (/\.fundo\(\s*"[^"]*$/.test(antes)) return ['claro', 'escuro', '#2F6BFF'];
    if (/\.movimento\(\s*"[^"]*$/.test(antes)) return [...PRESETS_MOVIMENTO];
    if (/saida:\s*"[^"]*$/.test(antes)) return [...SAIDAS];
    if (/estilo:\s*"[^"]*$/.test(antes)) return [...ESTILOS_TEXTO];
    if (/\.transicao\(\s*"[^"]*$/.test(antes)) return [...TRANSICOES];
    if (/\.interface\(\s*"[^"]*$/.test(antes)) return EXEMPLOS_INTERFACE;
    return null;
  };
  monaco.languages.registerCompletionItemProvider('javascript', {
    triggerCharacters: ['.', '"'],
    provideCompletionItems(model, pos) {
      const antes = model.getValueInRange({ startLineNumber: pos.lineNumber, startColumn: 1, endLineNumber: pos.lineNumber, endColumn: pos.column });
      const palavra = model.getWordUntilPosition(pos);
      const faixa = { startLineNumber: pos.lineNumber, endLineNumber: pos.lineNumber, startColumn: palavra.startColumn, endColumn: palavra.endColumn };
      const valores = opcoesDe(antes);
      if (valores) {
        const aberto = antes.slice(antes.lastIndexOf('"') + 1);
        const r = { ...faixa, startColumn: pos.column - aberto.length };
        return { suggestions: valores.map((v) => ({ label: v, kind: K.Value, insertText: v, range: r })) };
      }
      if (/\bel\.\w*$/.test(antes)) {
        return {
          suggestions: metodos.map(([nome, corpo, doc]) => ({
            label: nome,
            kind: K.Method,
            detail: doc,
            insertText: corpo,
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            range: faixa,
          })),
        };
      }
      if (/^\s*\w*$/.test(antes)) {
        return {
          suggestions: [
            { label: 'som', kind: K.Function, detail: 'efeito sonoro no tempo (s)', insertText: 'som("${1:pop-bolha-1}", ${2:0.00});', insertTextRules: 4, range: faixa },
            {
              label: 'cena',
              kind: K.Function,
              detail: 'nova cena',
              insertText: 'cena("${1:s9}", { nome: "${2:Nova}", em: ${3:0.00}, dura: ${4:2.00} }, el => {\n  el.texto("${5:Novo *texto*}");\n  el.fundo("claro");\n});',
              insertTextRules: 4,
              range: faixa,
            },
            { label: 'tl.from', kind: K.Function, detail: 'entrada do texto', insertText: 'tl.from(el.texto, { y: ${1:40}, opacity: 0, estilo: "${2:palavra}" });', insertTextRules: 4, range: faixa },
          ],
        };
      }
      return { suggestions: [] };
    },
  });
}

/* ───────────── painel ───────────── */

type EstadoCodigo = { tipo: 'ok' } | { tipo: 'editando' } | { tipo: 'erro'; erro: ErroDsl };

/**
 * COMERCIAL.TSX: a composição em DSL legível, sincronizada nos dois sentidos com o JSON.
 * Digitar aqui atualiza o vídeo; mexer nos painéis/timeline reescreve o código.
 */
export function CodigoPainel({ className = '' }: { className?: string }) {
  const modo = useEditor((s) => s.modo);
  const cenaId = useEditor((s) => s.cenaSelecionadaId);
  const versao = useEditor((s) => s.versao);
  const [estado, setEstado] = useState<EstadoCodigo>({ tipo: 'ok' });
  const [linhas, setLinhas] = useState(0);

  const editor = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof Monaco | null>(null);
  const decoracoes = useRef<Monaco.editor.IEditorDecorationsCollection | null>(null);
  const faixas = useRef<FaixaCena[]>([]);
  const externo = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const inicial = useMemo(() => gerarCodigo(useEditor.getState().projeto), []);

  function destacar() {
    const ed = editor.current;
    const monaco = monacoRef.current;
    if (!ed || !monaco || !decoracoes.current) return;
    const id = useEditor.getState().cenaSelecionadaId;
    const f = faixas.current.find((x) => x.cenaId === id);
    if (!f) return decoracoes.current.clear();
    decoracoes.current.set([
      {
        range: new monaco.Range(f.linhaInicio, 1, f.linhaFim, 1),
        options: { isWholeLine: true, className: 'cena-tocando', linesDecorationsClassName: 'cena-tocando-margem' },
      },
    ]);
    if (!ed.hasTextFocus()) ed.revealLinesInCenterIfOutsideViewport(f.linhaInicio, f.linhaFim);
  }

  function marcarErro(erro: ErroDsl | null) {
    const monaco = monacoRef.current;
    const model = editor.current?.getModel();
    if (!monaco || !model) return;
    monaco.editor.setModelMarkers(
      model,
      'dsl',
      erro
        ? [
            {
              severity: monaco.MarkerSeverity.Error,
              message: erro.mensagem,
              startLineNumber: erro.linha,
              startColumn: erro.coluna,
              endLineNumber: erro.linhaFim,
              endColumn: Math.max(erro.colunaFim, erro.coluna + 1),
            },
          ]
        : [],
    );
  }

  /** código → JSON */
  function sincronizar() {
    const ed = editor.current;
    if (!ed) return;
    const atual = useEditor.getState().projeto;
    const r = lerCodigo(ed.getValue(), atual);
    if (r.faixas.length) faixas.current = r.faixas;
    if (r.ok) {
      marcarErro(null);
      setEstado({ tipo: 'ok' });
      if (JSON.stringify(r.projeto) !== JSON.stringify(atual)) useEditor.getState().aplicarDoCodigo(r.projeto);
    } else {
      marcarErro(r.erro);
      setEstado({ tipo: 'erro', erro: r.erro });
    }
    destacar();
  }

  const aoMontar: OnMount = (ed, monaco) => {
    editor.current = ed;
    monacoRef.current = monaco;
    decoracoes.current = ed.createDecorationsCollection();
    faixas.current = inicial.faixas;
    setLinhas(ed.getModel()?.getLineCount() ?? 0);
    document.fonts?.ready.then(() => monaco.editor.remeasureFonts());
    ed.onDidChangeModelContent(() => {
      setLinhas(ed.getModel()?.getLineCount() ?? 0);
      if (externo.current) return;
      setEstado({ tipo: 'editando' });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(sincronizar, ESPERA_MS);
    });
    // se o código não mudou desde a montagem mas o projeto sim (carregou do localStorage), alinha
    reescreverSePreciso();
    destacar();
  };

  /** JSON → código, quando a mudança veio de fora do editor */
  function reescreverSePreciso() {
    const ed = editor.current;
    const s = useEditor.getState();
    if (!ed || s.origem === 'codigo') return;
    const g = gerarCodigo(s.projeto);
    faixas.current = g.faixas;
    if (ed.getValue() !== g.codigo) {
      window.clearTimeout(timer.current);
      externo.current = true;
      const vista = ed.saveViewState();
      ed.getModel()?.setValue(g.codigo);
      if (vista) ed.restoreViewState(vista);
      externo.current = false;
      marcarErro(null);
      setEstado({ tipo: 'ok' });
    }
  }

  useEffect(() => {
    reescreverSePreciso();
    destacar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versao]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(destacar, [cenaId]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const irParaErro = () => {
    if (estado.tipo !== 'erro' || !editor.current) return;
    editor.current.revealLineInCenter(estado.erro.linha);
    editor.current.setPosition({ lineNumber: estado.erro.linha, column: estado.erro.coluna });
    editor.current.focus();
  };

  return (
    <Painel
      titulo={<span className="num normal-case tracking-[0.08em]">COMERCIAL.TSX</span>}
      className={className}
      direita={
        <>
          <StatusCodigo estado={estado} onClick={irParaErro} />
          <span className="num text-[10.5px]">{linhas} linhas</span>
        </>
      }
      corpoClassName="flex flex-col"
    >
      <div className="min-h-0 flex-1">
        <Editor
          height="100%"
          language="javascript"
          defaultValue={inicial.codigo}
          theme={modo === 'prisma' ? 'motion-prisma' : 'motion-studio'}
          beforeMount={definirTemas}
          onMount={aoMontar}
          loading={<div className="titulo-painel pulsar p-4 text-st-apagado">carregando editor…</div>}
          options={{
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
            tabSize: 2,
            quickSuggestions: { strings: true, other: true, comments: false },
            suggestOnTriggerCharacters: true,
            fixedOverflowWidgets: true,
          }}
        />
      </div>
      {estado.tipo === 'erro' && (
        <button
          onClick={irParaErro}
          className="flex shrink-0 items-start gap-2 border-t border-red-500/30 bg-red-500/10 px-3 py-1.5 text-left text-[11px] text-red-200"
        >
          <span className="num shrink-0 text-red-300">L{estado.erro.linha}</span>
          <span className="line-clamp-2">{estado.erro.mensagem}</span>
        </button>
      )}
    </Painel>
  );
}

function StatusCodigo({ estado, onClick }: { estado: EstadoCodigo; onClick: () => void }) {
  if (estado.tipo === 'erro')
    return (
      <button onClick={onClick} title={estado.erro.mensagem} className="rounded bg-red-500/15 px-1.5 py-px text-[10px] font-semibold text-red-300">
        erro · linha {estado.erro.linha}
      </button>
    );
  if (estado.tipo === 'editando') return <span className="rounded bg-ui-painel2 px-1.5 py-px text-[10px] text-st-sutil">editando…</span>;
  return (
    <span className="flex items-center gap-1 rounded bg-ui-painel2 px-1.5 py-px text-[10px] text-st-sutil" title="Código e projeto estão iguais">
      <span className="h-1.5 w-1.5 rounded-full bg-[#A3E635]" /> sincronizado
    </span>
  );
}
