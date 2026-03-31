#!/usr/bin/env node

import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { cwd } from "node:process";
import { loadRuntimeConfig } from "./config/runtime.js";
import { MoonshotProvider } from "./providers/moonshot.js";
import { MockProvider } from "./providers/mock.js";
import { AgentRuntime } from "./runtime/agentRuntime.js";
import { FileSessionStore } from "./runtime/sessionStore.js";
import { SessionTranscript } from "./core/types.js";
import { TerminalPermissionGate } from "./permissions/terminalPermissionGate.js";
import { createBuiltinTools } from "./tools/builtin.js";
import { LlmProvider } from "./providers/provider.js";
import { TerminalRenderer } from "./output/terminalRenderer.js";
import { basename } from "node:path";
import { APP_SHORT_NAME, APP_VERSION } from "./core/meta.js";

type SessionSource = "new" | "resume" | "resume-latest" | "continue";

interface CliOptions {
  continueProject: boolean;
  listSessions: boolean;
  resumeSessionId?: string;
  resumeLatest: boolean;
  prompt?: string;
  plainOutput: boolean;
}

let activeRenderer: TerminalRenderer | null = null;

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    continueProject: false,
    listSessions: false,
    plainOutput: false,
    resumeLatest: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--list-sessions") {
      options.listSessions = true;
      continue;
    }
    if (arg === "--continue") {
      options.continueProject = true;
      continue;
    }
    if (arg === "--resume-latest") {
      options.resumeLatest = true;
      continue;
    }
    if (arg === "--resume") {
      const value = argv[index + 1];
      if (!value) {
        throw new Error("Missing session id after --resume");
      }
      options.resumeSessionId = value;
      index += 1;
      continue;
    }
    if (arg === "--prompt") {
      const value = argv[index + 1];
      if (!value) {
        throw new Error("Missing prompt text after --prompt");
      }
      options.prompt = value;
      index += 1;
      continue;
    }
    if (arg === "--plain-output") {
      options.plainOutput = true;
      continue;
    }
    if (arg === "--help" || arg === "-h") {
      stdout.write(`Usage: ${APP_SHORT_NAME} [--continue] [--list-sessions] [--resume <session-id>] [--resume-latest] [--prompt <text>] [--plain-output]\n`);
      process.exit(0);
    }
    if (arg === "--version" || arg === "-v") {
      stdout.write(`${APP_VERSION}\n`);
      process.exit(0);
    }
    throw new Error(`Unknown argument: ${arg}`);
  }

  return options;
}

function summarizeText(text: string, maxLength = 80): string {
  const compact = text.replace(/\s+/g, " ").trim();
  if (!compact) {
    return "(empty)";
  }
  if (compact.length <= maxLength) {
    return compact;
  }
  return `${compact.slice(0, maxLength - 3)}...`;
}

function getLastVisibleMessage(session: SessionTranscript): string {
  const message = [...session.messages]
    .reverse()
    .find(item => item.role === "user" || item.role === "assistant");
  return message ? summarizeText(message.content) : "(no messages yet)";
}

function printSessionSummary(session: SessionTranscript, current = false): void {
  const label = current ? "*" : " ";
  const projectName = basename(session.cwd) || session.cwd;
  const messageCount = session.messages.length;
  const lastMessage = getLastVisibleMessage(session);
  stdout.write(`${label} ${session.id}\n`);
  stdout.write(`  project: ${projectName}\n`);
  stdout.write(`  model: ${session.model}\n`);
  stdout.write(`  updated: ${session.updatedAt}\n`);
  stdout.write(`  messages: ${messageCount}\n`);
  stdout.write(`  cwd: ${session.cwd}\n`);
  stdout.write(`  last: ${lastMessage}\n\n`);
}

function createProvider(config: ReturnType<typeof loadRuntimeConfig>): LlmProvider {
  if (config.provider === "mock") {
    return new MockProvider();
  }
  return new MoonshotProvider(config);
}

async function safeToolExecute<TArgs>(
  executor: (args: TArgs) => Promise<{ output: string }>,
  args: TArgs,
): Promise<{ output: string }> {
  try {
    return await executor(args);
  } catch (error) {
    return {
      output: error instanceof Error ? error.message : String(error),
    };
  }
}

