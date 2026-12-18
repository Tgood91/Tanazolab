// harness.ts — generic JSON parity runner.
import assert from "node:assert/strict";

export interface ParityCase {
  fn: string;
  input: unknown[];
  expected: unknown;
}

export function runParity(
  moduleName: string,
  fns: Record<string, (...args: any[]) => unknown>,
  cases: ParityCase[],
): { passed: number; total: number } {
  let passed = 0;
  for (const c of cases) {
    const fn = fns[c.fn];
    assert.ok(fn, `${moduleName}: missing function ${c.fn}`);
    const actual = fn(...c.input);
    assert.deepStrictEqual(
      actual,
      c.expected,
      `${moduleName}.${c.fn}(${JSON.stringify(c.input)}) = ${JSON.stringify(actual)}, golden says ${JSON.stringify(c.expected)}`,
    );
    passed++;
  }
  return { passed, total: cases.length };
}
