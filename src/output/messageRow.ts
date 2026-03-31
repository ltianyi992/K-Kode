export function formatRow(prefix: string, label: string, detail?: string): string {
  return `  ${prefix} ${label}${detail ? ` ${detail}` : ""}\n`;
}

export function formatParagraphBlock(text: string, prefix = "      "): string {
  return text
    .split(/\r?\n/)
    .map(line => `${prefix}${line}`)
    .join("\n");
}

export function formatPipeBlock(text: string, prefix = "      | "): string {
  return text
    .split(/\r?\n/)
    .map(line => `${prefix}${line}`)
    .join("\n");
}

export function formatSection(label: string): string {
  return `  ${label}\n`;
}

export function formatPrefixedBlock(text: string, prefix: string): string {
  return text
    .split(/\r?\n/)
    .map(line => `${prefix}${line}`)
    .join("\n");
}
