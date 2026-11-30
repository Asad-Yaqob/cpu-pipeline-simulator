export interface Example { name: string; code: string; mem?: Record<number, number>; regs?: Record<number, number> }
export const EXAMPLES: Example[] = [
  { name: '1. Arithmetic operations', code: 'ADDI R1, R0, 10\nADDI R2, R0, 5\nADD R3, R1, R2\nSUB R4, R1, R2\nAND R5, R1, R2\nOR R6, R1, R2' },
  { name: '2. Load and store', mem: { 0: 100, 4: 200 }, code: 'LW R1, 0(R0)\nLW R2, 4(R0)\nADDI R4, R0, 1\nADD R3, R1, R2\nSW R3, 12(R0)' },
  { name: '3. Data hazard (load-use stall)', mem: { 0: 42 }, regs: { 4: 8 }, code: 'ADDI R2, R0, 0\nLW R1, 0(R2)\nADD R3, R1, R4   # needs R1 immediately -> stall\nSUB R5, R3, R4' },
  { name: '4. Branch hazard (flush)', code: 'ADDI R1, R0, 1\nBEQ R1, R1, skip   # taken: flushes 2 instructions\nADDI R2, R0, 99\nADDI R2, R0, 98\nskip: ADDI R3, R0, 3' },
  { name: '5. Forwarding', code: 'ADDI R1, R0, 5\nADD R2, R1, R1   # EX/MEM -> EX\nADD R3, R2, R1   # EX/MEM + MEM/WB\nSUB R4, R3, R2' },
];
