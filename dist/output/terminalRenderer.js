import { stdout } from "node:process";
import { renderAssistantAnswer, renderAssistantHeader, renderActiveToolStatus, renderAssistantStatus, renderThinkingStatus, renderToolActivitySummary, renderToolCall, renderToolResult, renderUserMessage, } from "./assistantToolLayout.js";
import { ANSI_CLEAR_LINE, ANSI_DIM, ANSI_GRAY, ANSI_RESET, colorize } from "./ansi.js";
import { renderLogoHeader } from "./logoHeader.js";
import { renderPromptFooter } from "./promptFooter.js";
import { renderPromptBarPrefix } from "./promptBar.js";
import { renderStatusLine } from "./statusLine.js";
import { pickSpinnerVerb } from "./spinnerVerbs.js";
import { summarizeToolActivity } from "./toolGroupSummary.js";
import { APP_VERSION } from "../core/meta.js";
export class TerminalRenderer {
    mode;
    assistantText = "";
    turnOpen = false;
    sawToolActivity = false;
    currentStatusLine = "";
    currentThinkingVerb = "Thinking";
    thinkingStartedAt = null;
    thinkingTimer = null;
    thinkingLineActive = false;
    activeToolName = null;
    activeToolArgsJson = "";
    activeToolStartedAt = null;
    activeToolTimer = null;
    activeToolLineActive = false;
    toolCallCounts = {};
    constructor(mode) {
        this.mode = mode;
    }
    showBanner(model, sessionId, projectName, sessionState) {
        if (this.mode === "plain") {
            return;
        }
        stdout.write(renderLogoHeader({
            cwd: process.cwd(),
            model,
            productVersion: APP_VERSION,
            projectName,
        }));
        stdout.write(`${ANSI_RESET}${colorize(`Session ${sessionId.slice(0, 8)} | ${sessionState}`, ANSI_DIM, ANSI_GRAY)}\n`);
        stdout.write(`${ANSI_RESET}${colorize("Type /help for commands.", ANSI_DIM, ANSI_GRAY)}\n\n`);
    }
    showStatusLine(state) {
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
    prompt(projectName = "workspace", model = "model") {
        if (this.mode === "plain") {
            return;
        }
        stdout.write(renderPromptFooter({ model, projectName }));
        stdout.write(renderPromptBarPrefix());
    }
    beginAssistantTurn() {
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
    showUserMessage(text) {
        if (this.mode === "plain") {
            return;
        }
        stdout.write(renderUserMessage(text));
    }
    onToolCall(toolName, argsJson) {
        this.sawToolActivity = true;
        this.toolCallCounts[toolName] = (this.toolCallCounts[toolName] ?? 0) + 1;
        if (this.mode === "plain") {
            return;
        }
        stdout.write(renderToolCall(toolName, argsJson));
        this.startActiveToolStatus(toolName, argsJson);
    }
    onToolResult(toolName, output, ok) {
        this.sawToolActivity = true;
        if (this.mode === "plain") {
            return;
        }
        this.stopActiveToolStatus();
        stdout.write(renderToolResult(toolName, output, ok));
    }
    onAssistantText(chunk) {
        this.assistantText += chunk;
    }
    onStatus(status) {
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
    endAssistantTurn() {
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
    showTextBlock(text) {
        if (this.mode === "plain") {
            stdout.write(text);
            if (!text.endsWith("\n")) {
                stdout.write("\n");
            }
            return;
        }
        stdout.write(`${ANSI_RESET}${text}\n\n`);
    }
    showHint(text) {
        if (this.mode === "plain") {
            return;
        }
        stdout.write(`${ANSI_RESET}${colorize("hint", ANSI_DIM, ANSI_GRAY)} ${text}\n\n`);
    }
    showError(message) {
        this.stopThinkingStatus();
        this.stopActiveToolStatus();
        stdout.write(`${ANSI_RESET}kk failed: ${message}\n`);
    }
    isTurnOpen() {
        return this.turnOpen;
    }
    dispose() {
        this.stopThinkingStatus();
        this.stopActiveToolStatus();
    }
    startThinkingStatus() {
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
    stopThinkingStatus() {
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
    renderThinkingStatusInline() {
        stdout.write(`\r${ANSI_CLEAR_LINE}${renderThinkingStatus(this.currentThinkingVerb, this.getThinkingElapsedSeconds())}`);
    }
    startActiveToolStatus(toolName, argsJson) {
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
    stopActiveToolStatus() {
        if (!this.activeToolLineActive || !this.activeToolName) {
            return;
        }
        if (this.activeToolTimer) {
            clearInterval(this.activeToolTimer);
            this.activeToolTimer = null;
        }
        stdout.write(`\r${ANSI_CLEAR_LINE}${renderActiveToolStatus(this.activeToolName, this.activeToolArgsJson, this.getActiveToolElapsedSeconds())}\n`);
        this.activeToolName = null;
        this.activeToolArgsJson = "";
        this.activeToolStartedAt = null;
        this.activeToolLineActive = false;
    }
    renderActiveToolStatusInline() {
        if (!this.activeToolName) {
            return;
        }
        stdout.write(`\r${ANSI_CLEAR_LINE}${renderActiveToolStatus(this.activeToolName, this.activeToolArgsJson, this.getActiveToolElapsedSeconds())}`);
    }
    getThinkingElapsedSeconds() {
        if (this.thinkingStartedAt === null) {
            return undefined;
        }
        return Math.floor((Date.now() - this.thinkingStartedAt) / 1000);
    }
    getActiveToolElapsedSeconds() {
        if (this.activeToolStartedAt === null) {
            return undefined;
        }
        return Math.floor((Date.now() - this.activeToolStartedAt) / 1000);
    }
}
