import { ANSI_DIM, ANSI_GRAY, ANSI_RESET, colorize } from "./ansi.js";

export interface PromptFooterState {
  model: string;
  projectName: string;
}

export function renderPromptFooter(state: PromptFooterState): string {
  const identity = colorize(`${state.projectName} | ${state.model}`, ANSI_DIM, ANSI_GRAY);
  const shortcuts = colorize("/help  /session  /sessions  /exit  Ctrl+C exit", ANSI_DIM, ANSI_GRAY);
  return `${ANSI_RESET}${identity}\n${ANSI_RESET}${shortcuts}\n`;
}