async function resolveSession(
  store: FileSessionStore,
  runtime: AgentRuntime,
  options: CliOptions,
): Promise<{ session: SessionTranscript; source: SessionSource }> {
  if (options.resumeSessionId) {
    return {
      session: await store.load(options.resumeSessionId),
      source: "resume",
    };
  }
  if (options.continueProject) {
    const latestForCwd = await store.loadMostRecentForCwd(cwd());
    if (!latestForCwd) {
      throw new Error("No saved sessions found for the current project.");
    }
    return {
      session: latestForCwd,
      source: "continue",
    };
  }
  if (options.resumeLatest) {
    const latest = await store.loadMostRecent();
    if (!latest) {
      throw new Error("No saved sessions found to resume.");
    }
    return {
      session: latest,
      source: "resume-latest",
    };
  }
  return {
    session: await runtime.createSession(cwd()),
    source: "new",
  };
}

async function handleSlashCommand(
  input: string,
  currentSession: SessionTranscript,
  store: FileSessionStore,
  shell: string,
  tools: ReturnType<typeof createBuiltinTools>,
): Promise<"continue" | "exit" | "handled"> {
  const commandBody = input.slice(1).trim();
  const [command, ...rest] = commandBody.split(" ");
  const workspaceRoot = currentSession.cwd;

  if (input === "/exit") {
    return "exit";
  }
  if (input === "/help") {
    stdout.write("/help            Show available commands\n");
    stdout.write("/session         Show current session\n");
    stdout.write("/sessions        List recent sessions\n");
    stdout.write("/read <path>     Read a workspace file\n");
    stdout.write("/search <text>   Search the workspace\n");
    stdout.write("/replace <path> <old> => <new>   Replace exact text in a file\n");
    stdout.write("/run <command>   Run a PowerShell command\n");
    stdout.write("/exit            Quit kk\n\n");
    return "handled";
  }
  if (input === "/session") {
    printSessionSummary(currentSession, true);
    return "handled";
  }
  if (input === "/sessions") {
    const sessions = await store.listRecent();
    if (sessions.length === 0) {
      stdout.write("No saved sessions.\n\n");
      return "handled";
    }
    for (const session of sessions.slice(0, 10)) {
      printSessionSummary(session, session.id === currentSession.id);
    }
    return "handled";
  }
  if (command === "read") {
    const path = rest.join(" ").trim();
    if (!path) {
      stdout.write("Usage: /read <path>\n\n");
      return "handled";
    }
    const result = await safeToolExecute(tools.readFile.execute, { workspaceRoot, path });
    stdout.write(`${result.output}\n\n`);
    return "handled";
  }
  if (command === "search") {
    const pattern = rest.join(" ").trim();
    if (!pattern) {
      stdout.write("Usage: /search <text>\n\n");
      return "handled";
    }
    const result = await safeToolExecute(tools.searchWorkspace.execute, { workspaceRoot, pattern });
    stdout.write(`${result.output}\n\n`);
    return "handled";
  }
  if (command === "replace") {
    const joined = rest.join(" ").trim();
    const arrowIndex = joined.indexOf("=>");
    const firstSpace = joined.indexOf(" ");
    if (firstSpace === -1 || arrowIndex === -1 || arrowIndex <= firstSpace) {
      stdout.write("Usage: /replace <path> <old> => <new>\n\n");
      return "handled";
    }
    const path = joined.slice(0, firstSpace).trim();
    const oldText = joined.slice(firstSpace + 1, arrowIndex).trim();
    const newText = joined.slice(arrowIndex + 2).trim();
    const result = await safeToolExecute(tools.replaceInFile.execute, {
      workspaceRoot,
      path,
      oldText,
      newText,
      expectedOccurrences: 1,
    });
    stdout.write(`${result.output}\n\n`);
    return "handled";
  }
  if (command === "run") {
    const commandText = rest.join(" ").trim();
    if (!commandText) {
      stdout.write("Usage: /run <command>\n\n");
      return "handled";
    }
    const result = await safeToolExecute(tools.runShell.execute, { workspaceRoot, command: commandText, shell });
    stdout.write(`${result.output || "(no output)"}\n\n`);
    return "handled";
  }

  stdout.write(`Unknown command: ${input}\n`);
  stdout.write("Type /help for available commands.\n\n");
  return "handled";
}

function createCallbacks(renderer: TerminalRenderer) {
  return {
    onStatus(status: string) {
      renderer.onStatus(status);
    },
    onToolCall(toolName: string, argsJson: string) {
      renderer.onToolCall(toolName, argsJson);
    },
    onToolResult(toolName: string, output: string, ok: boolean) {
      renderer.onToolResult(toolName, output, ok);
    },
    onTextChunk(chunk: string) {
      renderer.onAssistantText(chunk);
    },
  };
}

