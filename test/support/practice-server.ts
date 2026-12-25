/**
 * A local stand-in for Webu's public edge: the sign-in challenge, the two
 * discovery documents, client registration, sign-in with a code, and the
 * seven tools from the contract. It keeps a log of what clients send.
 *
 * It proves this package and the clients. It does not prove the live service;
 * `pnpm check:live` and a signed-in person do that.
 */
import { createHash, randomUUID } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import type { Contract } from "../../tooling/contract.ts";
import { websConnect } from "../../webs-connect.generated.ts";

export type Entry = {
	method: string;
	path: string;
	headers: string[];
	client: string | undefined;
	signedIn: boolean;
	rpc: string | undefined;
	tool: string | undefined;
	clientInfo: unknown;
	/** What was sent to the server itself. Sign-in requests hold secrets, so they are left out. */
	body: string | undefined;
};

/** What the server grants and answers. A proof changes this while it runs. */
export type Behaviour = {
	/** Scopes a new sign-in gets. */
	scopes: string[];
	/** Refuses every tool call with this message. */
	refusal?: { message: string; code: string };
	/** Accepts a refresh token once and hands out a new one. */
	refresh: boolean;
};

/** Changes one part of what the server says, to test the checks against it. */
export type Tamper = {
	challenge?: string | null;
	resource?: Record<string, unknown>;
	authServer?: Record<string, unknown>;
	tools?: (tools: Contract["tools"]) => unknown[];
	redirectTo?: string;
};

export type PracticeServer = {
	url: string;
	origin: string;
	log: Entry[];
	/** A token that is already signed in. */
	token: string;
	behaviour: Behaviour;
	/** Ends every short-lived token; a client can still refresh. */
	expire(): void;
	/** Ends every sign-in, as Revoke does in Webu. */
	revoke(): void;
	close(): Promise<void>;
};

