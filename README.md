# Luma for Visual Studio Code

Official VS Code extension for the [Luma programming language](https://luma.mindhas403.dev) (`.lm` files).

## Features

- **Syntax Highlighting**: Full TextMate grammar for Luma v0.4 (`const`/`let`, `function`/`fn`, `struct`, `enum`, `switch`, `try`/`catch`, `T?`, `??`, `Result<T, E>`, `?`, `mut` struct params, `unsafe`, `@target`/`@singleCore`/`@packed`/`@luma`, wrapping/saturating operators `+%`/`+|`, range `..`/`..=`, and built-in `fs`/`os`/`net` modules).
- **Live Inline Diagnostics**: Runs `luma check` on open and save (sub-millisecond pure-ASM compiler) and maps `error[E0xxx]`, exact caret spans, `caused by:`, `help:`, and clickable `defined at:` links directly into VS Code's Problems panel.
- **Hover Documentation & Dot Completions**: Built-in hover info for types, keywords, directives, and `unsafe` primitives (`addrOf`, `fnPtr`), plus dot-completions for `fs.*`, `os.*`, `net.*`, string methods, and integer `MIN`/`MAX`/`parse()`.
- **Snippets**: Quick prefixes (`main`, `fn`, `efn`, `extern`, `struct`, `pstruct`, `enum`, `for`, `fori`, `switch`, `try`, `unsafe`, `impfs`, `impos`, `impnet`).
- **One-Click Commands**:
  - `Luma: Run Current File` (editor title play button)
  - `Luma: Check Current File`
  - `Luma: Build Current File`
  - `Luma: Build Release Binary`

## Settings

| Setting | Default | Description |
| :--- | :--- | :--- |
| `luma.compilerPath` | `"luma"` | Path to the `luma` binary (auto-detects `./build/luma` inside the Luma repo). |
| `luma.diagnostics.enable` | `true` | Enable live `luma check` diagnostics on open and save. |
| `luma.diagnostics.singleCore` | `false` | Pass `--single-core` when running or checking files. |

## Development & Installation

```bash
# Run grammar & live compiler diagnostic tests
npm test

# Install locally in VS Code (symlink or copy into ~/.vscode/extensions)
ln -s "$PWD" ~/.vscode/extensions/blueskychan-dev.luma-lang-0.4.0

# Package a .vsix for Marketplace / Open VSX
npx @vscode/vsce package
```

## License

MIT — see [LICENSE](LICENSE).
