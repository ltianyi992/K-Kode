export function formatRow(prefix, label, detail) {
    return `  ${prefix} ${label}${detail ? ` ${detail}` : ""}\n`;
}
export function formatParagraphBlock(text, prefix = "      ") {
    return text
        .split(/\r?\n/)
        .map(line => `${prefix}${line}`)
        .join("\n");
}
export function formatPipeBlock(text, prefix = "      | ") {
    return text
        .split(/\r?\n/)
        .map(line => `${prefix}${line}`)
        .join("\n");
}
export function formatSection(label) {
    return `  ${label}\n`;
}
export function formatPrefixedBlock(text, prefix) {
    return text
        .split(/\r?\n/)
        .map(line => `${prefix}${line}`)
        .join("\n");
}
