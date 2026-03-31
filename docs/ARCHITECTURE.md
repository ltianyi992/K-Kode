# K kode Architecture

K kode is a Windows-first terminal coding agent inspired by Claude Code and backed by Moonshot Kimi.

Current implementation goals:

- Windows-first terminal UX
- Moonshot Kimi backend via `/v1`
- project-aware local coding agent behavior
- local sessions and resume
- guarded file edits and shell commands

Current runtime layers:

1. `src/providers`
   Wraps Moonshot and mock model backends.
2. `src/runtime`
   Owns the user turn loop, sessions, and system prompt assembly.
3. `src/tools`
   Provides local workspace tools such as file read, search, edit, replace, and shell.
4. `src/permissions`
   Handles local approval prompts before writes and shell execution.
5. `src/output`
   Renders terminal UI state, tool cards, permission dialogs, and status lines.

Current product status:

- alpha
- Windows-first
- Kimi-first
- local-only sessions
- no MCP / memory / skill ecosystem yet

The current codebase is a clean rewrite that uses the copied Claude Code `src/` tree as a reference for structure and UX direction, not as a directly embedded runtime.
