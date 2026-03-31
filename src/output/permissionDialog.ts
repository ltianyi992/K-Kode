import {
  ANSI_BOLD,
  ANSI_BRIGHT_WHITE,
  ANSI_DIM,
  ANSI_GRAY,
  ANSI_LAVENDER,
  ANSI_RESET,
  colorize,
} from "./ansi.js";

export interface PermissionOption {
  label: string;
}

export interface PermissionDialogContent {
  sectionTitle: string;
  title: string;
  description?: string;
  bodyLines?: string[];
  preview?: string;
  question: string;
  options: PermissionOption[];
  footer?: string;
  selectedIndex?: number;
}

function renderPreview(preview: string): string {
  return preview
    .split(/\r?\n/)
    .map(line => `    ${line}`)
    .join("\n");
}

export function renderPermissionDialog(content: PermissionDialogContent): string {
  const lines: string[] = [];
  const selectedIndex = content.selectedIndex ?? 0;

  lines.push("");
  lines.push(colorize("-".repeat(72), ANSI_DIM, ANSI_LAVENDER));
  lines.push(colorize(content.sectionTitle, ANSI_BOLD, ANSI_LAVENDER));
  lines.push("");
  lines.push(`  ${colorize(content.title, ANSI_BRIGHT_WHITE)}`);

  if (content.description) {
    lines.push(`  ${colorize(content.description, ANSI_DIM, ANSI_GRAY)}`);
  }

  for (const line of content.bodyLines ?? []) {
    lines.push(`  ${line}`);
  }

  if (content.preview) {
    lines.push("");
    lines.push(renderPreview(content.preview));
  }

  lines.push("");
  lines.push(content.question);

  content.options.forEach((option, index) => {
    const selected = index === selectedIndex;
    const prefix = selected ? colorize(">", ANSI_LAVENDER, ANSI_BOLD) : " ";
    const label = selected
      ? colorize(`${index + 1}. ${option.label}`, ANSI_BRIGHT_WHITE)
      : `${index + 1}. ${option.label}`;
    lines.push(`${prefix} ${label}`);
  });

  if (content.footer) {
    lines.push("");
    lines.push(colorize(content.footer, ANSI_DIM, ANSI_GRAY));
  }

  return `${ANSI_RESET}${lines.join("\n")}\n`;
}

export function countRenderedLines(text: string): number {
  return text.split(/\r?\n/).length - 1;
}
