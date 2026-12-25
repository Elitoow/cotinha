# cotinha 🐣

Tiny quota bars above the Claude Code prompt, so you know how much is left before you run out.

![Illustration of the cotinha bars above the prompt](docs/preview.svg)

*Illustration with made-up numbers, not a screenshot.*

| Group | Color | Source |
|---|---|---|
| **Claude** | orange | the windows Claude Code itself reports (5h, week, gateway spend) |
| **Gemini** | blue | `agy usage` from [Antigravity CLI](https://antigravity.google/product/antigravity-cli), if installed |
| **Claude/GPT (agy)** | green | same |
| anything else | your pick | your own command (see below) |

Bars show what is **left**. A percentage turns red at 20% or less. It refreshes every 5 minutes.

## Install

Terminal:

```
/plugin install cotinha --marketplace Elitoow/cotinha
```

Desktop app: **+** next to the prompt box → **Plugins** → **Add marketplace** → `Elitoow/cotinha` → **Add plugin**.

This is a Claude Code mod (a plugin with a hooks module): it runs code on your machine.

## What it runs, reads and sends

**Programs it starts**, on session start and every 5 minutes:

- `agy usage`, to read your Antigravity quota. It tries `agy` on PATH, then `%LOCALAPPDATA%\agy\bin\agy.exe`, then `~/.local/bin/agy`. If none exists, nothing else happens.
- The command in the `extra` setting, only if you set one. It is empty by default.

**Local data it reads:** the environment variables `LOCALAPPDATA`, `HOME` (to find `agy`) and `LANG` (language); Claude Code's `language` setting; the rate-limit figures Claude Code reports for your session.

**What it sends out:** the mod itself makes no network requests and sends nothing anywhere. `agy usage` is Google's program and contacts Google with your own `agy` login to fetch your quota. Your `extra` command does whatever that command does.

## Settings

- **Language** (`idioma`): `auto`, `en`, `pt`, `es`. `auto` follows Claude Code's `language` setting, then the system locale.
- **Extra quota command** (`extra`): any command that prints one tab-separated line per bar:

```
name<TAB>window<TAB>remaining%<TAB>#color
```

Color is optional. The command is split on spaces (no quoting).

## Notes

- The Claude group may only appear after the first reply of a session.
- Tested on Windows with the desktop app. macOS and Linux are untested.

## Português

Barrinhas de cota acima da caixa de mensagem: Claude, Gemini e Claude/GPT (via `agy`) e qualquer outra fonte que você ligar. Mostram o que **resta**. O idioma segue o app (ou escolha em `idioma`). Instalação igual à de cima.

## License

MIT
