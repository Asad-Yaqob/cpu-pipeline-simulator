/**
 * 5-stage MIPS-like pipeline. Pure TypeScript, no UI dependencies.
 *
 * Cycle model: step() computes cycle c from the PREVIOUS cycle's latches only.
 *   prev.ifid -> in ID during c, prev.idex -> EX, prev.exmem -> MEM, prev.memwb -> WB,
 *   and IF fetches from prev.pc. Every stage reads `prev` and writes `next`, so an
 *   instruction can never advance two stages in one cycle.
 * Policies:
 *   - Register file writes in WB happen first in the cycle, so ID reads the new value.
 *   - Forwarding: EX/MEM -> EX (priority), MEM/WB -> EX. A LW result is NOT available from EX/MEM.
 *   - Load-use hazard: if the instruction in EX is LW and ID needs its destination,
 *     stall 1 cycle (hold PC and IF/ID, insert a bubble into ID/EX).
 *   - Branches resolve in EX, predict not-taken. Taken branch flushes the instructions in
 *     IF and ID (2-cycle penalty) and redirects the PC.
 * Stats: CPI = total cycles / completed instructions (fill and drain cycles are included,
 *   so CPI > 1 even for stall-free code). Efficiency = completed / cycles.
 */
import { Instr, REG_COUNT, dest, sources } from './parser';

export type Stage = 'IF' | 'ID' | 'EX' | 'MEM' | 'WB';
export type Cell = Stage | 'STALL' | 'FLUSH';
export interface Slot { uid: number; pc: number; ins: Instr }
export interface IDEX { slot: Slot; a: number; b: number }
export interface EXMEM { slot: Slot; alu: number; sv: number }
export interface MEMWB { slot: Slot; value: number }

export interface CycleEvents {
  forwards: { from: 'EX/MEM' | 'MEM/WB'; reg: number; to: 'A' | 'B'; consumer: number; producer: number }[];
  stall: { reason: string; consumer: number; producer: number } | null;
  flushed: number[];
  branch: { taken: boolean; a: number; b: number; target: number } | null;
  alu: { op: string; a: number; b: number; result: number } | null;
  mem: { kind: 'read' | 'write'; addr: number; value: number } | null;
  regWrite: { reg: number; value: number } | null;
}
export interface Stats { cycles: number; completed: number; stalls: number; flushes: number; forwards: number }

export interface State {
  cycle: number; pc: number; nextUid: number;
  regs: number[]; mem: Record<number, number>;
  ifid: Slot | null; idex: IDEX | null; exmem: EXMEM | null; memwb: MEMWB | null;
  /** Which instruction occupied each stage during the cycle just executed. */
  stages: Record<Stage, Slot | null>;
  trace: Record<number, { text: string; pc: number; cells: Record<number, Cell> }>;
  events: CycleEvents; stats: Stats;
}

const emptyEvents = (): CycleEvents => ({ forwards: [], stall: null, flushed: [], branch: null, alu: null, mem: null, regWrite: null });

export function initialState(mem: Record<number, number> = {}, regs: Record<number, number> = {}): State {
  const r = new Array<number>(REG_COUNT).fill(0);
  for (const [k, v] of Object.entries(regs)) if (Number(k) !== 0) r[Number(k)] = v | 0;
  return {
    cycle: 0, pc: 0, nextUid: 1, regs: r, mem: { ...mem },
    ifid: null, idex: null, exmem: null, memwb: null,
    stages: { IF: null, ID: null, EX: null, MEM: null, WB: null },
    trace: {}, events: emptyEvents(), stats: { cycles: 0, completed: 0, stalls: 0, flushes: 0, forwards: 0 },
  };
}

export function isDone(s: State, program: Instr[]): boolean {
  return s.pc >= program.length && !s.ifid && !s.idex && !s.exmem && !s.memwb;
}

function aluCompute(op: Instr['op'], a: number, b: number, imm: number): number {
  switch (op) {
    case 'ADD': return (a + b) | 0;
    case 'SUB': case 'BEQ': case 'BNE': return (a - b) | 0;
    case 'AND': return a & b;
    case 'OR': return a | b;
    default: return (a + imm) | 0; // ADDI, LW, SW (address calc)
  }
}

