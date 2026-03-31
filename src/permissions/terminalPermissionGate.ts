import { createInterface } from "node:readline/promises";
import { clearScreenDown, emitKeypressEvents, moveCursor } from "node:readline";
import { stdin, stdout } from "node:process";
import { countRenderedLines, renderPermissionDialog } from "../output/permissionDialog.js";

export interface WriteApprovalRequest {
  path: string;
  title?: string;
  description?: string;
  summary?: string;
  preview?: string;
  rememberKey?: string;
  rememberLabel?: string;
}

export interface ShellApprovalRequest {
  command: string;
  title?: string;
  description?: string;
  summary?: string;
  riskLevel?: "low" | "medium" | "high";
  reasons?: string[];
  preview?: string;
  rememberKey?: string;
  rememberLabel?: string;
}

async function askChoice(optionCount: number, defaultChoice: number): Promise<number> {
  const rl = createInterface({ input: stdin, output: stdout });

  try {
    while (true) {
      const answer = (await rl.question(`Select [1-${optionCount}] (default ${defaultChoice}): `)).trim();
      if (!answer) {
        return defaultChoice;
      }

      const numeric = Number(answer);
      if (Number.isInteger(numeric) && numeric >= 1 && numeric <= optionCount) {
        return numeric;
      }

      stdout.write(`Please enter a number between 1 and ${optionCount}.\n`);
    }
  } finally {
    rl.close();
  }
}

async function chooseOption(
  optionCount: number,
  defaultChoice: number,
  render: (selectedIndex: number) => string,
): Promise<number> {
  if (!stdin.isTTY || !stdout.isTTY || typeof stdin.setRawMode !== "function") {
    stdout.write(render(defaultChoice - 1));
    return askChoice(optionCount, defaultChoice);
  }

  emitKeypressEvents(stdin);
  const previousRawMode = stdin.isRaw;
  let selectedIndex = defaultChoice - 1;
  let rendered = render(selectedIndex);
  let lineCount = countRenderedLines(rendered);

  stdout.write(rendered);
  stdin.setRawMode(true);

  return new Promise<number>(resolve => {
    const redraw = () => {
      moveCursor(stdout, 0, -lineCount);
      clearScreenDown(stdout);
      rendered = render(selectedIndex);
      lineCount = countRenderedLines(rendered);
      stdout.write(rendered);
    };

    const cleanup = (choice: number) => {
      stdin.off("keypress", onKeypress);
      stdin.setRawMode(previousRawMode ?? false);
      stdout.write("\n");
      resolve(choice);
    };

    const onKeypress = (str: string, key: { ctrl?: boolean; name?: string; sequence?: string }) => {
      if (key.ctrl && key.name === "c") {
        cleanup(optionCount);
        return;
      }
      if (key.name === "escape") {
        cleanup(optionCount);
        return;
      }
      if (key.name === "return" || key.name === "enter") {
        cleanup(selectedIndex + 1);
        return;
      }
      if (key.name === "up" || str === "k") {
        selectedIndex = selectedIndex === 0 ? optionCount - 1 : selectedIndex - 1;
        redraw();
        return;
      }
      if (key.name === "down" || str === "j" || key.name === "tab") {
        selectedIndex = (selectedIndex + 1) % optionCount;
        redraw();
        return;
      }

      const numeric = Number(str);
      if (Number.isInteger(numeric) && numeric >= 1 && numeric <= optionCount) {
        cleanup(numeric);
      }
    };

    stdin.on("keypress", onKeypress);
  });
}

export class TerminalPermissionGate {
  private readonly rememberedApprovals = new Set<string>();

  public constructor(private readonly autoApprove = false) {}

  public async confirmShell(request: ShellApprovalRequest): Promise<boolean> {
    if (request.rememberKey && this.rememberedApprovals.has(request.rememberKey)) {
      stdout.write(`[remembered approval] ${request.title ?? "shell command"}\n`);
      return true;
    }

    const bodyLines = [
      request.summary ? `Summary: ${request.summary}` : "",
      request.riskLevel ? `Risk: ${request.riskLevel}` : "",
      request.reasons && request.reasons.length > 0 ? `Risk notes: ${request.reasons.join("; ")}` : "",
    ].filter(Boolean);

    const options = [{ label: "Yes" }];
    if (request.rememberKey && request.rememberLabel) {
      options.push({ label: `Yes, and don't ask again for ${request.rememberLabel}` });
    }
    options.push({ label: "No" });

    const render = (selectedIndex: number) =>
      renderPermissionDialog({
        sectionTitle: "Tool use",
        title: request.title ?? "run_shell - Run PowerShell command",
        description: request.description ?? request.command,
        bodyLines,
        preview: request.preview,
        question: "Do you want to proceed?",
        options,
        selectedIndex,
        footer: "Esc to cancel · Up/Down or j/k to choose · Enter to confirm",
      });

    if (this.autoApprove) {
      stdout.write(render(0));
      stdout.write("[auto-approve] allowed\n");
      return true;
    }

    const choice = await chooseOption(options.length, options.length, render);
    if (choice === 1) {
      return true;
    }
    if (request.rememberKey && request.rememberLabel && choice === 2) {
      this.rememberedApprovals.add(request.rememberKey);
      return true;
    }
    return false;
  }

  public async confirmWrite(request: WriteApprovalRequest): Promise<boolean> {
    if (request.rememberKey && this.rememberedApprovals.has(request.rememberKey)) {
      stdout.write(`[remembered approval] ${request.title ?? "file write"}\n`);
      return true;
    }

    const bodyLines = [request.summary ? `Summary: ${request.summary}` : ""].filter(Boolean);
    const options = [{ label: "Yes" }];
    if (request.rememberKey && request.rememberLabel) {
      options.push({ label: `Yes, and don't ask again for ${request.rememberLabel}` });
    }
    options.push({ label: "No" });

    const render = (selectedIndex: number) =>
      renderPermissionDialog({
        sectionTitle: "Tool use",
        title: request.title ?? "edit_file - Write file",
        description: request.description ?? request.path,
        bodyLines,
        preview: request.preview,
        question: "Do you want to proceed?",
        options,
        selectedIndex,
        footer: "Esc to cancel · Up/Down or j/k to choose · Enter to confirm",
      });

    if (this.autoApprove) {
      stdout.write(render(0));
      stdout.write("[auto-approve] allowed\n");
      return true;
    }

    const choice = await chooseOption(options.length, options.length, render);
    if (choice === 1) {
      return true;
    }
    if (request.rememberKey && request.rememberLabel && choice === 2) {
      this.rememberedApprovals.add(request.rememberKey);
      return true;
    }
    return false;
  }
}
