import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { dirname, extname, relative, resolve } from "node:path";
import { spawn } from "node:child_process";
function resolveInsideWorkspace(workspaceRoot, target) {
    const resolvedWorkspace = resolve(workspaceRoot);
    const resolvedTarget = resolve(workspaceRoot, target);
    const normalizedWorkspace = `${resolvedWorkspace.toLowerCase()}\\`;
    const normalizedTarget = resolvedTarget.toLowerCase();
    if (normalizedTarget !== resolvedWorkspace.toLowerCase() && !normalizedTarget.startsWith(normalizedWorkspace)) {
        throw new Error(`Path escapes workspace: ${target}`);
    }
    return resolvedTarget;
}
async function runProcess(command, shell, cwd) {
    return new Promise((resolvePromise) => {
        let child;
        try {
            child = spawn(shell, ["-NoProfile", "-Command", command], {
                cwd,
                windowsHide: true,
            });
        }
        catch (error) {
            resolvePromise({
                ok: false,
                output: error instanceof Error ? error.message : String(error),
            });
            return;
        }
        let stdout = "";
        let stderr = "";
        child.stdout.on("data", chunk => {
            stdout += String(chunk);
        });
        child.stderr.on("data", chunk => {
            stderr += String(chunk);
        });
        child.on("error", error => {
            resolvePromise({
                ok: false,
                output: error instanceof Error ? error.message : String(error),
            });
        });
        child.on("close", code => {
            resolvePromise({
                ok: code === 0,
                output: [stdout.trim(), stderr.trim()].filter(Boolean).join("\n"),
            });
        });
    });
}
async function collectFiles(root, currentDir, results) {
    const entries = await readdir(currentDir, { withFileTypes: true });
    for (const entry of entries) {
        const absolutePath = resolve(currentDir, entry.name);
        if (entry.isDirectory()) {
            if (entry.name === ".git" || entry.name === "node_modules" || entry.name === ".kk" || entry.name === "dist") {
                continue;
            }
            await collectFiles(root, absolutePath, results);
            continue;
        }
        const extension = extname(entry.name).toLowerCase();
        if (extension === ".png" || extension === ".jpg" || extension === ".jpeg" || extension === ".gif" || extension === ".pdf" || extension === ".exe") {
            continue;
        }
        const info = await stat(absolutePath);
        if (info.size > 256 * 1024) {
            continue;
        }
        results.push(absolutePath);
    }
}
async function searchWorkspace(workspaceRoot, pattern) {
    const files = [];
    await collectFiles(workspaceRoot, resolve(workspaceRoot), files);
    const loweredPattern = pattern.toLowerCase();
    const matches = [];
    for (const file of files) {
        const content = await readFile(file, "utf8").catch(() => null);
        if (!content) {
            continue;
        }
        const lines = content.split(/\r?\n/);
        for (let index = 0; index < lines.length; index += 1) {
            if (!lines[index].toLowerCase().includes(loweredPattern)) {
                continue;
            }
            matches.push(`${relative(workspaceRoot, file)}:${index + 1}: ${lines[index].trim()}`);
            if (matches.length >= 50) {
                return {
                    ok: true,
                    output: matches.join("\n"),
                };
            }
        }
    }
    return {
        ok: true,
        output: matches.length > 0 ? matches.join("\n") : "No matches found.",
    };
}
function countOccurrences(content, needle) {
    if (!needle) {
        return 0;
    }
    let count = 0;
    let start = 0;
    while (true) {
        const index = content.indexOf(needle, start);
        if (index === -1) {
            return count;
        }
        count += 1;
        start = index + needle.length;
    }
}
function clipLines(content, maxLines = 12) {
    const lines = content.split(/\r?\n/);
    const shown = lines.slice(0, maxLines);
    const suffix = lines.length > maxLines ? `\n... (${lines.length - maxLines} more lines)` : "";
    return shown.join("\n") + suffix;
}
function buildWritePreview(newContent) {
    return clipLines(newContent)
        .split(/\r?\n/)
        .map(line => `+ ${line}`)
        .join("\n");
}
function buildReplacePreview(oldText, newText) {
    const before = clipLines(oldText, 6)
        .split(/\r?\n/)
        .map(line => `- ${line}`)
        .join("\n");
    const after = clipLines(newText, 6)
        .split(/\r?\n/)
        .map(line => `+ ${line}`)
        .join("\n");
    return `${before}\n${after}`;
}
function summarizeShellCommand(command) {
    const trimmed = command.trim();
    if (!trimmed) {
        return "Empty command";
    }
    const firstWord = trimmed.split(/\s+/)[0].toLowerCase();
    if (firstWord === "git") {
        return "Run git command";
    }
    if (firstWord === "npm" || firstWord === "pnpm" || firstWord === "yarn") {
        return "Run package-manager command";
    }
    if (firstWord === "Get-ChildItem".toLowerCase() || firstWord === "dir" || firstWord === "ls") {
        return "List files or directories";
    }
    if (firstWord === "Select-String".toLowerCase() || firstWord === "rg") {
        return "Search files for text";
    }
    return `Run shell command starting with "${firstWord}"`;
}
function assessShellRisk(command) {
    const normalized = command.toLowerCase();
    const reasons = [];
    let riskLevel = "low";
    const highRiskPatterns = [
        "remove-item",
        "del ",
        "erase ",
        "rd ",
        "rmdir ",
        "format-",
        "reg delete",
        "taskkill",
        "stop-process",
        "git reset --hard",
        "git clean -",
    ];
    const mediumRiskPatterns = [
        "move-item",
        "copy-item",
        "rename-item",
        "set-content",
        "add-content",
        "out-file",
        "npm install",
        "pnpm install",
        "yarn install",
    ];
    if (highRiskPatterns.some(pattern => normalized.includes(pattern))) {
        riskLevel = "high";
        reasons.push("contains a potentially destructive or state-resetting operation");
    }
    if (mediumRiskPatterns.some(pattern => normalized.includes(pattern))) {
        if (riskLevel !== "high") {
            riskLevel = "medium";
        }
        reasons.push("changes files, dependencies, or command output state");
    }
    if (normalized.includes("|") || normalized.includes(";") || normalized.includes("&&")) {
        if (riskLevel === "low") {
            riskLevel = "medium";
        }
        reasons.push("contains multiple chained shell operations");
    }
    if (normalized.length > 180) {
        if (riskLevel === "low") {
            riskLevel = "medium";
        }
        reasons.push("command is long and harder to audit quickly");
    }
    return {
        riskLevel,
        reasons,
    };
}
export function createBuiltinTools(permissionGate) {
    return {
        listDirectory: {
            name: "list_directory",
            description: "List files and directories inside the workspace.",
            inputSchema: {
                type: "object",
                properties: {
                    path: {
                        type: "string",
                        description: "Optional relative path inside the workspace. Defaults to the workspace root.",
                    },
                },
                additionalProperties: false,
            },
            async execute(args) {
                const path = resolveInsideWorkspace(args.workspaceRoot, args.path || ".");
                const entries = await readdir(path, { withFileTypes: true });
                const lines = entries
                    .slice(0, 200)
                    .map(entry => `${entry.isDirectory() ? "[dir]" : "[file]"} ${entry.name}`);
                return {
                    ok: true,
                    output: lines.length > 0 ? lines.join("\n") : "(empty directory)",
                };
            },
        },
        readFile: {
            name: "read_file",
            description: "Read a UTF-8 text file inside the workspace. Use this before editing an existing file when you need exact surrounding content.",
            inputSchema: {
                type: "object",
                properties: {
                    path: {
                        type: "string",
                        description: "Relative path to the file inside the workspace.",
                    },
                },
                required: ["path"],
                additionalProperties: false,
            },
            async execute(args) {
                const path = resolveInsideWorkspace(args.workspaceRoot, args.path);
                const content = await readFile(path, "utf8");
                return { ok: true, output: content };
            },
        },
        editFile: {
            name: "edit_file",
            description: "Write full UTF-8 content to a file inside the workspace. Prefer this for creating a new file or fully replacing a file when you already know the entire target content.",
            inputSchema: {
                type: "object",
                properties: {
                    path: {
                        type: "string",
                        description: "Relative path to the file inside the workspace.",
                    },
                    content: {
                        type: "string",
                        description: "Full file content to write.",
                    },
                },
                required: ["path", "content"],
                additionalProperties: false,
            },
            async execute(args) {
                const path = resolveInsideWorkspace(args.workspaceRoot, args.path);
                const relativePath = relative(args.workspaceRoot, path) || args.path;
                const existingContent = await readFile(path, "utf8").catch((error) => {
                    if (error?.code === "ENOENT") {
                        return null;
                    }
                    throw error;
                });
                const allowed = await permissionGate.confirmWrite({
                    path,
                    title: "edit_file - Write file",
                    description: `Write ${relativePath} in the current workspace.`,
                    summary: existingContent === null ? "Create new file" : "Overwrite full file contents",
                    preview: buildWritePreview(args.content),
                    rememberKey: `write:${resolve(args.workspaceRoot)}`,
                    rememberLabel: `file write actions in ${resolve(args.workspaceRoot)}`,
                });
                if (!allowed) {
                    return { ok: false, output: "User denied file write." };
                }
                await mkdir(dirname(path), { recursive: true });
                await writeFile(path, args.content, "utf8");
                return { ok: true, output: `Wrote ${path}` };
            },
        },
        replaceInFile: {
            name: "replace_in_file",
            description: "Replace exact text inside an existing UTF-8 file. Prefer this over edit_file when making a small targeted change to an existing file.",
            inputSchema: {
                type: "object",
                properties: {
                    path: {
                        type: "string",
                        description: "Relative path to the existing file inside the workspace.",
                    },
                    oldText: {
                        type: "string",
                        description: "Exact existing text to replace. Read the file first if needed.",
                    },
                    newText: {
                        type: "string",
                        description: "Replacement text.",
                    },
                    expectedOccurrences: {
                        type: "number",
                        description: "Optional expected match count. Use 1 when you expect a unique replacement.",
                    },
                },
                required: ["path", "oldText", "newText"],
                additionalProperties: false,
            },
            async execute(args) {
                const path = resolveInsideWorkspace(args.workspaceRoot, args.path);
                const relativePath = relative(args.workspaceRoot, path) || args.path;
                const content = await readFile(path, "utf8");
                const matches = countOccurrences(content, args.oldText);
                if (matches === 0) {
                    return {
                        ok: false,
                        output: `No exact match found in ${path}. Read the file and try again with exact text.`,
                    };
                }
                if (args.expectedOccurrences !== undefined && matches !== args.expectedOccurrences) {
                    return {
                        ok: false,
                        output: `Expected ${args.expectedOccurrences} occurrence(s) but found ${matches} in ${path}.`,
                    };
                }
                if (args.expectedOccurrences === undefined && matches > 1) {
                    return {
                        ok: false,
                        output: `Found ${matches} occurrences in ${path}. Retry with expectedOccurrences to confirm intent.`,
                    };
                }
                const updatedContent = content.replace(args.oldText, args.newText);
                const allowed = await permissionGate.confirmWrite({
                    path,
                    title: "replace_in_file - Replace in file",
                    description: `Edit ${relativePath} in the current workspace.`,
                    summary: `Replace ${matches} occurrence(s)`,
                    preview: buildReplacePreview(args.oldText, args.newText),
                    rememberKey: `write:${resolve(args.workspaceRoot)}`,
                    rememberLabel: `file write actions in ${resolve(args.workspaceRoot)}`,
                });
                if (!allowed) {
                    return { ok: false, output: "User denied file write." };
                }
                await writeFile(path, updatedContent, "utf8");
                return {
                    ok: true,
                    output: `Replaced ${matches} occurrence(s) in ${path}`,
                };
            },
        },
        runShell: {
            name: "run_shell",
            description: "Run a PowerShell command in the workspace after confirmation.",
            inputSchema: {
                type: "object",
                properties: {
                    command: {
                        type: "string",
                        description: "PowerShell command to execute.",
                    },
                },
                required: ["command"],
                additionalProperties: false,
            },
            async execute(args) {
                const { riskLevel, reasons } = assessShellRisk(args.command);
                const shellSummary = summarizeShellCommand(args.command);
                const workspace = resolve(args.workspaceRoot);
                const allowed = await permissionGate.confirmShell({
                    command: args.command,
                    title: "run_shell - Run PowerShell command",
                    description: `Execute a PowerShell command in ${workspace}.`,
                    summary: shellSummary,
                    riskLevel,
                    reasons,
                    preview: args.command,
                    rememberKey: `shell:${workspace}:${shellSummary}`,
                    rememberLabel: `${shellSummary.toLowerCase()} in ${workspace}`,
                });
                if (!allowed) {
                    return { ok: false, output: "User denied shell command." };
                }
                return runProcess(args.command, args.shell, resolve(args.workspaceRoot));
            },
        },
        searchWorkspace: {
            name: "search_workspace",
            description: "Search text files in the workspace for a case-insensitive pattern. Use this to locate files or exact code before reading or editing.",
            inputSchema: {
                type: "object",
                properties: {
                    pattern: {
                        type: "string",
                        description: "Case-insensitive text to search for.",
                    },
                },
                required: ["pattern"],
                additionalProperties: false,
            },
            async execute(args) {
                return searchWorkspace(args.workspaceRoot, args.pattern);
            },
        },
    };
}
