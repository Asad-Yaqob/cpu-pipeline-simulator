import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Cpu, Download, ListTree, Calculator, Database, CheckCircle2 } from 'lucide-react';
import { Stage, State } from '../simulator/cpu';
import { useSim } from '../store';
import { Panel, STAGE_COLOR, STAGE_NAME } from './ui';

const STAGES: Stage[] = ['IF', 'ID', 'EX', 'MEM', 'WB'];
const ICON = { IF: Download, ID: ListTree, EX: Calculator, MEM: Database, WB: CheckCircle2 };
const hex = (n: number) => '0x' + (n >>> 0).toString(16).padStart(2, '0');

export function stageInfo(st: Stage, s: State): string[] {
  const sl = s.stages[st], ev = s.events;
  if (!sl) return ['bubble / idle'];
  const i = sl.ins;
  switch (st) {
    case 'IF': return [`PC = ${hex(sl.pc * 4)}`, `imem[${sl.pc}] fetched`];
    case 'ID': {
      const ix = s.idex;
      return [`op ${i.op}  rs R${i.rs}  rt R${i.rt}`, ix && ix.slot.uid === sl.uid ? `A=${ix.a}  B=${ix.b}` : 'STALLED - held in IF/ID'];
    }
    case 'EX': {
      const out = ev.alu ? [`${ev.alu.op}: ${ev.alu.a}, ${ev.alu.b}`, `result = ${ev.alu.result}`] : [];
      if (ev.branch) out.push(`${ev.branch.a} vs ${ev.branch.b}: ${ev.branch.taken ? 'TAKEN -> ' + ev.branch.target : 'not taken'}`);
      for (const f of ev.forwards) out.push(`fwd R${f.reg} ${f.from} -> ${f.to}`);
      return out;
    }
    case 'MEM': return ev.mem ? [`${ev.mem.kind.toUpperCase()} @ ${hex(ev.mem.addr)}`, `data = ${ev.mem.value}`] : ['no memory access'];
    case 'WB': return ev.regWrite ? [`R${ev.regWrite.reg} <- ${ev.regWrite.value}`, 'register updated'] : ['no register write'];
  }
}

const COL: Record<Stage, number> = { IF: 10, ID: 30, EX: 50, MEM: 70, WB: 90 };
/** Curved forwarding paths drawn from EX/MEM or MEM/WB back into EX. Driven purely by engine events. */
function ForwardPaths({ state }: { state: State }) {
  const fw = state.events.forwards;
  return (
    <div className="relative h-11 shrink-0">
      <svg viewBox="0 0 100 20" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
        {fw.map((f, i) => {
          const sx = COL[f.from === 'EX/MEM' ? 'MEM' : 'WB'], ex = COL.EX + (f.to === 'A' ? -2.5 : 2.5);
          return <motion.path key={`${state.cycle}-${i}`} d={`M${sx} 0 C ${sx} 22, ${ex} 22, ${ex} 0`} fill="none" stroke="#FACC15" strokeWidth={2}
            vectorEffect="non-scaling-stroke" strokeDasharray="5 3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} />;
        })}
      </svg>
      {fw.map((f, i) => (
        <span key={`${state.cycle}-l${i}`} className="absolute top-1 -translate-x-1/2 text-[10px] font-mono bg-yellow-400/20 text-yellow-200 border border-yellow-500/50 rounded px-1"
          style={{ left: `${(COL[f.from === 'EX/MEM' ? 'MEM' : 'WB'] + COL.EX) / 2 + (f.to === 'A' ? -1.5 : 1.5)}%`, top: f.to === 'A' ? 2 : 18 }}>
          R{f.reg} {f.from}→{f.to}
        </span>
      ))}
    </div>
  );
}

export function PipelineView() {
  const { state, selStage, selectStage } = useSim();
  const flushed = new Set(state.events.flushed);
  return (
    <Panel title="CPU Pipeline" icon={<Cpu size={16} className="text-blue-400" />} className="h-full">
      <div className="flex flex-col flex-1 min-h-0">
      <div className="flex items-stretch gap-1 flex-1 min-h-0">
        {STAGES.map((st, k) => {
          const sl = state.stages[st], c = STAGE_COLOR[st], Icon = ICON[st];
          const stalled = st === 'ID' && !!state.events.stall;
          return (
            <div key={st} className="flex items-stretch flex-1 min-w-0 gap-1">
              <motion.button onClick={() => selectStage(selStage === st ? null : st)} animate={{ boxShadow: sl ? `0 0 18px ${c}77` : '0 0 0 transparent', opacity: sl ? 1 : 0.55 }}
                className="flex-1 min-h-0 min-w-0 rounded-xl border-2 p-2 text-left flex flex-col gap-1 overflow-hidden"
                style={{ borderColor: selStage === st ? '#fff' : c, background: `linear-gradient(160deg, ${c}44, ${c}11)` }}>
                <div className="flex items-center gap-1.5 font-bold shrink-0" style={{ color: c }}><Icon size={16} />{st}<span className="text-[10px] font-normal text-slate-300 truncate">{STAGE_NAME[st]}</span></div>
                <div className="h-8 relative shrink-0">
                  <AnimatePresence mode="popLayout">
                    <motion.div key={sl ? sl.uid : `b${state.cycle}`} initial={{ x: -24, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 24, opacity: 0 }}
                      className={`font-mono text-xs rounded px-1.5 py-1 truncate ${sl ? (flushed.has(sl.uid) ? 'bg-red-600/60 line-through' : stalled ? 'bg-orange-600/60' : 'bg-black/40') : 'border border-dashed border-slate-600 text-slate-500'}`}>
                      {sl ? sl.ins.text : 'bubble'}
                    </motion.div>
                  </AnimatePresence>
                </div>
                <ul className="font-mono text-[11px] text-slate-200 space-y-0.5 overflow-auto flex-1 min-h-0">{stageInfo(st, state).map((l, i) => <li key={i} className="truncate" title={l}>{l}</li>)}</ul>
              </motion.button>
              {k < 4 && <ArrowRight size={18} style={{ color: STAGE_COLOR[STAGES[k + 1]!] }} className="shrink-0 self-center" />}
            </div>
          );
        })}
      </div>
      <ForwardPaths state={state} />
      </div>
    </Panel>
  );
}
