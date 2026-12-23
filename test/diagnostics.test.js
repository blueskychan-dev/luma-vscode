'use strict';

const assert = require('assert');
const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const { parseLumaDiagnostics } = require('../src/diagnostics');

// 1. Validate JSON grammar, snippets, language-configuration, and package.json
for (const rel of [
  'package.json',
  'language-configuration.json',
  'syntaxes/luma.tmLanguage.json',
  'snippets/luma.json',
]) {
  const full = path.join(__dirname, '..', rel);
  const parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
  assert(parsed && typeof parsed === 'object', `${rel} must parse to JSON object`);
}

// 2. Validate every regex in the TextMate grammar compiles cleanly
const grammar = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', 'syntaxes/luma.tmLanguage.json'), 'utf8')
);
function checkRegexes(obj) {
  if (Array.isArray(obj)) {
    obj.forEach(checkRegexes);
    return;
  }
  if (obj && typeof obj === 'object') {
    for (const key of ['match', 'begin', 'end']) {
      if (typeof obj[key] === 'string') {
        new RegExp(obj[key]);
      }
    }
    Object.values(obj).forEach(checkRegexes);
  }
}
checkRegexes(grammar);

// 3. Unit test diagnostic parser with multi-error compiler output
const sampleOutput = `
error[E0401]: type mismatch in variable initialization
  --> tests/diagnostics/type_and_undef_fail.lm:7:11
   |
 7 |     const bad: i64 = "notAnInt";
   |           ^^^
  caused by: the initializer expression type does not match the explicit type annotation
  used by: function 'main'
  help / what you can do: update the type annotation or change the initializer expression to match

error[E0201]: cannot assign to immutable binding
  --> tests/safety/immut_fail.lm:4:5
   |
 4 |     num = 2;
   |     ^^^
  caused by: variables declared with 'const' (and function parameters) are immutable
  defined at: tests/safety/immut_fail.lm:3:11 ('num')
  used by: function 'main'
  help / what you can do: change 'const' to 'let' if you intend to mutate this variable
`;

const diags = parseLumaDiagnostics(sampleOutput, 'fallback.lm');
assert.strictEqual(diags.length, 2);
assert.strictEqual(diags[0].code, 'E0401');
assert.strictEqual(diags[0].line, 6);
assert.strictEqual(diags[0].col, 10);
assert.strictEqual(diags[0].length, 3);
assert(diags[0].message.includes('caused by:'));
assert(diags[0].message.includes('help:'));
assert.strictEqual(diags[0].related, null);

assert.strictEqual(diags[1].code, 'E0201');
assert.strictEqual(diags[1].line, 3);
assert.strictEqual(diags[1].col, 4);
assert.strictEqual(diags[1].length, 3);
assert.deepStrictEqual(diags[1].related, {
  file: 'tests/safety/immut_fail.lm',
  line: 2,
  col: 10,
  label: "defined here ('num')",
});

// 4. Integration test against live ../luma/build/luma if available
const localLuma = path.join(__dirname, '..', '..', 'luma', 'build', 'luma');
const testFail = path.join(__dirname, '..', '..', 'luma', 'tests', 'diagnostics', 'type_and_undef_fail.lm');
if (fs.existsSync(localLuma) && fs.existsSync(testFail)) {
  const res = cp.spawnSync(localLuma, ['check', testFail], { encoding: 'utf8' });
  const live = parseLumaDiagnostics(`${res.stdout}\n${res.stderr}`, testFail);
  assert.strictEqual(live.length, 3, `expected 3 diagnostics from live luma check, got ${live.length}`);
  assert.deepStrictEqual(
    live.map((d) => d.code),
    ['E0401', 'E0301', 'E0303']
  );
  assert(live[2].related && live[2].related.line === 1, 'expected defined-at link for E0303');
  console.log('Live luma check integration test passed (3 diagnostics parsed).');

  // 5. Integration test for `luma fmt --stdin` formatter provider
  const rawSrc = 'function add(a:i64,b:i64):i64{\nreturn a+b;\n}\n';
  const expectedFmt = 'function add(a: i64, b: i64): i64 {\n    return a + b;\n}\n';
  const fmtRes = cp.spawnSync(localLuma, ['fmt', '--stdin'], { input: rawSrc, encoding: 'utf8' });
  assert.strictEqual(fmtRes.status, 0, `luma fmt --stdin failed: ${fmtRes.stderr}`);
  assert.strictEqual(fmtRes.stdout, expectedFmt, `unexpected format output: ${JSON.stringify(fmtRes.stdout)}`);
  const fmtRes2 = cp.spawnSync(localLuma, ['fmt', '--stdin'], { input: fmtRes.stdout, encoding: 'utf8' });
  assert.strictEqual(fmtRes2.stdout, expectedFmt, 'luma fmt --stdin must be idempotent');
  console.log('Live luma fmt --stdin integration test passed.');

  // 6. Integration test for `luma test` command + v0.6 Map/Set/str/asm support
  const os = require('os');
  const tmpTest = path.join(os.tmpdir(), `luma_vscode_ut_${process.pid}.lm`);
  fs.writeFileSync(
    tmpTest,
    '@test\nfunction testV06() {\n    let m = Map<str, i64>.new();\n    m.set("  hi  ".trim().toUpper(), 42);\n    assert((m.get("HI") ?? 0) == 42);\n    let s = Set<i64>.new();\n    assert(s.add(7) && s.has(7));\n    unsafe { asm("nop"); }\n}\n'
  );
  try {
    const testRes = cp.spawnSync(localLuma, ['test', tmpTest], { encoding: 'utf8' });
    assert.strictEqual(testRes.status, 0, `luma test failed: ${testRes.stdout}\n${testRes.stderr}`);
    assert(testRes.stdout.includes('test result: ok. 1 passed; 0 failed'), `unexpected test output: ${testRes.stdout}`);
    console.log('Live luma test integration test passed (Map, Set, str, asm).');
  } finally {
    fs.rmSync(tmpTest, { force: true });
  }
}

console.log('All luma-vscode tests passed.');
