import { Cpu, GraduationCap, SkipBack, SkipForward, Play, Pause, RotateCcw } from 'lucide-react';
import { useSim } from '../store';
import { ReactNode } from 'react';

export const Header = () => (
  <div className="flex items-center gap-3 h-full">
    <Cpu className="text-blue-400" size={28} />
    <div className="leading-tight"><h1 className="text-lg font-bold">CPU Pipeline Simulator</h1><p className="text-[11px] text-slate-400">Visualize how instructions flow through a 5-stage pipeline</p></div>
    <span className="ml-auto flex items-center gap-1 text-xs border border-[#293750] bg-[#1B2740] rounded-full px-3 py-1"><GraduationCap size={14} />MIPS-like 32-bit CPU</span>
  </div>
);

const Btn = ({ children, onClick, title, primary, disabled }: { children: ReactNode; onClick: () => void; title: string; primary?: boolean; disabled?: boolean }) => (
  <button title={title} onClick={onClick} disabled={disabled}
    className={`flex items-center gap-1.5 px-3 h-8 rounded-lg text-sm border disabled:opacity-40 ${primary ? 'bg-blue-600 border-blue-400 shadow-[0_0_12px_#3B82F688]' : 'bg-[#1B2740] border-[#293750] hover:bg-[#223052]'}`}>{children}</button>
);

export function ControlBar() {
  const { state, cpu, running, speed, next, back, reset, toggleRun, setSpeed } = useSim();
  const done = cpu.done && state.cycle > 0;
  const status = running ? 'Running' : done ? 'Finished' : state.cycle === 0 ? 'Ready' : 'Paused';
  const hz = state.events.stall ? 'Stalled' : state.events.flushed.length ? 'Flushing' : null;
  return (
    <div className="h-full flex items-center gap-2 px-3 bg-[#151D32] border border-[#293750] rounded-xl">
      <span className="text-sm text-slate-400">Clock Cycle:</span>
      <span className="font-mono bg-[#0B1020] border border-[#293750] rounded-lg px-3 py-0.5 min-w-[56px] text-center">{state.cycle}</span>
      <div className="mx-auto flex gap-2">
        <Btn title="Previous cycle (restores full snapshot)" onClick={back} disabled={state.cycle === 0}><SkipBack size={14} />Previous</Btn>
        <Btn primary title="Advance exactly one clock cycle" onClick={next} disabled={cpu.done}><SkipForward size={14} />Next Cycle</Btn>
        <Btn title="Run automatically" onClick={() => toggleRun(true)} disabled={cpu.done || running}><Play size={14} />Run</Btn>
        <Btn title="Pause" onClick={() => toggleRun(false)} disabled={!running}><Pause size={14} />Pause</Btn>
        <Btn title="Reset to initial CPU state" onClick={reset}><RotateCcw size={14} />Reset</Btn>
      </div>
      <span className="text-xs px-2 py-1 rounded-full bg-[#1B2740] border border-[#293750]">{hz ?? status}</span>
      <label className="flex items-center gap-2 text-sm text-slate-400">Speed
        <input type="range" min={0.5} max={5} step={0.5} value={speed} onChange={e => setSpeed(+e.target.value)} className="w-28 accent-blue-500" />
        <span className="font-mono text-slate-200 w-8">{speed}x</span></label>
    </div>
  );
}
