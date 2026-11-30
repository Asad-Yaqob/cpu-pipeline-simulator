import { Table2 } from 'lucide-react';
import { useSim } from '../store';
import { Panel, STAGE_COLOR } from './ui';
import { Stage } from '../simulator/cpu';

const WINDOW = 12;
export function Timeline() {
  const { state, selUid, selectUid } = useSim();
  const from = Math.max(1, state.cycle - WINDOW + 1), cols = Array.from({ length: WINDOW }, (_, i) => from + i);
  const rows = Object.entries(state.trace).map(([u, t]) => ({ uid: +u, ...t })).slice(-12);
  const legend = (Object.keys(STAGE_COLOR) as Stage[]).map(s => <span key={s} className="ml-2 text-[10px]" style={{ color: STAGE_COLOR[s] }}>● {s}</span>);
  return (
    <Panel title="Pipeline Timeline" icon={<Table2 size={16} className="text-blue-400" />} className="h-full" right={<>{legend}<span className="ml-2 text-[10px] text-orange-300">▨ STALL</span><span className="ml-2 text-[10px] text-red-400">✕ FLUSH</span></>}>
      <table className="w-full text-[11px] border-separate border-spacing-0.5">
        <thead><tr><th className="text-left text-slate-400 font-medium">Instruction</th>{cols.map(c => <th key={c} className={`font-mono ${c === state.cycle ? 'text-white bg-blue-600/40 rounded' : 'text-slate-400'}`}>C{c}</th>)}</tr></thead>
        <tbody>{rows.map(r => (
          <tr key={r.uid} onClick={() => selectUid(r.uid)} className={`cursor-pointer ${selUid === r.uid ? 'bg-white/10' : ''}`}>
            <td className="font-mono pr-2 whitespace-nowrap">{r.text}</td>
            {cols.map(c => { const cell = r.cells[c];
              const bg = !cell ? 'transparent' : cell === 'STALL' ? '#9a3412' : cell === 'FLUSH' ? '#991b1b' : STAGE_COLOR[cell];
              return <td key={c} className="text-center font-semibold rounded" style={{ background: bg, opacity: cell && c < state.cycle ? 0.7 : 1, outline: cell && c === state.cycle ? '1px solid #fff' : undefined }}>{cell === 'FLUSH' ? '✕' : cell ?? ''}</td>; })}
          </tr>))}</tbody>
      </table>
    </Panel>
  );
}