function getSessionStateLabel(source: SessionSource): string {
  switch (source) {
    case "new":
      return "new session";
    case "continue":
      return "continued current project";
    case "resume":
      return "resumed by id";
    case "resume-latest":
      return "resumed latest";
    default: {
      const exhaustive: never = source;
      return exhaustive;
    }
  }
}

async function runRepl(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const renderer = new TerminalRenderer(options.plainOutput ? "plain" : "interactive");
  activeRenderer = renderer;
  const sessionDirName = process.env.KK_SESSION_DIR?.trim() || ".kk/sessions";
  const store = new FileSessionStore(cwd(), sessionDirName);

  if (options.listSessions) {
    const sessions = await store.listRecent();
    if (sessions.length === 0) {
      renderer.showTextBlock("No saved sessions.");
      return;
    }
    const visibleSessions = sessions.slice(0, 10);
    for (const session of visibleSessions) {
      printSessionSummary(session);
    }
    if (sessions.length > visibleSessions.length) {
      renderer.showTextBlock(`Showing ${visibleSessions.length} of ${sessions.length} sessions.`);
    }
    return;
  }

  const config = loadRuntimeConfig();
  const provider = createProvider(config);
  const permissionGate = new TerminalPermissionGate(config.autoApprove);
  const tools = createBuiltinTools(permissionGate);
  const runtime = new AgentRuntime(config, provider, store, Object.values(tools));
  const recentProjectSession = await store.loadMostRecentForCwd(cwd());
  const resolved = await resolveSession(store, runtime, options);
  const session = resolved.session;
  const projectName = basename(session.cwd) || session.cwd;

  renderer.showBanner(config.defaultModel, session.id, projectName, getSessionStateLabel(resolved.source));
  renderer.showStatusLine({
    projectName,
    model: session.model,
    sessionId: session.id,
    cwd: session.cwd,
    messageCount: session.messages.length,
    phase: getSessionStateLabel(resolved.source),
  });
  if (
    resolved.source === "new" &&
    recentProjectSession &&
    recentProjectSession.id !== session.id &&
    !options.plainOutput
  ) {
    renderer.showHint(
      `Recent work found for this project. Use --continue to reopen ${recentProjectSession.id.slice(0, 8)}.`,
    );
  }

  let currentSession = session;

  if (options.prompt) {
    renderer.showUserMessage(options.prompt);
    renderer.beginAssistantTurn();
    currentSession = await runtime.streamUserTurn(currentSession.id, options.prompt, createCallbacks(renderer));
    renderer.endAssistantTurn();
    renderer.showStatusLine({
      projectName,
      model: currentSession.model,
      sessionId: currentSession.id,
      cwd: currentSession.cwd,
      messageCount: currentSession.messages.length,
      phase: "ready",
    });
    return;
  }

  const rl = createInterface({ input: stdin, output: stdout });

  try {
    while (true) {
      let rawInput: string;
      try {
        renderer.showStatusLine({
          projectName,
          model: currentSession.model,
          sessionId: currentSession.id,
          cwd: currentSession.cwd,
          messageCount: currentSession.messages.length,
          phase: "ready",
        });
        renderer.prompt(projectName, config.defaultModel);
        rawInput = await rl.question("");
      } catch (error) {
        if (error instanceof Error && error.message.toLowerCase().includes("readline was closed")) {
          break;
        }
        throw error;
      }

      const input = rawInput.trim();
      if (!input) {
        continue;
      }

      if (input.startsWith("/")) {
        const slashResult = await handleSlashCommand(
          input,
          currentSession,
          store,
          config.shell,
          tools,
        );
        if (slashResult === "exit") {
          break;
        }
        if (slashResult === "handled") {
          continue;
        }
      }

      renderer.showUserMessage(input);
      renderer.beginAssistantTurn();
      currentSession = await runtime.streamUserTurn(currentSession.id, input, createCallbacks(renderer));
      renderer.endAssistantTurn();
      renderer.showStatusLine({
        projectName,
        model: currentSession.model,
        sessionId: currentSession.id,
        cwd: currentSession.cwd,
        messageCount: currentSession.messages.length,
        phase: "ready",
      });
    }
  } finally {
    renderer.dispose();
    rl.close();
  }
}

runRepl().catch(error => {
  const message = error instanceof Error ? error.message : String(error);
  if (message.toLowerCase().includes("readline was closed")) {
    process.exitCode = 0;
    return;
  }
  const renderer = activeRenderer ?? new TerminalRenderer("interactive");
  renderer.dispose();
  if (renderer.isTurnOpen()) {
    renderer.endAssistantTurn();
  }
  renderer.showError(message);
  process.exitCode = 1;
});
