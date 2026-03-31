import { ConversationMessage, SessionTranscript } from "../core/types.js";
export declare class FileSessionStore {
    private readonly sessionsDir;
    constructor(baseDir: string, sessionDirName: string);
    ensureReady(): Promise<void>;
    createSession(cwd: string, model: string): Promise<SessionTranscript>;
    load(sessionId: string): Promise<SessionTranscript>;
    save(session: SessionTranscript): Promise<void>;
    appendMessage(sessionId: string, message: Pick<ConversationMessage, "role" | "content" | "name" | "toolCallId" | "toolCalls" | "reasoningContent">): Promise<SessionTranscript>;
    listRecent(): Promise<SessionTranscript[]>;
    loadMostRecent(): Promise<SessionTranscript | null>;
    listRecentForCwd(cwd: string): Promise<SessionTranscript[]>;
    loadMostRecentForCwd(cwd: string): Promise<SessionTranscript | null>;
    private getPath;
}
