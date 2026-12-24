'use strict';

const vscode = require('vscode');
const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const { parseLumaDiagnostics, resolveFilePath } = require('./diagnostics');

const HOVER_DOCS = {
  // Types
  i8: '`i8` — 8-bit signed integer (`-128` .. `127`). Checked overflow by default.',
  i16: '`i16` — 16-bit signed integer (`-32768` .. `32767`). Checked overflow by default.',
  i32: '`i32` — 32-bit signed integer. Checked overflow by default.',
  i64: '`i64` — 64-bit signed integer (default integer literal type). Checked overflow by default.',
  u8: '`u8` — 8-bit unsigned integer (`0` .. `255`). Returned by string byte indexing `s[i]`.',
  u16: '`u16` — 16-bit unsigned integer (`0` .. `65535`).',
  u32: '`u32` — 32-bit unsigned integer.',
  u64: '`u64` — 64-bit unsigned integer (`0` .. `18446744073709551615`).',
  f32: '`f32` — IEEE-754 32-bit floating-point number.',
  f64: '`f64` — IEEE-754 64-bit floating-point number (default float literal type).',
  bool: '`bool` — Boolean (`true` or `false`).',
  str: '`str` — Immutable UTF-8 NUL-terminated string with `.len()`, `==`, `+`, `s[i]`, `.slice()`, `.split()`, `.trim()`, `.replace()`, `.toUpper()`, `.toLower()`, `.startsWith()`, `.endsWith()`, `.contains()`, `.indexOf()`.',
  ptr: '`ptr` — 64-bit raw memory/function address for `unsafe` hardware and C/Rust FFI.',
  Vec: '`Vec<T>` — Owned heap-backed growable array with `.push()`, `.pop()`, `.len()`, `.cap()`, `.isEmpty()`, `.clear()`, bounds-checked `v[i]`, slice coercion, and deterministic zero-GC auto-drop.',
  Map: '`Map<K, V>` — Owned zero-GC hash map with `.set(k, v)`, `.get(k): V?`, `.has(k)`, `.remove(k)`, `.len()`, `.isEmpty()`, `.clear()`, and deterministic auto-drop.',
  Set: '`Set<T>` — Owned zero-GC hash set with `.add(v)`, `.has(v)`, `.remove(v)`, `.len()`, `.isEmpty()`, `.clear()`, and deterministic auto-drop.',
  StringBuilder: '`StringBuilder` — Owned mutable UTF-8 string builder with `.append()`, `.appendByte()`, `.appendInt()`, `.len()`, `.isEmpty()`, `.clear()`, `.toString()`, and deterministic auto-drop.',
  Result: '`Result<T, E>` — Tagged result constructed with `ok(v)` or `err(e)`. Supports exhaustive `switch`, `?` propagation, and `try { ... } catch (e) { ... }`.',
  // Keywords & directives
  const: '`const` — Immutable binding (default safe binding in Luma).',
  let: '`let` — Mutable binding. Reassignment and in-place field/element mutation are allowed.',
  mut: '`mut` — Mutable struct/Vec/Map/Set/StringBuilder parameter modifier (`function f(mut m: Map<str, i64>)`), passing by mutable reference.',
  unsafe: '`unsafe` — Explicitly gates raw memory (`memRead`/`memWrite`), inline assembly (`asm`), x86 port I/O (`inb`/`outb`), `addrOf`, `fnPtr`, `extern "C"`, and `unsafe function` calls.',
  asm: '`asm(insns: str): void` (`unsafe`) — Emits native hardware instructions directly for x86_64/linux-kernel (`cli`, `hlt`, `mfence`, `.byte 0xNN`), ARM64 (`wfi`, `dsb sy`, `isb`), RISC-V (`fence`, `wfi`, `ebreak`), and ARM Cortex-M (`dsb`, `isb`, `cpsid i`).',
  panic: '`panic(msg: str)` — Prints `error: panic: <msg>` to stderr and exits with code `101` (or `ud2` on `linux-kernel`).',
  assert: '`assert(cond: bool [, msg: str])` — Panics with exit code `101` if `cond` is false. Used inside `@test` functions and runtime invariants.',
  inb: '`inb(port: u16): u8` (`unsafe`, x86/x86_64 only) — Reads 1 byte from an x86 hardware I/O port (`in al, dx`).',
  outb: '`outb(port: u16, val: u8): void` (`unsafe`, x86/x86_64 only) — Writes 1 byte to an x86 hardware I/O port (`out dx, al`).',
  addrOf: '`addrOf(lvalue): ptr` (`unsafe`) — Returns the raw memory address of a local variable, struct, struct field, or array element for C/Rust FFI.',
  fnPtr: '`fnPtr(funcName): ptr` (`unsafe`) — Returns the raw code pointer of a defined Luma function for C/GUI callbacks.',
  toString: '`toString(x): str` — Converts integers, floats, bools, or strings to a `str`. Also available as `x.toString()`.',
  '@target': '`@target("...")` — Selects compilation target: `x86_64`, `linux-arm64`, `linux-arm32`, `linux-x86`, `riscv64`, `riscv32`, `arm-cortex-m`/`pico`, `macos-arm64`, `macos-x86_64`, `windows-x86_64`, `windows-x86`, `windows-arm64`, `windows-arm32`, `uefi`, `uefi-arm64`, `mbr`, `linux-kernel`, `obj`.',
  '@singleCore': '`@singleCore` — Opts out of default multi-core parallelization for this file.',
  '@packed': '`@packed` — Sets 1-byte alignment (zero padding) on the following `struct` for hardware registers and network protocols.',
  '@test': '`@test` — Marks a zero-argument function as a unit test discovered and executed in isolation by `luma test`.',
  '@luma': '`@luma("0.8.0")` — Enforces a minimum Luma compiler version (`E0502` if compiler is older).',
};

