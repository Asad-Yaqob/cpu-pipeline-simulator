# CPU Pipeline Simulator

Interactive 5-stage (IF/ID/EX/MEM/WB) MIPS-like pipeline simulator. React + TypeScript + Vite + Tailwind + Zustand + Framer Motion + Monaco. Runs fully in the browser.

## Run
    npm install
    npm run dev      # http://localhost:5173
    npm test         # engine unit tests (vitest)
    npm run build

## Architecture
    src/simulator/   Pure TypeScript engine, no React imports
      parser.ts      assembly -> Instr[], errors with line numbers
      cpu.ts         step(prev) -> next (pure), CPU class with snapshot history
      cpu.test.ts    engine tests
    src/store.ts     Zustand: UI state + CPU instance
    src/components/  Controls, CodeEditor, PipelineView, Timeline, Panels, ui
    src/examples.ts  five example programs
Animations only read engine state; they never drive it.

## Assembly syntax
    ADD/SUB/AND/OR rd, rs, rt      ADDI rd, rs, imm
    LW rd, imm(rs)                 SW rt, imm(rs)      (byte addresses, multiples of 4)
    BEQ/BNE rs, rt, label|offset   offset counts instructions after the branch
    # comment    label:    registers R0..R15 (R0 = 0)

## CPU policies
- Every stage reads the previous cycle's latches (IF/ID, ID/EX, EX/MEM, MEM/WB); nothing moves two stages in one cycle.
- Register file writes in WB happen before ID reads in the same cycle.
- Forwarding: EX/MEM -> EX (priority), MEM/WB -> EX. LW data is not forwardable from EX/MEM.
- Load-use hazard: 1 stall (PC and IF/ID held, bubble into ID/EX).
- Branches resolve in EX, predict not-taken; a taken branch flushes IF and ID (2 instructions).
- WAR/WAW cannot occur in an in-order pipeline with one write stage; structural hazards are avoided
  by split instruction/data memory and a write-first register file.
- CPI = total cycles / completed instructions (fill and drain included). Efficiency = completed / cycles.
