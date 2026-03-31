export const ANSI_RESET = "\u001b[0m";
export const ANSI_DIM = "\u001b[2m";
export const ANSI_BOLD = "\u001b[1m";
export const ANSI_WHITE = "\u001b[37m";
export const ANSI_BRIGHT_WHITE = "\u001b[97m";
export const ANSI_ORANGE = "\u001b[38;5;209m";
export const ANSI_GRAY = "\u001b[38;5;245m";
export const ANSI_GREEN = "\u001b[38;5;114m";
export const ANSI_RED = "\u001b[38;5;203m";
export const ANSI_PINK = "\u001b[38;5;204m";
export const ANSI_LAVENDER = "\u001b[38;5;147m";
export const ANSI_BG_INPUT = "\u001b[48;5;238m";
export const ANSI_CLEAR_LINE = "\u001b[2K";

export function colorize(text: string, ...codes: string[]): string {
  return `${codes.join("")}${text}${ANSI_RESET}`;
}
