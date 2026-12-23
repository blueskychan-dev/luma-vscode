# Luma for Visual Studio Code

Official VS Code extension for the [Luma programming language](https://luma.mindhas403.dev) (`.lm` files).

## Features

- **Syntax Highlighting**: Full TextMate grammar for Luma v0.7 (`const`/`let`, `function`/`fn`, `struct`, `enum`, `switch`, `try`/`catch`, `T?`, `??`, `Result<T, E>`, `?`, `Vec<T>`, `Map<K, V>`, `Set<T>`, `StringBuilder`, `mut` params, `unsafe`, `asm`, `@target`/`@singleCore`/`@packed`/`@test`/`@luma`, wrapping/saturating operators `+%`/`+|`, range `..`/`..=`, x86 `inb`/`outb`, and built-in `fs`/`os`/`net` modules incl. `readBytes`/`writeBytes`/`writeExec`/`argStr`).
- **Live Inline Diagnostics**: Runs `luma check` on open and save (sub-millisecond pure-ASM compiler) and maps `error[E0xxx]`, exact caret spans, `caused by:`, `help:`, and clickable `defined at:` links directly into VS Code's Problems panel.
- **Format Document & Format on Save**: Built-in `DocumentFormattingEditProvider` backed by the pure-ASM `luma fmt --stdin` formatter (4-space indentation, comment-preserving, idempotent).
- **Hover Documentation & Dot Completions**: Built-in hover info for primitives, `Vec<T>`, `Map<K, V>`, `Set<T>`, `StringBuilder`, `assert`, `asm`, `inb`/`outb`, `addrOf`/`fnPtr`, and directives (`@test`, `@target` incl. `linux-arm32`, `linux-x86`, `windows-x86`, `riscv64`, `riscv32`, `arm-cortex-m`/`pico`), plus dot-completions for `fs.*`, `os.*`, `net.*`, `Vec`/`Map`/`Set`/`StringBuilder`/`str` methods (`.set()`, `.get()`, `.has()`, `.add()`, `.trim()`, `.replace()`, `.toUpper()`, `.toLower()`, `.split()`, `.readBytes()`, `.writeBytes()`, `.writeExec()`, `.argStr()`, etc.), and integer `MIN`/`MAX`/`parse()`.
- **Snippets**: Quick prefixes (`main`, `fn`, `efn`, `exportc`, `extern`, `struct`, `pstruct`, `enum`, `for`, `fori`, `switch`, `try`, `unsafe`, `asm`, `test`, `vec`, `map`, `set`, `sb`, `impfs`, `impos`, `impnet`).
- **One-Click Commands**:
  - `Luma: Run Current File` (editor title play button)
  - `Luma: Run Tests` (editor title beaker button — runs `luma test` on `@test` / `test_*` functions)
  - `Luma: Check Current File`
  - `Luma: Format Current File`
  - `Luma: Build Current File`
  - `Luma: Build Release Binary`
  - `Luma: Build Shared Library (.so)` (`luma build --lib`)

## Settings

| Setting | Default | Description |
| :--- | :--- | :--- |
| `luma.compilerPath` | `"luma"` | Path to the `luma` binary (auto-detects `./build/luma` inside the Luma repo). |
| `luma.diagnostics.enable` | `true` | Enable live `luma check` diagnostics on open and save. |
| `luma.diagnostics.singleCore` | `false` | Pass `--single-core` when running or checking files. |
| `luma.format.enable` | `true` | Enable Format Document and Format on Save using `luma fmt --stdin`. |

## Development & Installation

```bash
# Run grammar, diagnostics, formatter, and test-runner integration tests
npm test

# Install locally in VS Code (symlink or copy into ~/.vscode/extensions)
ln -s "$PWD" ~/.vscode/extensions/blueskychan-dev.luma-lang-0.7.0

# Package a .vsix for Marketplace / Open VSX
npx @vscode/vsce package
```

## License

MIT — see [LICENSE](LICENSE).
