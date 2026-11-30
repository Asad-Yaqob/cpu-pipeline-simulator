/**
 * Assembly syntax (one instruction per line, '#' or ';' starts a comment):
 *   ADD/SUB/AND/OR rd, rs, rt
 *   ADDI           rd, rs, imm
 *   LW             rd, imm(rs)      SW rt, imm(rs)   (byte addresses, word-aligned)
 *   BEQ/BNE        rs, rt, target   target = label OR numeric offset counted in
 *                                   instructions from the instruction AFTER the branch
 * Registers: R0..R15 (R0 is hard-wired to 0). Labels: "name:" on its own line or before an instruction.
 * PC counts instructions (instruction i lives at byte address 4*i).
 */
export type Op = 'ADD' | 'SUB' | 'AND' | 'OR' | 'ADDI' | 'LW' | 'SW' | 'BEQ' | 'BNE';
export const REG_COUNT = 16;

export interface Instr {
  op: Op; rd: number; rs: number; rt: number; imm: number;
  target: number; // absolute instruction index (branches only)
  text: string; line: number;
}
export interface ParseError { line: number; message: string }

const R_TYPE: Op[] = ['ADD', 'SUB', 'AND', 'OR'];
const BRANCH: Op[] = ['BEQ', 'BNE'];

/** Destination register, or null if the instruction does not write one. */
export function dest(i: Instr): number | null {
  return ([...R_TYPE, 'ADDI', 'LW'] as Op[]).includes(i.op) && i.rd !== 0 ? i.rd : null;
}
/** Source registers read by the instruction. */
export function sources(i: Instr): number[] {
  if (R_TYPE.includes(i.op) || BRANCH.includes(i.op) || i.op === 'SW') return [i.rs, i.rt];
  return [i.rs]; // ADDI, LW
}

const reg = (s: string): number | null => {
  const m = /^R(\d{1,2})$/i.exec(s.trim());
  return m && Number(m[1]) < REG_COUNT ? Number(m[1]) : null;
};
const int = (s: string): number | null => (/^-?\d+$/.test(s.trim()) ? Number(s) : null);

export function parse(source: string): { program: Instr[]; errors: ParseError[] } {
  const errors: ParseError[] = [];
  const labels = new Map<string, number>();
  const pending: { text: string; line: number }[] = [];

  source.split('\n').forEach((raw, k) => {
    let t = raw.split(/[#;]/)[0]!.trim();
    const lab = /^([A-Za-z_]\w*):\s*(.*)$/.exec(t);
    if (lab) { labels.set(lab[1]!, pending.length); t = lab[2]!; }
    if (t) pending.push({ text: t, line: k + 1 });
  });

  const program: Instr[] = [];
  pending.forEach(({ text, line }, idx) => {
    const err = (message: string) => errors.push({ line, message });
    const m = /^([A-Za-z]+)\s*(.*)$/.exec(text)!;
    const op = m[1]!.toUpperCase() as Op;
    const args = m[2]!.split(',').map(s => s.trim()).filter(Boolean);
    const base: Instr = { op, rd: 0, rs: 0, rt: 0, imm: 0, target: 0, text: text.replace(/\s+/g, ' '), line };
    const need = (n: number) => (args.length === n ? true : (err(`${op} expects ${n} operands, got ${args.length}`), false));
    const R = (s: string | undefined) => { const r = reg(s ?? ''); if (r === null) err(`Invalid register "${s}"`); return r ?? 0; };

    if (R_TYPE.includes(op)) {
      if (need(3)) { base.rd = R(args[0]); base.rs = R(args[1]); base.rt = R(args[2]); }
    } else if (op === 'ADDI') {
      if (need(3)) {
        base.rd = R(args[0]); base.rs = R(args[1]);
        const v = int(args[2]!); if (v === null) err(`Invalid immediate "${args[2]}"`); else base.imm = v;
      }
    } else if (op === 'LW' || op === 'SW') {
      if (need(2)) {
        const r = R(args[0]);
        const mm = /^(-?\d+)\s*\(\s*(R\d+)\s*\)$/i.exec(args[1]!);
        if (!mm) err(`Expected offset(register), got "${args[1]}"`);
        else {
          base.imm = Number(mm[1]); base.rs = R(mm[2]);
          if (base.imm % 4 !== 0) err('Address offset must be a multiple of 4');
        }
        if (op === 'LW') base.rd = r; else base.rt = r;
      }
    } else if (BRANCH.includes(op)) {
      if (need(3)) {
        base.rs = R(args[0]); base.rt = R(args[1]);
        const off = int(args[2]!);
        if (off !== null) base.target = idx + 1 + off;
        else if (labels.has(args[2]!)) base.target = labels.get(args[2]!)!;
        else err(`Unknown label "${args[2]}"`);
      }
    } else err(`Unknown instruction "${m[1]}"`);
    program.push(base);
  });
  return { program, errors };
}