/** Pure function: previous state in, next state out. */
export function step(prev: State, program: Instr[]): State {
  if (isDone(prev, program)) return prev;
  const n = structuredClone(prev) as State;
  const ev = emptyEvents();
  const c = prev.cycle + 1;
  const mark = (slot: Slot | null | undefined, cell: Cell) => { if (slot) n.trace[slot.uid]!.cells[c] = cell; };
  n.cycle = c; n.events = ev;
  n.stages = { IF: null, ID: prev.ifid, EX: prev.idex?.slot ?? null, MEM: prev.exmem?.slot ?? null, WB: prev.memwb?.slot ?? null };

  // ---- WB (first half-cycle: ID below reads the updated register file)
  if (prev.memwb) {
    const { slot, value } = prev.memwb; const d = dest(slot.ins);
    if (d !== null) { n.regs[d] = value; ev.regWrite = { reg: d, value }; }
    n.stats.completed++; mark(slot, 'WB');
  }

  // ---- MEM
  n.memwb = null;
  if (prev.exmem) {
    const { slot, alu, sv } = prev.exmem; let value = alu;
    if (slot.ins.op === 'LW') { value = n.mem[alu] ?? 0; ev.mem = { kind: 'read', addr: alu, value }; }
    else if (slot.ins.op === 'SW') { n.mem[alu] = sv; ev.mem = { kind: 'write', addr: alu, value: sv }; }
    n.memwb = { slot, value }; mark(slot, 'MEM');
  }

  // ---- EX (forwarding + ALU + branch resolution)
  n.exmem = null;
  let taken: number | null = null;
  if (prev.idex) {
    const { slot, a: ra, b: rb } = prev.idex; const ins = slot.ins;
    const fwd = (r: number, val: number, port: 'A' | 'B') => {
      if (r === 0) return 0;
      const em = prev.exmem, mw = prev.memwb;
      if (em && dest(em.slot.ins) === r && em.slot.ins.op !== 'LW') {
        ev.forwards.push({ from: 'EX/MEM', reg: r, to: port, consumer: slot.uid, producer: em.slot.uid }); return em.alu;
      }
      if (mw && dest(mw.slot.ins) === r) {
        ev.forwards.push({ from: 'MEM/WB', reg: r, to: port, consumer: slot.uid, producer: mw.slot.uid }); return mw.value;
      }
      return val;
    };
    const uses = sources(ins);
    const a = uses.includes(ins.rs) ? fwd(ins.rs, ra, 'A') : ra;
    const b = ['ADD', 'SUB', 'AND', 'OR', 'SW', 'BEQ', 'BNE'].includes(ins.op) ? fwd(ins.rt, rb, 'B') : rb;
    const result = aluCompute(ins.op, a, b, ins.imm);
    ev.alu = { op: ins.op, a, b: ins.op === 'ADDI' || ins.op === 'LW' || ins.op === 'SW' ? ins.imm : b, result };
    if (ins.op === 'BEQ' || ins.op === 'BNE') {
      const t = ins.op === 'BEQ' ? a === b : a !== b;
      ev.branch = { taken: t, a, b, target: ins.target };
      if (t) taken = ins.target;
    }
    n.exmem = { slot, alu: result, sv: b }; mark(slot, 'EX');
  }
  n.stats.forwards += ev.forwards.length;

  // ---- ID (load-use hazard detection, register read)
  n.idex = null;
  let stall = false;
  const d = prev.ifid;
  if (d) {
    const lw = prev.idex?.slot;
    if (lw && lw.ins.op === 'LW' && dest(lw.ins) !== null && sources(d.ins).includes(dest(lw.ins)!)) {
      stall = true;
      ev.stall = { reason: `Load-use: R${dest(lw.ins)} is loaded by LW and needed immediately`, consumer: d.uid, producer: lw.uid };
      n.stats.stalls++; mark(d, 'STALL');
    } else {
      n.idex = { slot: d, a: n.regs[d.ins.rs] ?? 0, b: n.regs[d.ins.rt] ?? 0 }; mark(d, 'ID');
    }
  }

  // ---- IF
  if (stall) { n.ifid = prev.ifid; n.pc = prev.pc; }
  else {
    n.ifid = null;
    const ins = program[prev.pc];
    if (ins) {
      const slot: Slot = { uid: n.nextUid++, pc: prev.pc, ins };
      n.trace[slot.uid] = { text: ins.text, pc: slot.pc, cells: {} };
      n.ifid = slot; n.stages.IF = slot; n.pc = prev.pc + 1; mark(slot, 'IF');
    }
  }

  // ---- Taken branch: flush wrong-path instructions in IF and ID
  if (taken !== null) {
    for (const s of [n.ifid, n.idex?.slot ?? null]) if (s) { ev.flushed.push(s.uid); mark(s, 'FLUSH'); }
    n.stats.flushes += ev.flushed.length;
    n.ifid = null; n.idex = null; n.pc = taken;
  }
  n.stats.cycles = c;
  return n;
}

export const cpi = (s: Stats) => (s.completed ? s.cycles / s.completed : 0);
export const efficiency = (s: Stats) => (s.cycles ? s.completed / s.cycles : 0);

/** Snapshot history gives exact Previous/Next/Reset; animation never touches this. */
export class CPU {
  private history: State[];
  constructor(public program: Instr[], private init = initialState()) { this.history = [init]; }
  get state() { return this.history[this.history.length - 1]!; }
  get done() { return isDone(this.state, this.program); }
  step() { if (!this.done) this.history.push(step(this.state, this.program)); return this.state; }
  back() { if (this.history.length > 1) this.history.pop(); return this.state; }
  reset() { this.history = [this.init]; return this.state; }
  runToEnd(max = 10_000) { while (!this.done && this.history.length < max) this.step(); return this.state; }
}
