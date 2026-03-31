function truncateInline(text, maxLength = 80) {
    const singleLine = text.replace(/\s+/g, " ").trim();
    if (singleLine.length <= maxLength) {
        return singleLine;
    }
    return `${singleLine.slice(0, maxLength - 3)}...`;
}
function clipText(text, maxLines = 6) {
    const lines = text.split(/\r?\n/);
    const shown = lines.slice(0, maxLines);
    if (lines.length <= maxLines) {
        return {
            text: shown.join("\n"),
            hiddenLineCount: 0,
        };
    }
    return {
        text: shown.join("\n"),
        hiddenLineCount: lines.length - maxLines,
    };
}
function parseArgs(argsJson) {
    if (!argsJson.trim()) {
        return {};
    }
    try {
        const parsed = JSON.parse(argsJson);
        return typeof parsed === "object" && parsed !== null ? parsed : {};
    }
    catch {
        return {};
    }
}
function readString(record, key) {
    const value = record[key];
    return typeof value === "string" && value.trim() ? value.trim() : undefined;
}
export function presentToolCall(toolName, argsJson) {
    const args = parseArgs(argsJson);
    const path = readString(args, "path");
    const command = readString(args, "command");
    const pattern = readString(args, "pattern");
    const oldText = readString(args, "oldText");
    const newText = readString(args, "newText");
    const content = readString(args, "content");
    switch (toolName) {
        case "list_directory":
            return {
                heading: "List directory",
                detail: path ? `(path: "${path}")` : '(path: ".")',
                description: "Inspect files and folders in the current workspace.",
                activity: !path || path === "." ? "Inspecting workspace..." : `Inspecting ${path}...`,
            };
        case "read_file":
            return {
                heading: "Read file",
                detail: path ? `(path: "${path}")` : undefined,
                description: "Read a UTF-8 text file from the workspace.",
                activity: path ? `Reading ${path}...` : "Reading file...",
            };
        case "search_workspace":
            return {
                heading: "Search workspace",
                detail: pattern ? `(pattern: "${truncateInline(pattern, 60)}")` : undefined,
                description: "Search text files for matching content before reading or editing.",
                activity: pattern ? `Searching for "${truncateInline(pattern, 40)}"...` : "Searching workspace...",
            };
        case "edit_file":
            return {
                heading: "Write file",
                detail: path ? `(path: "${path}")` : undefined,
                description: "Create a file or replace the full contents of an existing file.",
                preview: content ? clipText(content, 8).text : undefined,
                activity: path ? `Writing ${path}...` : "Writing file...",
            };
        case "replace_in_file":
            return {
                heading: "Replace in file",
                detail: path ? `(path: "${path}")` : undefined,
                description: "Apply a targeted text replacement inside an existing file.",
                preview: oldText || newText
                    ? `old: ${truncateInline(oldText ?? "", 60)}\nnew: ${truncateInline(newText ?? "", 60)}`
                    : undefined,
                activity: path ? `Editing ${path}...` : "Applying file edit...",
            };
        case "run_shell":
            return {
                heading: "Run PowerShell command",
                detail: command ? `(command: "${truncateInline(command, 70)}")` : undefined,
                description: "Execute a PowerShell command in the workspace.",
                preview: command ? clipText(command, 6).text : undefined,
                activity: command ? `Running ${truncateInline(command, 42)}...` : "Running shell command...",
            };
        default:
            return {
                heading: toolName.replace(/_/g, " "),
                description: "Run a local tool in the workspace.",
                activity: `Running ${toolName}...`,
            };
    }
}
export function presentToolResult(toolName, output, ok) {
    const lines = output.split(/\r?\n/).filter(Boolean);
    switch (toolName) {
        case "list_directory": {
            const fileCount = lines.filter(line => line.startsWith("[file]")).length;
            const dirCount = lines.filter(line => line.startsWith("[dir]")).length;
            const clipped = clipText(output || "(empty directory)", 10);
            return {
                heading: "Directory listing",
                detail: ok ? "completed" : "failed",
                summary: `Found ${fileCount} file(s) and ${dirCount} director${dirCount === 1 ? "y" : "ies"}.`,
                preview: clipped.text,
                hiddenLineCount: clipped.hiddenLineCount,
            };
        }
        case "search_workspace": {
            const clipped = clipText(output || "(no output)", 10);
            return {
                heading: "Workspace search",
                detail: ok ? "completed" : "failed",
                summary: output.trim() === "No matches found." ? "No matches found." : `Found ${lines.length} matching line(s).`,
                preview: clipped.text,
                hiddenLineCount: clipped.hiddenLineCount,
            };
        }
        case "read_file": {
            const clipped = clipText(output || "(empty file)", 12);
            return {
                heading: "File read",
                detail: ok ? "completed" : "failed",
                summary: `Read ${lines.length} line(s).`,
                preview: clipped.text,
                hiddenLineCount: clipped.hiddenLineCount,
            };
        }
        case "edit_file":
        case "replace_in_file": {
            const clipped = clipText(output || "(no output)", 8);
            return {
                heading: toolName === "edit_file" ? "File write" : "File replacement",
                detail: ok ? "completed" : "failed",
                summary: toolName === "edit_file"
                    ? ok
                        ? "Workspace file updated."
                        : "Workspace file write failed."
                    : ok
                        ? "Targeted workspace edit applied."
                        : "Targeted workspace edit failed.",
                preview: clipped.text,
                hiddenLineCount: clipped.hiddenLineCount,
            };
        }
        case "run_shell": {
            const clipped = clipText(output || "(no output)", 12);
            return {
                heading: "Shell command",
                detail: ok ? "completed" : "failed",
                summary: ok ? "Shell command completed." : "Shell command failed.",
                preview: clipped.text,
                hiddenLineCount: clipped.hiddenLineCount,
            };
        }
        default: {
            const clipped = clipText(output || "(no output)", 10);
            return {
                heading: toolName.replace(/_/g, " "),
                detail: ok ? "completed" : "failed",
                preview: clipped.text,
                hiddenLineCount: clipped.hiddenLineCount,
            };
        }
    }
}
