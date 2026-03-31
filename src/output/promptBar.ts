import { ANSI_BG_INPUT, ANSI_BRIGHT_WHITE, ANSI_RESET } from "./ansi.js";

export function renderPromptBarPrefix(): string {
  return `${ANSI_RESET}${ANSI_BG_INPUT}${ANSI_BRIGHT_WHITE} > ${ANSI_RESET}`;
}

export function renderTranscriptPrompt(text: string): string {
  return `${ANSI_RESET}${ANSI_BG_INPUT}${ANSI_BRIGHT_WHITE} > ${text}${ANSI_RESET}\n\n`;
}
