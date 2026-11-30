import { ReactNode } from 'react';
import { Stage } from '../simulator/cpu';
export const STAGE_COLOR: Record<Stage, string> = { IF: '#3B82F6', ID: '#22C55E', EX: '#F59E0B', MEM: '#A855F7', WB: '#14B8A6' };
export const STAGE_NAME: Record<Stage, string> = { IF: 'Instruction Fetch', ID: 'Instruction Decode', EX: 'Execute', MEM: 'Memory Access', WB: 'Write Back' };
export const STAGE_HELP: Record<Stage, string> = {
  IF: 'Reads the instruction at the PC from instruction memory and increments the PC. Stops fetching during a stall.',
  ID: 'Decodes the opcode, reads source registers, and checks for load-use hazards. A hazard freezes IF/ID and inserts a bubble.',
  EX: 'The ALU computes arithmetic results or load/store addresses. Forwarding muxes pick fresher operands; branches are resolved here.',
  MEM: 'LW reads and SW writes data memory. Other instructions just pass their ALU result along.',
  WB: 'Writes the result into the register file. The instruction is now complete.',
};
export const Panel = ({ title, icon, right, children, className = '' }: { title: string; icon?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`bg-[#151D32] border border-[#293750] rounded-xl flex flex-col min-h-0 min-w-0 shadow-lg ${className}`}>
    <header className="flex items-center gap-2 px-3 pt-2 pb-1 text-sm font-semibold shrink-0">{icon}<span>{title}</span><span className="ml-auto font-normal">{right}</span></header>
    <div className="px-3 pb-2 min-h-0 flex-1 overflow-auto flex flex-col">{children}</div>
  </section>
);
