import { describe, it, expect } from 'vitest';
import { parse } from './parser';
import { CPU, cpi } from './cpu';

const run = (src: string) => { const { program, errors } = parse(src); expect(errors).toEqual([]); const c = new CPU(program); c.runToEnd(); return c; };

describe('parser', () => {
  it('reports line numbers', () => {
    const { errors } = parse('ADD R1, R2, R3\nFOO R1\nLW R1, 3(R2)\nADD R1, R2, R99');
    expect(errors.map(e => e.line)).toEqual([2, 3, 4]);
  });
  it('resolves labels and numeric offsets', () => {
    const { program } = parse('BEQ R0, R0, end\nADDI R1, R0, 1\nBNE R1, R0, -2\nend: ADDI R2, R0, 2');
    expect(program[0]!.target).toBe(3); expect(program[2]!.target).toBe(1);
  });
});

describe('pipeline', () => {
  it('independent instructions: n+4 cycles, no stalls', () => {
    const s = run('ADDI R1,R0,1\nADDI R2,R0,2\nADDI R3,R0,3').state;
    expect(s.stats).toMatchObject({ cycles: 7, completed: 3, stalls: 0, flushes: 0, forwards: 0 });
    expect(s.trace[1]!.cells).toEqual({ 1: 'IF', 2: 'ID', 3: 'EX', 4: 'MEM', 5: 'WB' });
    expect(cpi(s.stats)).toBeCloseTo(7 / 3);
  });
  it('forwards EX/MEM and MEM/WB without stalling', () => {
    const s = run('ADDI R1,R0,5\nADD R2,R1,R1\nADD R3,R2,R1').state;
    expect(s.regs[2]).toBe(10); expect(s.regs[3]).toBe(15);
    expect(s.stats.stalls).toBe(0); expect(s.stats.forwards).toBe(4); expect(s.stats.cycles).toBe(7);
  });
  it('load-use inserts exactly one stall and still computes correctly', () => {
    const s = run('ADDI R1,R0,7\nSW R1,0(R0)\nLW R2,0(R0)\nADD R3,R2,R2').state;
    expect(s.regs[3]).toBe(14); expect(s.mem[0]).toBe(7);
    expect(s.stats.stalls).toBe(1); expect(s.stats.cycles).toBe(9);
    expect(s.trace[4]!.cells[5]).toBe('STALL');
  });
  it('taken branch flushes IF and ID instructions (2-cycle penalty)', () => {
    const s = run('ADDI R1,R0,1\nBEQ R1,R1,1\nADDI R2,R0,99\nADDI R3,R0,3').state;
    expect(s.regs[2]).toBe(0); expect(s.regs[3]).toBe(3); expect(s.stats.flushes).toBe(2);
  });
  it('not-taken branch does not flush', () => {
    const s = run('ADDI R1,R0,1\nBNE R1,R1,5\nADDI R2,R0,9').state;
    expect(s.regs[2]).toBe(9); expect(s.stats.flushes).toBe(0);
  });
  it('R0 stays zero', () => { expect(run('ADDI R0,R0,5\nADD R1,R0,R0').state.regs.slice(0, 2)).toEqual([0, 0]); });
  it('loop with backward branch terminates correctly', () => {
    const c = run('ADDI R1,R0,3\nloop: ADDI R2,R2,2\nADDI R1,R1,-1\nBNE R1,R0,loop');
    expect(c.state.regs[2]).toBe(6);
  });
  it('back() restores the exact previous state', () => {
    const { program } = parse('ADDI R1,R0,1\nADD R2,R1,R1\nADD R3,R2,R2');
    const c = new CPU(program); c.step(); c.step(); const snap = structuredClone(c.state); c.step(); c.step();
    c.back(); c.back(); expect(c.state).toEqual(snap);
  });
});