const MODULE_COMPLETIONS = {
  fs: [
    ['readFile', 'readFile(path: str): Result<str, i64>', 'Read a UTF-8 file into a string (zero libc).'],
    ['writeFile', 'writeFile(path: str, data: str): Result<i64, i64>', 'Create/truncate and write a UTF-8 file, returning bytes written.'],
    ['readBytes', 'readBytes(path: str, buf: u8[]): i64', 'Read raw binary bytes (NUL-safe) into a mutable u8[] buffer, returning bytes read or -1.'],
    ['writeBytes', 'writeBytes(path: str, buf: readonly u8[], len: i64): i64', 'Write raw binary bytes (0644) to a file, returning bytes written or -1.'],
    ['writeExec', 'writeExec(path: str, buf: readonly u8[], len: i64): i64', 'Write raw binary bytes with executable permissions (0755 on POSIX), returning bytes written or -1.'],
    ['exists', 'exists(path: str): bool', 'Return true if path exists.'],
    ['remove', 'remove(path: str): Result<i64, i64>', 'Delete a file.'],
    ['readLine', 'readLine(): str?', 'Read one line from stdin (stripping CR/LF), or return null on EOF.'],
    ['mkdir', 'mkdir(path: str): Result<i64, i64>', 'Create a directory (0755 on POSIX).'],
    ['rmdir', 'rmdir(path: str): Result<i64, i64>', 'Remove an empty directory.'],
    ['isDir', 'isDir(path: str): bool', 'Return true if path is a directory.'],
    ['isFile', 'isFile(path: str): bool', 'Return true if path is a regular file.'],
    ['fileSize', 'fileSize(path: str): Result<i64, i64>', 'Return file size in bytes.'],
    ['rename', 'rename(oldPath: str, newPath: str): Result<i64, i64>', 'Rename or move a file/directory.'],
    ['listDir', 'listDir(path: str): Result<Vec<str>, i64>', 'List entry names in a directory.'],
  ],
  StringBuilder: [
    ['new', 'new(): StringBuilder', 'Create an empty owned StringBuilder.'],
  ],
  Map: [
    ['new', 'new(): Map<K, V>', 'Create an empty owned Map<K, V> (type inferred from annotation).'],
  ],
  Set: [
    ['new', 'new(): Set<T>', 'Create an empty owned Set<T> (type inferred from annotation).'],
  ],
  os: [
    ['argc', 'argc(): i64', 'Return the command-line argument count.'],
    ['arg', 'arg(index: i64): str?', 'Return argument at index, or null if out of range.'],
    ['argStr', 'argStr(index: i64): str', 'Return argument at index, or "" if out of range.'],
    ['env', 'env(name: str): str?', 'Read an environment variable, or null if unset.'],
    ['nowMs', 'nowMs(): i64', 'Return current timestamp in milliseconds.'],
    ['exit', 'exit(code: i64): void', 'Terminate the process immediately with exit code.'],
    ['pid', 'pid(): i64', 'Return the current process ID.'],
    ['sleepMs', 'sleepMs(ms: i64): void', 'Sleep for the given number of milliseconds.'],
    ['cwd', 'cwd(): Result<str, i64>', 'Return the current working directory path.'],
    ['chdir', 'chdir(path: str): Result<i64, i64>', 'Change the current working directory.'],
    ['exec', 'exec(cmd: str): i64', 'Execute a command synchronously and return its exit code.'],
    ['execOutput', 'execOutput(cmd: str): Result<str, i64>', 'Execute a command and capture its stdout output.'],
  ],
  uefi: [
    ['print', 'print(s: str): void', 'Print UTF-8 text to the UEFI console.'],
    ['clearScreen', 'clearScreen(): void', 'Clear the UEFI text console.'],
    ['readKey', 'readKey(): i64', 'Read a keystroke from UEFI SimpleTextInput.'],
    ['stall', 'stall(us: i64): void', 'Busy-wait via UEFI BootServices Stall(microseconds).'],
    ['gopInit', 'gopInit(): bool', 'Initialize the UEFI Graphics Output Protocol (GOP) framebuffer.'],
    ['gopWidth', 'gopWidth(): i64', 'Return GOP framebuffer horizontal resolution.'],
    ['gopHeight', 'gopHeight(): i64', 'Return GOP framebuffer vertical resolution.'],
    ['gopPutPixel', 'gopPutPixel(x: i64, y: i64, rgb: i64): void', 'Draw a pixel to the UEFI GOP framebuffer.'],
    ['exitBootServices', 'exitBootServices(mapKey: i64): i64', 'Transition from UEFI Boot Services to OS kernel control.'],
    ['shutdown', 'shutdown(): void', 'Power off the machine via UEFI RuntimeServices ResetSystem.'],
    ['reboot', 'reboot(): void', 'Reboot the machine via UEFI RuntimeServices ResetSystem.'],
  ],
  net: [
    ['tcpListen', 'tcpListen(port: i64): i64', 'Bind and listen on a TCP port (or `(ip, port)`).'],
    ['tcpAccept', 'tcpAccept(serverFd: i64): i64', 'Accept an incoming TCP client connection.'],
    ['tcpConnect', 'tcpConnect(ip: str, port: i64): i64', 'Open a TCP connection to `ip:port`.'],
    ['send', 'send(fd: i64, data: str): i64', 'Send bytes on a socket.'],
    ['recv', 'recv(fd: i64, maxBytes: i64): str', 'Receive up to `maxBytes` into a UTF-8 string.'],
    ['close', 'close(fd: i64): i64', 'Close a socket descriptor.'],
    ['udpBind', 'udpBind(port: i64): i64', 'Bind a UDP socket.'],
    ['udpSendTo', 'udpSendTo(fd: i64, ip: str, port: i64, msg: str): i64', 'Send a UDP datagram.'],
    ['udpRecv', 'udpRecv(fd: i64, maxBytes: i64): str', 'Receive a UDP datagram.'],
  ],
};