export async function startPracticeServer(tamper: Tamper = {}, port = 0): Promise<PracticeServer> {
	const log: Entry[] = [];
	const codes = new Map<string, { challenge: string; redirect: string }>();
	const access = new Map<string, string[]>();
	const refresh = new Map<string, string[]>();
	const behaviour: Behaviour = { scopes: websConnect.scopes, refresh: true };
	let origin = "";

	const issue = (scopes = behaviour.scopes) => {
		const tokens = { access_token: `practice-${randomUUID()}`, refresh_token: `again-${randomUUID()}` };
		access.set(tokens.access_token, scopes);
		refresh.set(tokens.refresh_token, scopes);
		return { ...tokens, token_type: "Bearer", expires_in: 3600, scope: scopes.join(" ") };
	};

	const server = createServer(async (request, response) => {
		const body = await readBody(request);
		const url = new URL(request.url ?? "/", origin);
		const rpc = parse(body);
		const bearer = /^Bearer (.+)$/.exec(request.headers.authorization ?? "")?.[1];
		const scopes = access.get(bearer ?? "");
		const signedIn = scopes !== undefined;
		log.push({
			method: request.method ?? "",
			path: url.pathname,
			headers: Object.keys(request.headers).sort(),
			client: request.headers["user-agent"],
			signedIn,
			rpc: rpc?.method,
			tool: rpc?.method === "tools/call" ? rpc.params?.name : undefined,
			clientInfo: rpc?.params?.clientInfo,
			body: url.pathname === "/mcp" ? body : undefined,
		});
		const reply = (status: number, value?: unknown, headers: Record<string, string> = {}) => {
			response.writeHead(status, { "content-type": "application/json", ...headers });
			response.end(value === undefined ? "" : JSON.stringify(value));
		};

		const resourceDocument = `${origin}/.well-known/oauth-protected-resource/mcp`;
		const resource = {
			resource: `${origin}/mcp`,
			resource_name: "Practice server",
			authorization_servers: [origin],
			bearer_methods_supported: ["header"],
			scopes_supported: websConnect.scopes,
			...tamper.resource,
		};
		switch (url.pathname) {
			case "/.well-known/oauth-protected-resource/mcp":
				return reply(200, resource);
			case "/.well-known/oauth-authorization-server":
				return reply(200, {
					issuer: origin,
					authorization_endpoint: `${origin}/mcp/authorize`,
					token_endpoint: `${origin}/mcp/token`,
					registration_endpoint: `${origin}/mcp/register`,
					response_types_supported: ["code"],
					grant_types_supported: ["authorization_code", "refresh_token"],
					code_challenge_methods_supported: ["S256"],
					token_endpoint_auth_methods_supported: ["none"],
					scopes_supported: websConnect.scopes,
					...tamper.authServer,
				});
			case "/mcp/register": {
				const wanted = JSON.parse(body) as { client_name?: string; redirect_uris?: string[] };
				return reply(201, {
					client_id: `client-${randomUUID()}`,
					client_name: wanted.client_name,
					redirect_uris: wanted.redirect_uris,
					grant_types: ["authorization_code", "refresh_token"],
					response_types: ["code"],
					token_endpoint_auth_method: "none",
				});
			}
			case "/mcp/authorize": {
				const ask = url.searchParams;
				const redirect = ask.get("redirect_uri") ?? "";
				if (ask.get("code_challenge_method") !== "S256" || !ask.get("code_challenge") || !isLoopback(redirect)) {
					return reply(400, { error: "invalid_request" });
				}
				const code = randomUUID();
				codes.set(code, { challenge: ask.get("code_challenge") ?? "", redirect });
				const back = new URL(redirect);
				back.searchParams.set("code", code);
				if (ask.get("state")) back.searchParams.set("state", ask.get("state") ?? "");
				response.writeHead(302, { location: back.href });
				return response.end();
			}
			case "/mcp/token": {
				const form = new URLSearchParams(body);
				if (form.get("grant_type") === "refresh_token") {
					const old = refresh.get(form.get("refresh_token") ?? "");
					refresh.delete(form.get("refresh_token") ?? "");
					return old && behaviour.refresh ? reply(200, issue(old)) : reply(400, { error: "invalid_grant" });
				}
				const code = codes.get(form.get("code") ?? "");
				codes.delete(form.get("code") ?? "");
				const proof = createHash("sha256").update(form.get("code_verifier") ?? "").digest("base64url");
				return code && code.challenge === proof ? reply(200, issue()) : reply(400, { error: "invalid_grant" });
			}
			case "/mcp":
				break;
			default:
				return reply(404, { error: "not_found" });
		}

		if (tamper.redirectTo) {
			response.writeHead(307, { location: tamper.redirectTo });
			return response.end();
		}
		if (request.method === "GET") return reply(200, resource);
		if (request.method !== "POST") return reply(405, { error: "method_not_allowed" });
		if (!signedIn) {
			const challenge = tamper.challenge === undefined ? `Bearer resource_metadata="${resourceDocument}"` : tamper.challenge;
			return reply(401, { error: bearer ? "invalid_token" : "unauthorized" }, challenge === null ? {} : { "www-authenticate": challenge });
		}
		const answer = (result: unknown) => reply(200, { jsonrpc: "2.0", id: rpc?.id, result });
		switch (rpc?.method) {
			case "initialize":
				return answer({
					protocolVersion: websConnect.protocolVersion,
					capabilities: { tools: {} },
					serverInfo: { name: "practice", version: "1.0.0" },
				});
			case "ping":
				return answer({});
			case "tools/list": {
				// Like the service, it lists only the tools that this sign-in allows.
				const tools = websConnect.tools
					.filter((tool) => tool.scopes.some((scope) => scopes.includes(scope)))
					.map(({ scopes: _scopes, ...tool }) => tool);
				return answer({ tools: tamper.tools ? tamper.tools(websConnect.tools) : tools });
			}
			case "tools/call":
				if (behaviour.refusal) {
					const { message, code } = behaviour.refusal;
					return reply(200, { jsonrpc: "2.0", id: rpc.id, error: { code: -32000, message, data: { code } } });
				}
				return answer({ content: [{ type: "text", text: JSON.stringify({ practice: true, tool: rpc.params?.name, status: "ready" }) }] });
			default:
				if (rpc?.method?.startsWith("notifications/")) return reply(202);
				return reply(200, { jsonrpc: "2.0", id: rpc?.id, error: { code: -32601, message: "Unknown method" } });
		}
	});

	await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
	origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
	return {
		url: `${origin}/mcp`,
		origin,
		log,
		token: issue().access_token,
		behaviour,
		expire: () => access.clear(),
		revoke: () => (access.clear(), refresh.clear()),
		close: () =>
			new Promise((resolve) => {
				server.close(() => resolve());
				server.closeAllConnections();
			}),
	};
}

async function readBody(request: IncomingMessage): Promise<string> {
	let body = "";
	for await (const chunk of request) body += chunk;
	return body;
}

type Rpc = { id?: unknown; method?: string; params?: { name?: string; clientInfo?: unknown } };

function parse(body: string): Rpc | undefined {
	try {
		return JSON.parse(body) as Rpc;
	} catch {
		return undefined;
	}
}

const isLoopback = (url: string) => URL.canParse(url) && ["127.0.0.1", "localhost", "[::1]"].includes(new URL(url).hostname);
