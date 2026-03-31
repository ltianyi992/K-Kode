import {
  ANSI_BOLD,
  ANSI_BRIGHT_WHITE,
  ANSI_DIM,
  ANSI_GRAY,
  ANSI_ORANGE,
  ANSI_RESET,
  colorize,
} from "./ansi.js";

export interface LogoHeaderState {
  cwd: string;
  model: string;
  productVersion: string;
  projectName: string;
}

const ICON_LINES = [
  "▄▄▄▄▄▄  ",
  "█ ██ █  ",
  "██████  ",
  "█ ██ █  ",
  "█ ██ █  ",
];

function padRight(text: string, width: number): string {
  if (text.length >= width) {
    return text;
  }

  return `${text}${" ".repeat(width - text.length)}`;
}

export function renderLogoHeader(state: LogoHeaderState): string {
  const title = colorize(`K kode v${state.productVersion}`, ANSI_BOLD, ANSI_BRIGHT_WHITE);
  const model = colorize(`${state.model} · Moonshot Kimi`, ANSI_GRAY);
  const project = colorize(state.cwd, ANSI_DIM, ANSI_GRAY);
  const subtitle = colorize(`Project ${state.projectName}`, ANSI_GRAY);
  const detailLines = [title, model, project, subtitle];
  const iconWidth = ICON_LINES[0]?.length ?? 0;
  const totalLines = Math.max(ICON_LINES.length, detailLines.length);

  const rows: string[] = [];
  for (let index = 0; index < totalLines; index += 1) {
    const icon = ICON_LINES[index] ? colorize(ICON_LINES[index], ANSI_ORANGE) : " ".repeat(iconWidth);
    const detail = detailLines[index] ?? "";
    rows.push(`${padRight(icon, iconWidth + 2)}${detail}`);
  }

  rows.push("");
  return `${ANSI_RESET}${rows.join("\n")}\n`;
}