const INT_TYPES = new Set(['i8', 'i16', 'i32', 'i64', 'u8', 'u16', 'u32', 'u64']);

let terminal = null;

function resolveCompilerPath(docUri) {
  const cfg = vscode.workspace.getConfiguration('luma');
  const configured = (cfg.get('compilerPath') || 'luma').trim();
  if (configured !== 'luma') return configured;

  const folder = docUri
    ? vscode.workspace.getWorkspaceFolder(docUri)
    : (vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders[0]);
  if (folder) {
    const localBin = path.join(folder.uri.fsPath, 'build', 'luma');
    if (fs.existsSync(localBin)) return localBin;
  }
  return 'luma';
}

function getTerminal() {
  if (terminal && terminal.exitStatus === undefined) {
    return terminal;
  }
  terminal = vscode.window.createTerminal('Luma');
  return terminal;
}

function shellQuote(arg) {
  return `'${String(arg).replace(/'/g, "'\\''")}'`;
}

function runCheck(doc, collection) {
  if (!doc || doc.languageId !== 'luma' || doc.uri.scheme !== 'file') return;
  const cfg = vscode.workspace.getConfiguration('luma');
  if (!cfg.get('diagnostics.enable', true)) {
    collection.delete(doc.uri);
    return;
  }

  const compiler = resolveCompilerPath(doc.uri);
  const args = ['check'];
  if (cfg.get('diagnostics.singleCore', false)) {
    args.push('--single-core');
  }
  args.push(doc.uri.fsPath);

  const cwd = path.dirname(doc.uri.fsPath);
  cp.execFile(compiler, args, { cwd, maxBuffer: 2 * 1024 * 1024 }, (err, stdout, stderr) => {
    if (err && err.code === 'ENOENT') {
      return;
    }
    const combined = `${stdout || ''}\n${stderr || ''}`;
    const parsed = parseLumaDiagnostics(combined, doc.uri.fsPath);

    // Group diagnostics by normalized file URI so multi-file import errors map accurately
    const byFile = new Map();
    byFile.set(doc.uri.fsPath, []);

    for (const d of parsed) {
      const targetPath = resolveFilePath(d.file, cwd);
      if (!byFile.has(targetPath)) byFile.set(targetPath, []);
      const range = new vscode.Range(d.line, d.col, d.line, d.col + d.length);
      const diag = new vscode.Diagnostic(range, d.message, vscode.DiagnosticSeverity.Error);
      diag.source = 'luma';
      diag.code = d.code;
      if (d.related) {
        const relPath = resolveFilePath(d.related.file, cwd);
        const relLoc = new vscode.Location(
          vscode.Uri.file(relPath),
          new vscode.Position(d.related.line, d.related.col)
        );
        diag.relatedInformation = [
          new vscode.DiagnosticRelatedInformation(relLoc, d.related.label),
        ];
      }
      byFile.get(targetPath).push(diag);
    }

    for (const [filePath, list] of byFile.entries()) {
      collection.set(vscode.Uri.file(filePath), list);
    }
  });
}

