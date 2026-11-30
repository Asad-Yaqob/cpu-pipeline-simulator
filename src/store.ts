import { create } from 'zustand';
import { CPU, State, Stage, initialState } from './simulator/cpu';
import { parse, ParseError } from './simulator/parser';
import { EXAMPLES, Example } from './examples';

interface Sim {
  source: string; errors: ParseError[]; init: Example; cpu: CPU; state: State; prev: State | null;
  running: boolean; speed: number; selStage: Stage | null; selUid: number | null;
  setSource(s: string): void; loadExample(i: number): void; loadProgram(): void; clear(): void;
  next(): void; back(): void; reset(): void; toggleRun(run?: boolean): void; setSpeed(v: number): void;
  selectStage(s: Stage | null): void; selectUid(u: number | null): void;
}
const build = (ex: Example): { cpu: CPU; errors: ParseError[] } => {
  const { program, errors } = parse(ex.code);
  return { cpu: new CPU(errors.length ? [] : program, initialState(ex.mem, ex.regs)), errors };
};
const first = EXAMPLES[4]!, b0 = build(first);

export const useSim = create<Sim>((set, get) => ({
  source: first.code, errors: b0.errors, init: first, cpu: b0.cpu, state: b0.cpu.state, prev: null,
  running: false, speed: 1, selStage: null, selUid: null,
  setSource: source => set({ source }),
  loadExample: i => { const ex = EXAMPLES[i]!, b = build(ex); set({ source: ex.code, init: ex, cpu: b.cpu, state: b.cpu.state, errors: b.errors, prev: null, running: false, selUid: null }); },
  loadProgram: () => { const ex = { ...get().init, code: get().source }, b = build(ex); set({ init: ex, cpu: b.cpu, state: b.cpu.state, errors: b.errors, prev: null, running: false, selUid: null }); },
  clear: () => set({ source: '', errors: [], cpu: new CPU([]), state: initialState(), prev: null, running: false, init: { name: '', code: '' } }),
  next: () => { const { cpu, state } = get(); if (cpu.done) return set({ running: false }); cpu.step(); set({ prev: state, state: cpu.state, running: !cpu.done && get().running }); },
  back: () => { const { cpu } = get(); cpu.back(); set({ state: cpu.state, prev: null, running: false }); },
  reset: () => { const { cpu } = get(); set({ state: cpu.reset(), prev: null, running: false, selUid: null }); },
  toggleRun: run => set(s => ({ running: run ?? !s.running })),
  setSpeed: speed => set({ speed }),
  selectStage: selStage => set({ selStage }), selectUid: selUid => set({ selUid }),
}));
