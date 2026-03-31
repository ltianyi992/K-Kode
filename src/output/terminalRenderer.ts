import { stdout } from "node:process";
import {
  renderAssistantAnswer,
  renderAssistantHeader,
  renderActiveToolStatus,
  renderAssistantStatus,
  renderThinkingStatus,
  renderToolActivitySummary,
  renderToolCall,
  renderToolResult,
  renderUserMessage,
} from "./assistantToolLayout.js";
import { ANSI_CLEAR_LINE, ANSI_DIM, ANSI_GRAY, ANSI_RESET, colorize } from "./ansi.js";
import { renderLogoHeader } from "./logoHeader.js";
import { renderPromptFooter } from "./promptFooter.js";
import { renderPromptBarPrefix } from "./promptBar.js";
import { renderStatusLine, StatusLineState } from "./statusLine.js";
import { pickSpinnerVerb } from "./spinnerVerbs.js";
import { summarizeToolActivity } from "./toolGroupSummary.js";
import { APP_VERSION } from "../core/meta.js";

export type RenderMode = "interactive" | "plain";

export class TerminalRenderer {
  private readonly mode: RenderMode;
  private assistantText = "";
  private turnOpen = false;
  private sawToolActivity = false;
  private currentStatusLine = "";
  private currentThinkingVerb = "Thinking";
  private thinkingStartedAt: number | null = null;
  private thinkingTimer: ReturnType<typeof setInterval> | null = null;
  private thinkingLineActive = false;
  private activeToolName: string | null = null;
  private activeToolArgsJson = "";
  private activeToolStartedAt: number | null = null;
  private activeToolTimer: ReturnType<typeof setInterval> | null = null;
  private activeToolLineActive = false;
  private readonly toolCallCounts: Record<string, number> = {};

  public constructor(mode: RenderMode) {
    this.mode = mode;
  }

  public showBanner(model: string, sessionId: string, projectName: string, sessionState: string): void {
    if (this.mode === "plain") {
      return;
    }

    stdout.write(
      renderLogoHeader({
        cwd: process.cwd(),
        model,
        productVersion: APP_VERSION,
        projectName,
      }),
    );
    stdout.write(`${ANSI_RESET}${colorize(`Session ${sessionId.slice(0, 8)} | ${sessionState}`, ANSI_DIM, ANSI_GRAY)}\n`);
    stdout.write(`${ANSI_RESET}${colorize("Type /help for commands.", ANSI_DIM, ANSI_GRAY)}\n\n`);
  }

  public showStatusLine(state: StatusLineState): void {
    if (this.mode === "plain") {
      return;
    }

    const nextLine = renderStatusLine(state);
    if (nextLine === this.currentStatusLine) {
      return;
    }

    this.currentStatusLine = nextLine;
    stdout.write(`${ANSI_RESET}${nextLine}\n`);
  }

  public prompt(projectName = "workspace", model = "model"): void {
    if (this.mode === "plain") {
      return;
    }

    stdout.write(renderPromptFooter({ model, projectName }));
    stdout.write(renderPromptBarPrefix());
  }

  public beginAssistantTurn(): void {
    this.stopThinkingStatus();
    this.stopActiveToolStatus();
    this.turnOpen = true;
    this.assistantText = "";
    this.sawToolActivity = false;
    for (const key of Object.keys(this.toolCallCounts)) {
      delete this.toolCallCounts[key];
    }
    this.currentThinkingVerb = pickSpinnerVerb();

    if (this.mode === "plain") {
      return;
    }

    stdout.write(renderAssistantHeader());
  }

  public showUserMessage(text: string): void {
    if (this.mode === "plain") {
      return;
    }

    stdout.write(renderUserMessage(text));
  }

  public onToolCall(toolName: string, argsJson: string): void {
    this.sawToolActivity = true;
    this.toolCallCounts[toolName] = (this.toolCallCounts[toolName] ?? 0) + 1;
    if (this.mode === "plain") {
      return;
    }

    stdout.write(renderToolCall(toolName, argsJson));
    this.startActiveToolStatus(toolName, argsJson);
  }

  public onToolResult(toolName: string, output: string, ok: boolean): void {
    this.sawToolActivity = true;
    if (this.mode === "plain") {
      return;
    }

    this.stopActiveToolStatus();
    stdout.write(renderToolResult(toolName, output, ok));
  }

  public onAssistantText(chunk: string): void {
    this.assistantText += chunk;
  }

  public onStatus(status: string): void {
    if (this.mode === "plain") {
      return;
    }

    if (status === "thinking") {
      this.stopActiveToolStatus();
      this.startThinkingStatus();
      return;
    }

    this.stopThinkingStatus();
    if (!status.startsWith("running ")) {
      this.stopActiveToolStatus();
    }
    stdout.write(renderAssistantStatus(status));
  }

