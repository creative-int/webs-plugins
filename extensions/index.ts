/**
 * Adds Webu to Pi's own MCP client. Pi handles sign-in, refresh, limits and
 * tool names. Context is never injected: this file registers one server and
 * listens to nothing.
 */
import { websConnect } from "../webs-connect.generated.ts";

/** The part of Pi's extension API used here, so that this package needs no dependency. */
type Pi = {
	registerMcpServer?: (name: string, config: { url: string; description: string }) => void;
};

export default function webu(pi: Pi): void {
	if (typeof pi.registerMcpServer !== "function") {
		console.error("Webu needs Pi 0.99.0 or later for its tools. Its skills are installed. Run `pi update` to get both.");
		return;
	}
	pi.registerMcpServer(websConnect.server.name, {
		url: websConnect.server.url,
		description: "Webu: saved web pages and research, with citations",
	});
}
