# Luma for Visual Studio Code

Official VS Code extension for the [Luma programming language](https://luma.mindhas403.dev) (`.lm` files).

## Features

- **Syntax Highlighting**: Full TextMate grammar for Luma v0.5 (`const`/`let`, `function`/`fn`, `struct`, `enum`, `switch`, `try`/`catch`, `T?`, `??`, `Result<T, E>`, `?`, `Vec<T>`, `StringBuilder`, `mut` params, `unsafe`, `@target`/`@singleCore`/`@packed`/`@test`/`@luma`, wrapping/saturating operators `+%`/`+|`, range `..`/`..=`, x86 `inb`/`outb`, and built-in `fs`/`os`/`net` modules).
- **Live Inline Diagnostics**: Runs `luma check` on open and save (sub-millisecond pure-ASM compiler) and maps `error[E0xxx]`, exact caret spans, `caused by:`, `help:`, and clickable `defined at:` links directly into VS Code's Problems panel.
- **Format Document & Format on Save**: Built-in `DocumentFormattingEditProvider` backed by the pure-ASM `luma fmt --stdin` formatter (4-space indentation, comment-preserving, idempotent).
- **Hover Documentation & Dot Completions**: Built-in hover info for primitives, `Vec<T>`, `StringBuilder`, `assert`, `inb`/`outb`, `addrOf`/`fnPtr`, and directives (`@test`, `@target` incl. `riscv64`), plus dot-completions for `fs.*` (incl. `readLine`), `os.*`, `net.*`, `Vec<T>` / `StringBuilder` / `str` methods (`.push()`, `.pop()`, `.split()`, etc.), and integer `MIN`/`MAX`/`parse()`.
- **Snippets**: Quick prefixes (`main`, `fn`, `efn`, `extern`, `struct`, `pstruct`, `enum`, `for`, `fori`, `switch`, `try`, `unsafe`, `test`, `vec`, `sb`, `impfs`, `impos`, `impnet`).
- **One-Click Commands**:
  - `Luma: Run Current File` (editor title play button)
  - `Luma: Run Tests` (editor title beaker button — runs `luma test` on `@test` / `test_*` functions)
  - `Luma: Check Current File`
  - `Luma: Format Current File`
  - `Luma: Build Current File`
  - `Luma: Build Release Binary`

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
ln -s "$PWD" ~/.vscode/extensions/blueskychan-dev.luma-lang-0.5.0

# Package a .vsix for Marketplace / Open VSX
npx @vscode/vsce package
```

## License

MIT — see [LICENSE](LICENSE).
