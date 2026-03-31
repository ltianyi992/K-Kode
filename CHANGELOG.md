# Changelog

All notable changes to this project will be documented in this file.

The format is based on Keep a Changelog.

## [0.1.0-alpha.1] - 2026-03-31

Initial public alpha release.

### Added

- global `kkode` command with `kk` compatibility alias
- Windows-friendly local installer that rewrites global launchers for PowerShell
- Windows-first terminal coding agent powered by Moonshot Kimi.
- Local REPL flow with session persistence and resume support.
- One-shot prompt mode with `--prompt` and `--plain-output`.
- Built-in tools for directory listing, file reading, workspace search, file editing, targeted replace, and PowerShell execution.
- Permission prompts for file writes and shell execution.
- Claude Code-inspired terminal UI elements:
  - startup header
  - status line
  - message blocks
  - tool activity cards
  - thinking indicator with elapsed time
- Local install script for exposing the CLI as `kk`.
- Windows CI workflow.

### Notes

- Current scope is Windows-first and PowerShell-first.
- The default provider path uses Moonshot's OpenAI-compatible `/v1` API.
- MCP, memory, long-session compaction, and plugin ecosystems are not included yet.
