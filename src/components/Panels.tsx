import { Database, Info, TriangleAlert, CheckCircle2, ArrowRightLeft, Scissors, Lightbulb, Grid3x3 } from 'lucide-react';
import { useSim } from '../store';
import { cpi, efficiency } from '../simulator/cpu';
import { sources } from '../simulator/parser';
import { Panel, STAGE_COLOR, STAGE_HELP, STAGE_NAME } from './ui';

export function RegistersMemory() {
  const { state, prev } = useSim();
  const written = state.events.regWrite?.reg, reading = state.stages.ID ? sources(state.stages.ID.ins) : [];
  const addr = state.events.mem?.addr;
  const mem = Object.entries(state.mem).map(([a, v]) => [+a, v] as const).sort((a, b) => a[0] - b[0]);
  return (
    <div className="grid grid-rows-[1.3fr_1fr] gap-2 h-full min-h-0">
      <Panel title="CPU Registers" icon={<Grid3x3 size={16} className="text-blue-400" />} className="h-full">
        <div className="grid grid-cols-4 gap-1">{state.regs.map((v, r) => {
          const changed = prev && prev.regs[r] !== v;
          return <div key={r} className={`flex justify-between font-mono text-[11px] rounded px-1.5 py-0.5 border ${r === written ? 'border-teal-400 bg-teal-500/20' : reading.includes(r) && r ? 'border-green-500/60 bg-green-500/10' : 'border-[#293750] bg-[#1B2740]'}`}>
            <span className="text-slate-400">R{r}</span><span>{changed ? <span className="text-slate-500">{prev!.regs[r]}→</span> : null}{v}</span></div>; })}</div>
      </Panel>
      <Panel title="Data Memory" icon={<Database size={16} className="text-purple-400" />} className="h-full">
        {mem.length === 0 ? <p className="text-xs text-slate-500">All words are 0. Stores will appear here.</p> :
          <table className="w-full font-mono text-[11px]"><tbody>{mem.map(([a, v]) => <tr key={a} className={a === addr ? 'bg-purple-500/30' : ''}><td className="text-slate-400">0x{a.toString(16).padStart(2, '0')}</td><td className="text-right">{v}{a === addr ? ` ◀ ${state.events.mem!.kind}` : ''}</td></tr>)}</tbody></table>}
      </Panel>
    </div>
  );
}

export function Details() {
  const { state, selStage, selUid } = useSim();
  const sl = (selUid ? { uid: selUid, ...state.trace[selUid]! } : null);
  const cur = state.stages.EX ?? state.stages.ID ?? state.stages.IF;
  const stage = selStage ?? (state.stages.EX ? 'EX' : state.stages.ID ? 'ID' : 'IF');
  const shown = sl?.text ?? cur?.ins.text ?? '—';
  const cell = sl ? sl.cells[state.cycle] : undefined;
  const ev = state.events;
  return (
    <Panel title="Execution Details" icon={<Info size={16} className="text-blue-400" />} className="h-full">
      <div className="text-xs space-y-1.5">
        <div className="text-slate-400">Instruction</div><div className="font-mono text-base font-bold">{shown}</div>
        <div className="flex items-center gap-2"><span className="text-slate-400">Stage</span>
          <span className="px-2 rounded-full text-black font-semibold" style={{ background: STAGE_COLOR[stage] }}>{selUid ? (cell ?? 'not in pipeline') : stage}</span></div>
        <div className="bg-[#1B2740] rounded p-2 font-mono space-y-0.5">
          <div>ALU: {ev.alu ? `${ev.alu.a} ${ev.alu.op} ${ev.alu.b} = ${ev.alu.result}` : '—'}</div>
          <div>MEM: {ev.mem ? `${ev.mem.kind} ${ev.mem.value} @ 0x${ev.mem.addr.toString(16)}` : '—'}</div>
          <div>WB: {ev.regWrite ? `R${ev.regWrite.reg} = ${ev.regWrite.value}` : '—'}</div>
        </div>
        <p className="text-slate-300"><b style={{ color: STAGE_COLOR[stage] }}>{STAGE_NAME[stage]}:</b> {STAGE_HELP[stage]}</p>
      </div>
    </Panel>
  );
}

export function HazardBar() {
  const { state } = useSim(); const ev = state.events, st = state.stats;
  const name = (uid: number) => state.trace[uid]?.text ?? '?';
  const items: { icon: JSX.Element; title: string; body: string }[] = [];
  if (ev.stall) items.push({ icon: <TriangleAlert className="text-orange-400" />, title: 'Stall (load-use RAW hazard)', body: `${name(ev.stall.consumer)} needs data from ${name(ev.stall.producer)}. Forwarding can't help: the loaded value isn't ready until MEM. +1 bubble.` });
  for (const f of ev.forwards) items.push({ icon: <ArrowRightLeft className="text-yellow-400" />, title: `Forwarding R${f.reg}: ${f.from} → EX (${f.to})`, body: `${name(f.producer)} → ${name(f.consumer)}. RAW hazard resolved without stalling.` });
  if (ev.branch) items.push({ icon: <Scissors className={ev.branch.taken ? 'text-red-400' : 'text-green-400'} />, title: ev.branch.taken ? `Branch taken → instr ${ev.branch.target}` : 'Branch not taken', body: ev.branch.taken ? `Resolved in EX; ${ev.flushed.length} wrong-path instruction(s) flushed.` : 'Prediction (not taken) was correct. No penalty.' });
  const shown = items.slice(0, 2);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(180px,280px)] gap-2 h-full min-h-0">
      <section className="bg-[#151D32] border border-[#293750] rounded-xl px-3 py-1.5 flex items-center gap-3 overflow-hidden min-w-0">
        {shown.length === 0 ? <><CheckCircle2 className="text-green-400 shrink-0" /><div className="min-w-0"><div className="font-semibold text-sm truncate">No hazards this cycle</div><div className="text-xs text-slate-400 truncate">Pipeline is running smoothly.</div></div></>
          : <div className="grid grid-cols-2 gap-3 w-full min-w-0">{shown.map((h, i) => <div key={i} className="flex gap-2 items-start min-w-0">{h.icon}<div className="min-w-0"><div className="font-semibold text-sm truncate">{h.title}</div><div className="text-[11px] text-slate-400 line-clamp-1">{h.body}</div></div></div>)}</div>}
      </section>
      <section className="bg-[#151D32] border border-[#293750] rounded-xl px-3 py-1 grid grid-cols-7 gap-x-3 items-center text-center font-mono text-xs shrink-0">
        {([['Cycles', st.cycles], ['Done', st.completed], ['Stalls', st.stalls], ['Flushes', st.flushes], ['Fwds', st.forwards], ['CPI', cpi(st.cycles ? st : st).toFixed(2)], ['Effic.', (efficiency(st) * 100).toFixed(0) + '%']] as [string, string | number][]).map(([k, v]) => <div key={k}><div className="text-slate-400 text-[10px]">{k}</div><div className="text-sm font-bold">{v}</div></div>)}
      </section>
      <section className="bg-[#10203f] border border-blue-900 rounded-xl px-3 py-1.5 flex gap-2 items-center min-w-0 overflow-hidden"><Lightbulb className="text-yellow-300 shrink-0" size={18} />
        <p className="text-[11px] text-slate-300 line-clamp-2">Click a stage card or a timeline row to inspect it. CPI includes pipeline fill/drain cycles, so it is above 1 even without hazards.</p></section>
    </div>
  );
}