function activate(context) {
  const diagnostics = vscode.languages.createDiagnosticCollection('luma');
  context.subscriptions.push(diagnostics);

  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument((doc) => runCheck(doc, diagnostics)),
    vscode.workspace.onDidSaveTextDocument((doc) => runCheck(doc, diagnostics)),
    vscode.workspace.onDidCloseTextDocument((doc) => diagnostics.delete(doc.uri))
  );

  for (const doc of vscode.workspace.textDocuments) {
    runCheck(doc, diagnostics);
  }

  // Hover provider for Luma primitives, keywords, builtins, and directives
  context.subscriptions.push(
    vscode.languages.registerHoverProvider('luma', {
      provideHover(document, position) {
        const range = document.getWordRangeAtPosition(position, /@?[A-Za-z_][A-Za-z0-9_]*/);
        if (!range) return null;
        const word = document.getText(range);
        const doc = HOVER_DOCS[word];
        if (!doc) return null;
        return new vscode.Hover(new vscode.MarkdownString(doc), range);
      },
    })
  );

  // Dot-completion provider for built-in modules (fs/os/net), integer types (MIN/MAX/parse), and strings
  context.subscriptions.push(
    vscode.languages.registerCompletionItemProvider(
      'luma',
      {
        provideCompletionItems(document, position) {
          const prefix = document.lineAt(position).text.slice(0, position.character);
          const dotMatch = prefix.match(/([A-Za-z_][A-Za-z0-9_]*)\.\s*$/);
          if (!dotMatch) return null;
          const lhs = dotMatch[1];

          if (MODULE_COMPLETIONS[lhs]) {
            return MODULE_COMPLETIONS[lhs].map(([name, detail, doc]) => {
              const item = new vscode.CompletionItem(name, vscode.CompletionItemKind.Function);
              item.detail = detail;
              item.documentation = new vscode.MarkdownString(doc);
              return item;
            });
          }

          if (INT_TYPES.has(lhs)) {
            const minItem = new vscode.CompletionItem('MIN', vscode.CompletionItemKind.Constant);
            minItem.detail = `${lhs}.MIN`;
            const maxItem = new vscode.CompletionItem('MAX', vscode.CompletionItemKind.Constant);
            maxItem.detail = `${lhs}.MAX`;
            const parseItem = new vscode.CompletionItem('parse', vscode.CompletionItemKind.Method);
            parseItem.detail = `${lhs}.parse(s: str): Result<${lhs}, str>`;
            parseItem.insertText = new vscode.SnippetString('parse($1)');
            return [minItem, maxItem, parseItem];
          }

          const methods = [
            ['len', 'len(): i64', 'Byte length (str/StringBuilder) or element count (arrays/slices/Vec/Map/Set).'],
            ['cap', 'cap(): i64', 'Allocated capacity (Vec<T>).'],
            ['isEmpty', 'isEmpty(): bool', 'Return true if length is 0 (Vec/Map/Set/StringBuilder).'],
            ['push', 'push(value: T): void', 'Append an element to a mutable Vec<T>.'],
            ['pop', 'pop(): T?', 'Remove and return the last element of a mutable Vec<T>, or null.'],
            ['set', 'set(key: K, val: V): void', 'Insert or update a key-value pair in a mutable Map<K, V>.'],
            ['get', 'get(key: K): V?', 'Look up a key in Map<K, V>, returning V or null.'],
            ['has', 'has(key: K): bool', 'Return true if key/value exists in Map<K, V> or Set<T>.'],
            ['add', 'add(val: T): bool', 'Insert a value into a mutable Set<T>; returns true if newly added.'],
            ['remove', 'remove(key: K): bool', 'Remove a key from Map<K, V> or Set<T>; returns true if present.'],
            ['clear', 'clear(): void', 'Reset length to 0 without freeing capacity (Vec/Map/Set/StringBuilder).'],
            ['append', 'append(s: str): void', 'Append a UTF-8 string to a mutable StringBuilder.'],
            ['appendByte', 'appendByte(b: u8): void', 'Append a single byte to a mutable StringBuilder.'],
            ['appendInt', 'appendInt(n: i64): void', 'Append a decimal integer to a mutable StringBuilder.'],
            ['slice', 'slice(start: i64, end: i64): str', 'Bounds-checked UTF-8 byte slice.'],
            ['split', 'split(delim: str): Vec<str>', 'Split string on delimiter into an owned Vec<str>.'],
            ['trim', 'trim(): str', 'Return a copy with leading and trailing ASCII whitespace removed.'],
            ['replace', 'replace(from: str, to: str): str', 'Return a copy with all occurrences of `from` replaced by `to`.'],
            ['toUpper', 'toUpper(): str', 'Return a copy with ASCII lowercase letters converted to uppercase.'],
            ['toLower', 'toLower(): str', 'Return a copy with ASCII uppercase letters converted to lowercase.'],
            ['startsWith', 'startsWith(prefix: str): bool', 'Return true if string starts with prefix.'],
            ['endsWith', 'endsWith(suffix: str): bool', 'Return true if string ends with suffix.'],
            ['contains', 'contains(sub: str): bool', 'Return true if string contains substring.'],
            ['indexOf', 'indexOf(sub: str): i64?', 'Return byte index of first match, or null.'],
            ['toString', 'toString(): str', 'Convert value or StringBuilder to a UTF-8 string.'],
          ];
          return methods.map(([name, detail, doc]) => {
            const item = new vscode.CompletionItem(name, vscode.CompletionItemKind.Method);
            item.detail = detail;
            item.documentation = new vscode.MarkdownString(doc);
            return item;
          });
        },
      },
      '.'
    )
  );

  // Document Formatter powered by pure-ASM `luma fmt --stdin`
  context.subscriptions.push(
    vscode.languages.registerDocumentFormattingEditProvider('luma', {
      provideDocumentFormattingEdits(document) {
        const cfg = vscode.workspace.getConfiguration('luma');
        if (!cfg.get('format.enable', true)) return [];

        const compiler = resolveCompilerPath(document.uri);
        const input = document.getText();
        const cwd = document.uri.scheme === 'file' ? path.dirname(document.uri.fsPath) : undefined;
        const res = cp.spawnSync(compiler, ['fmt', '--stdin'], {
          input,
          cwd,
          encoding: 'utf8',
          maxBuffer: 4 * 1024 * 1024,
        });
        if (res.error || res.status !== 0 || typeof res.stdout !== 'string') {
          return [];
        }
        if (res.stdout === input) {
          return [];
        }
        const lastLine = document.lineAt(document.lineCount - 1);
        const fullRange = new vscode.Range(new vscode.Position(0, 0), lastLine.range.end);
        return [vscode.TextEdit.replace(fullRange, res.stdout)];
      },
    })
  );

  // Commands
  const runInTerminal = (buildArgs) => async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.languageId !== 'luma') {
      vscode.window.showWarningMessage('Open a Luma (.lm) file first.');
      return;
    }
    if (editor.document.isDirty) {
      await editor.document.save();
    }
    const compiler = resolveCompilerPath(editor.document.uri);
    const cfg = vscode.workspace.getConfiguration('luma');
    const sc = cfg.get('diagnostics.singleCore', false) ? ['--single-core'] : [];
    const args = buildArgs(editor.document.uri.fsPath, sc);
    const term = getTerminal();
    term.show(true);
    term.sendText([compiler, ...args].map(shellQuote).join(' '));
  };

  context.subscriptions.push(
    vscode.commands.registerCommand('luma.runFile', runInTerminal((f, sc) => [...sc, f])),
    vscode.commands.registerCommand('luma.runTests', runInTerminal((f) => ['test', f])),
    vscode.commands.registerCommand('luma.checkFile', async () => {
      const editor = vscode.window.activeTextEditor;
      if (editor && editor.document.languageId === 'luma') {
        if (editor.document.isDirty) await editor.document.save();
        runCheck(editor.document, diagnostics);
      }
    }),
    vscode.commands.registerCommand('luma.formatFile', async () => {
      await vscode.commands.executeCommand('editor.action.formatDocument');
    }),
    vscode.commands.registerCommand('luma.buildFile', runInTerminal((f, sc) => ['build', ...sc, f])),
    vscode.commands.registerCommand(
      'luma.buildRelease',
      runInTerminal((f, sc) => ['build', '--release', ...sc, f])
    ),
    vscode.commands.registerCommand(
      'luma.buildSharedLib',
      runInTerminal((f, sc) => ['build', '--lib', ...sc, f])
    )
  );
}

function deactivate() {
  if (terminal) {
    terminal.dispose();
    terminal = null;
  }
}

module.exports = {
  activate,
  deactivate,
};
