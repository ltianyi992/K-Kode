function latestMessage(messages) {
    return messages[messages.length - 1];
}
export class MockProvider {
    name = "mock";
    async completeTurn(request) {
        const latest = latestMessage(request.messages);
        if (!latest) {
            return {
                text: "Mock provider is ready.",
                toolCalls: [],
            };
        }
        if (latest.role === "user") {
            const prompt = latest.content.toLowerCase();
            if (prompt.includes("project") || prompt.includes("architecture")) {
                return {
                    text: "",
                    toolCalls: [
                        {
                            id: "mock-tool-call-1",
                            name: "list_directory",
                            arguments: JSON.stringify({ path: "." }),
                        },
                        {
                            id: "mock-tool-call-2",
                            name: "read_file",
                            arguments: JSON.stringify({ path: "README.md" }),
                        },
                    ],
                };
            }
            if (prompt.includes("list")) {
                return {
                    text: "",
                    toolCalls: [
                        {
                            id: "mock-tool-call-3",
                            name: "list_directory",
                            arguments: JSON.stringify({ path: "." }),
                        },
                    ],
                };
            }
            if (prompt.includes("read")) {
                return {
                    text: "",
                    toolCalls: [
                        {
                            id: "mock-tool-call-4",
                            name: "read_file",
                            arguments: JSON.stringify({ path: "README.md" }),
                        },
                    ],
                };
            }
            if (prompt.includes("search")) {
                return {
                    text: "",
                    toolCalls: [
                        {
                            id: "mock-tool-call-5",
                            name: "search_workspace",
                            arguments: JSON.stringify({ pattern: "K kode" }),
                        },
                    ],
                };
            }
        }
        if (latest.role === "tool") {
            const recentTools = request.messages.filter(message => message.role === "tool");
            const toolNames = recentTools.map(message => message.name).filter(Boolean);
            if (toolNames.length > 1) {
                return {
                    text: `I inspected the project structure, then read the relevant file to summarize the workspace.`,
                    toolCalls: [],
                };
            }
            if (latest.name === "list_directory") {
                const entries = latest.content.split(/\r?\n/).filter(Boolean).slice(0, 5);
                return {
                    text: `I inspected the workspace and found entries such as ${entries.join(", ")}.`,
                    toolCalls: [],
                };
            }
            if (latest.name === "read_file") {
                const lines = latest.content.split(/\r?\n/).filter(Boolean);
                const headline = lines.find(line => line.startsWith("#")) || lines[0] || "the file contents";
                return {
                    text: `I read the file and the main takeaway is: ${headline}.`,
                    toolCalls: [],
                };
            }
            if (latest.name === "search_workspace") {
                if (latest.content.trim() === "No matches found.") {
                    return {
                        text: "I searched the workspace and found no matches.",
                        toolCalls: [],
                    };
                }
                const firstMatch = latest.content.split(/\r?\n/).find(Boolean) || latest.content;
                return {
                    text: `I searched the workspace and found matches, including ${firstMatch}.`,
                    toolCalls: [],
                };
            }
            return {
                text: `I completed the ${latest.name || "tool"} step and can continue from that result.`,
                toolCalls: [],
            };
        }
        return {
            text: "Mock provider did not trigger a tool for this request.",
            toolCalls: [],
        };
    }
}