  public endAssistantTurn(): void {
    this.stopThinkingStatus();
    this.stopActiveToolStatus();
    const finalText = this.assistantText.trim();
    if (this.mode === "plain") {
      stdout.write(finalText);
      if (!finalText.endsWith("\n")) {
        stdout.write("\n");
      }
      this.turnOpen = false;
      return;
    }

    const summary = summarizeToolActivity(this.toolCallCounts);
    if (summary && summary.totalCalls > 1) {
      stdout.write(renderToolActivitySummary(summary));
    }
    stdout.write(renderAssistantAnswer(finalText, this.sawToolActivity));
    stdout.write("\n");
    this.turnOpen = false;
  }

  public showTextBlock(text: string): void {
    if (this.mode === "plain") {
      stdout.write(text);
      if (!text.endsWith("\n")) {
        stdout.write("\n");
      }
      return;
    }

    stdout.write(`${ANSI_RESET}${text}\n\n`);
  }

  public showHint(text: string): void {
    if (this.mode === "plain") {
      return;
    }
    stdout.write(`${ANSI_RESET}${colorize("hint", ANSI_DIM, ANSI_GRAY)} ${text}\n\n`);
  }

  public showError(message: string): void {
    this.stopThinkingStatus();
    this.stopActiveToolStatus();
    stdout.write(`${ANSI_RESET}kk failed: ${message}\n`);
  }

  public isTurnOpen(): boolean {
    return this.turnOpen;
  }

  public dispose(): void {
    this.stopThinkingStatus();
    this.stopActiveToolStatus();
  }

  private startThinkingStatus(): void {
    if (this.thinkingLineActive) {
      return;
    }

    this.thinkingStartedAt = Date.now();
    this.thinkingLineActive = true;
    this.renderThinkingStatusInline();
    this.thinkingTimer = setInterval(() => {
      this.renderThinkingStatusInline();
    }, 1000);
  }

  private stopThinkingStatus(): void {
    if (!this.thinkingLineActive) {
      return;
    }

    if (this.thinkingTimer) {
      clearInterval(this.thinkingTimer);
      this.thinkingTimer = null;
    }

    stdout.write(`\r${ANSI_CLEAR_LINE}${renderThinkingStatus(this.currentThinkingVerb, this.getThinkingElapsedSeconds())}\n`);
    this.thinkingStartedAt = null;
    this.thinkingLineActive = false;
  }

  private renderThinkingStatusInline(): void {
    stdout.write(`\r${ANSI_CLEAR_LINE}${renderThinkingStatus(this.currentThinkingVerb, this.getThinkingElapsedSeconds())}`);
  }

  private startActiveToolStatus(toolName: string, argsJson: string): void {
    this.stopActiveToolStatus();
    this.activeToolName = toolName;
    this.activeToolArgsJson = argsJson;
    this.activeToolStartedAt = Date.now();
    this.activeToolLineActive = true;
    this.renderActiveToolStatusInline();
    this.activeToolTimer = setInterval(() => {
      this.renderActiveToolStatusInline();
    }, 1000);
  }

  private stopActiveToolStatus(): void {
    if (!this.activeToolLineActive || !this.activeToolName) {
      return;
    }

    if (this.activeToolTimer) {
      clearInterval(this.activeToolTimer);
      this.activeToolTimer = null;
    }

    stdout.write(
      `\r${ANSI_CLEAR_LINE}${renderActiveToolStatus(
        this.activeToolName,
        this.activeToolArgsJson,
        this.getActiveToolElapsedSeconds(),
      )}\n`,
    );
    this.activeToolName = null;
    this.activeToolArgsJson = "";
    this.activeToolStartedAt = null;
    this.activeToolLineActive = false;
  }

  private renderActiveToolStatusInline(): void {
    if (!this.activeToolName) {
      return;
    }

    stdout.write(
      `\r${ANSI_CLEAR_LINE}${renderActiveToolStatus(
        this.activeToolName,
        this.activeToolArgsJson,
        this.getActiveToolElapsedSeconds(),
      )}`,
    );
  }

  private getThinkingElapsedSeconds(): number | undefined {
    if (this.thinkingStartedAt === null) {
      return undefined;
    }

    return Math.floor((Date.now() - this.thinkingStartedAt) / 1000);
  }

  private getActiveToolElapsedSeconds(): number | undefined {
    if (this.activeToolStartedAt === null) {
      return undefined;
    }

    return Math.floor((Date.now() - this.activeToolStartedAt) / 1000);
  }
}
