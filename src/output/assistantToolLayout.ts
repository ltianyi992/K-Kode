import {
  ANSI_BRIGHT_WHITE,
  ANSI_DIM,
  ANSI_GRAY,
  ANSI_GREEN,
  ANSI_RED,
  ANSI_RESET,
  colorize,
} from "./ansi.js";
import { formatParagraphBlock } from "./messageRow.js";
import { renderTranscriptPrompt } from "./promptBar.js";
import { ToolActivitySummary } from "./toolGroupSummary.js";
import { presentToolCall, presentToolResult } from "./toolPresentation.js";
import { renderToolUseLoader } from "./toolUseLoader.js";

function renderIndentedBlock(text: string): string {
  return text
    .split(/\r?\n/)
    .map(line => `      ${line}`)
    .join("\n");
}

function renderCollapsedSuffix(hiddenLineCount?: number): string {
  if (!hiddenLineCount || hiddenLineCount <= 0) {
    return "";
  }
  return `${colorize(`... +${hiddenLineCount} more line${hiddenLineCount === 1 ? "" : "s"} (collapsed)`, ANSI_DIM, ANSI_GRAY)}`;
}

export function renderAssistantHeader(): string {
  return "";
}

export function renderUserMessage(text: string): string {
  const compact = text.trim();
  return renderTranscriptPrompt(compact || "(empty)");
}

export function renderAssistantStatus(status: string): string {
  return `${ANSI_RESET}  ${renderToolUseLoader("pending")} ${colorize(status, ANSI_DIM, ANSI_GRAY)}\n`;
}

export function renderThinkingStatus(verb: string, elapsedSeconds?: number): string {
  const suffix =
    elapsedSeconds === undefined
      ? "(thinking)"
      : `(thinking for ${Math.max(1, elapsedSeconds)}s)`;
  return `${ANSI_RESET}  ${colorize("*", ANSI_RED)} ${colorize(`${verb}...`, ANSI_RED)} ${colorize(suffix, ANSI_DIM, ANSI_GRAY)}`;
}

export function renderActiveToolStatus(toolName: string, argsJson: string, elapsedSeconds?: number): string {
  const view = presentToolCall(toolName, argsJson);
  const activity = view.activity ?? `Running ${toolName}...`;
  const suffix =
    elapsedSeconds === undefined
      ? colorize("(working)", ANSI_DIM, ANSI_GRAY)
      : colorize(`(${Math.max(1, elapsedSeconds)}s)`, ANSI_DIM, ANSI_GRAY);
  return `${ANSI_RESET}  ${colorize("+", ANSI_DIM, ANSI_GRAY)} ${colorize(activity, ANSI_DIM, ANSI_GRAY)} ${suffix}`;
}

export function renderToolCall(toolName: string, argsJson: string): string {
  const view = presentToolCall(toolName, argsJson);
  let text = `${ANSI_RESET}  ${renderToolUseLoader("pending")} ${colorize(`${toolName} - ${view.heading}`, ANSI_BRIGHT_WHITE)}`;

  if (view.detail) {
    text += ` ${colorize(view.detail, ANSI_DIM, ANSI_GRAY)}`;
  }
  text += "\n";

  if (view.description) {
    text += `${renderIndentedBlock(colorize(view.description, ANSI_DIM, ANSI_GRAY))}\n`;
  }
  if (view.preview) {
    text += `${renderIndentedBlock(view.preview)}\n`;
  }

  return text;
}

export function renderToolResult(toolName: string, output: string, ok: boolean): string {
  const view = presentToolResult(toolName, output || "(no output)", ok);
  const accent = ok ? ANSI_GREEN : ANSI_RED;
  let text = `${ANSI_RESET}  ${renderToolUseLoader(ok ? "success" : "error")} ${colorize(`${toolName} - ${view.heading}`, accent)}`;

  if (view.detail) {
    text += ` ${colorize(`(${view.detail})`, ANSI_DIM, ANSI_GRAY)}`;
  }
  text += "\n";

  if (view.summary) {
    text += `${renderIndentedBlock(`${colorize("Summary:", ANSI_DIM, ANSI_GRAY)} ${view.summary}`)}\n`;
  }

  text += `${renderIndentedBlock(view.preview || output || "(no output)")}\n`;
  const collapsed = renderCollapsedSuffix(view.hiddenLineCount);
  if (collapsed) {
    text += `${renderIndentedBlock(collapsed)}\n`;
  }
  return text;
}

export function renderAssistantAnswer(text: string, hadToolActivity: boolean): string {
  if (!text.trim()) {
    return `${ANSI_RESET}${colorize("o", ANSI_BRIGHT_WHITE)} ${colorize("(empty)", ANSI_GRAY)}\n`;
  }

  const lines = text.trim().split(/\r?\n/);
  const firstLine = lines.shift() ?? "";
  const rest = lines.join("\n");
  let block = `${ANSI_RESET}${colorize("o", hadToolActivity ? ANSI_BRIGHT_WHITE : ANSI_DIM)} ${firstLine}\n`;
  if (rest) {
    block += `${formatParagraphBlock(rest, "  ")}\n`;
  }
  return block;
}

export function renderToolActivitySummary(summary: ToolActivitySummary): string {
  if (summary.parts.length === 0) {
    return "";
  }

  const sentence = `${summary.parts[0]!.charAt(0).toUpperCase()}${summary.parts[0]!.slice(1)}${
    summary.parts.length > 1 ? `, ${summary.parts.slice(1).join(", ")}` : ""
  }.`;
  return `${ANSI_RESET}  ${colorize("-", ANSI_DIM, ANSI_GRAY)} ${colorize(sentence, ANSI_DIM, ANSI_GRAY)}\n`;
}
