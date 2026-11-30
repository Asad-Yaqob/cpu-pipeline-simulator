import { useEffect, useRef } from 'react';
import Editor, { OnMount, BeforeMount } from '@monaco-editor/react';
import { Code2, Play, Trash2 } from 'lucide-react';
import { useSim } from '../store';
import { EXAMPLES } from '../examples';
import { Panel } from './ui';

const beforeMount: BeforeMount = m => {
  m.languages.register({ id: 'asm' });
  m.languages.setMonarchTokensProvider('asm', { ignoreCase: true, tokenizer: { root: [
    [/[#;].*/, 'comment'], [/^\s*\w+:/, 'type'], [/\b(ADDI|ADD|SUB|AND|OR|LW|SW|BEQ|BNE)\b/, 'keyword'], [/\bR\d+\b/, 'variable'], [/-?\d+/, 'number']] } });
  m.editor.defineTheme('sim', { base: 'vs-dark', inherit: true, rules: [{ token: 'keyword', foreground: 'F59E0B', fontStyle: 'bold' }, { token: 'variable', foreground: '93C5FD' }], colors: { 'editor.background': '#0B1020' } });
};

export function CodeEditor() {
  const { source, errors, state, setSource, loadExample, loadProgram, clear } = useSim();
  const ed = useRef<Parameters<OnMount>[0]>(); const mo = useRef<Parameters<OnMount>[1]>(); const deco = useRef<string[]>([]);
  const exLine = state.stages.EX?.ins.line;
  useEffect(() => {
    const model = ed.current?.getModel(); if (!model || !mo.current) return;
    mo.current.editor.setModelMarkers(model, 'asm', errors.map(e => ({ startLineNumber: e.line, endLineNumber: e.line, startColumn: 1, endColumn: 200, message: e.message, severity: 8 })));
  }, [errors]);
  useEffect(() => {
    if (!ed.current) return;
    deco.current = ed.current.deltaDecorations(deco.current, exLine ? [{ range: { startLineNumber: exLine, startColumn: 1, endLineNumber: exLine, endColumn: 1 }, options: { isWholeLine: true, className: 'exec-line' } }] : []);
  }, [exLine, source]);
  const onMount: OnMount = (e, m) => { ed.current = e; mo.current = m; };
  return (
    <Panel title="Assembly Code" icon={<Code2 size={16} className="text-blue-400" />} className="h-full"
      right={<select className="bg-[#1B2740] border border-[#293750] rounded px-1 py-0.5 text-xs" value="" onChange={e => loadExample(+e.target.value)}>
        <option value="" disabled>Load Example</option>{EXAMPLES.map((x, i) => <option key={i} value={i}>{x.name}</option>)}</select>}>
      <div className="flex flex-col flex-1 min-h-0 gap-2">
        <div className="flex-1 min-h-0 rounded-lg overflow-hidden border border-[#293750]">
          <Editor language="asm" theme="sim" value={source} beforeMount={beforeMount} onMount={onMount} onChange={v => setSource(v ?? '')}
            options={{ minimap: { enabled: false }, fontSize: 13, lineNumbersMinChars: 2, scrollBeyondLastLine: false, glyphMargin: false, folding: false, fontFamily: 'JetBrains Mono, monospace' }} />
        </div>
        {errors.length > 0 && <div className="text-[11px] text-red-400 max-h-12 overflow-auto font-mono">{errors.map((e, i) => <div key={i}>Line {e.line}: {e.message}</div>)}</div>}
        <div className="flex gap-2">
          <button onClick={loadProgram} className="flex-1 h-8 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm flex items-center justify-center gap-1.5"><Play size={14} />Load Program</button>
          <button onClick={clear} title="Clear code" className="h-8 px-3 rounded-lg bg-[#1B2740] border border-[#293750]"><Trash2 size={14} /></button>
        </div>
      </div>
    </Panel>
  );
}
