/**
 * A stand-in for a language model, in Anthropic's and OpenAI's wire formats.
 * It asks for one tool call, then says "done". It lets a proof run a client's
 * whole loop without a model, a key or a cost, and shows what the client told
 * the model.
 */
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

/** The call to make. `tool` is matched against the end of the name the client uses. */
export type Call = { tool: string; input?: object };

export type PracticeModel = {
	origin: string;
	call: Call;
	/** Names of the tools the client offered in its last request. */
	tools(): string[];
	/** Everything the client sent, newest last. */
	requests: string[];
	close(): void;
};

type OfferedTool = { name?: string; type?: string; tools?: OfferedTool[] };
type Body = { model?: string; tools?: OfferedTool[]; messages?: unknown[]; input?: Array<{ type?: string }> };

export async function startPracticeModel(first: Call): Promise<PracticeModel> {
	const requests: string[] = [];
	let offered: Array<{ name: string; namespace?: string }> = [];

	const server = createServer(async (request, response) => {
		let text = "";
		for await (const chunk of request) text += chunk;
		if (request.method !== "POST") {
			response.writeHead(200, { "content-type": "application/json" });
			return response.end('{"models":[],"data":[]}');
		}
		const body = JSON.parse(text || "{}") as Body;
		const tools = (body.tools ?? []).flatMap((tool) =>
			tool.tools ? tool.tools.map((inner) => ({ name: inner.name ?? "", namespace: tool.name ?? "" })) : [{ name: tool.name ?? tool.type ?? "" }],
		);
		if (tools.length > 0) {
			requests.push(text);
			offered = tools;
		}
		response.writeHead(200, { "content-type": "text/event-stream" });
		const send = (type: string, data: object) => response.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
		const wanted = tools.find((tool) => tool.name.endsWith(model.call.tool));
		if (body.input) answerOpenAi(body, wanted, send);
		else answerAnthropic(body, wanted, send);
		response.end();
	});

	function answerAnthropic(body: Body, wanted: { name: string } | undefined, send: (type: string, data: object) => void) {
		const asks = wanted && !JSON.stringify(body.messages ?? []).includes('"tool_result"');
		send("message_start", {
			message: { id: "m1", type: "message", role: "assistant", model: body.model, content: [], stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } },
		});
		if (asks) {
			send("content_block_start", { index: 0, content_block: { type: "tool_use", id: "toolu_1", name: wanted.name, input: {} } });
			send("content_block_delta", { index: 0, delta: { type: "input_json_delta", partial_json: JSON.stringify(model.call.input ?? {}) } });
		} else {
			send("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
			send("content_block_delta", { index: 0, delta: { type: "text_delta", text: "done" } });
		}
		send("content_block_stop", { index: 0 });
		send("message_delta", { delta: { stop_reason: asks ? "tool_use" : "end_turn" }, usage: { output_tokens: 1 } });
		send("message_stop", {});
	}

	function answerOpenAi(body: Body, wanted: { name: string; namespace?: string } | undefined, send: (type: string, data: object) => void) {
		const asks = wanted && !(body.input?.at(-1)?.type ?? "").endsWith("output");
		const item = asks
			? {
					type: "function_call",
					id: "f1",
					call_id: "c1",
					name: wanted.name,
					...(wanted.namespace && { namespace: wanted.namespace }),
					arguments: JSON.stringify(model.call.input ?? {}),
				}
			: { type: "message", id: "m1", role: "assistant", content: [{ type: "output_text", text: "done" }] };
		send("response.created", { response: { id: "r1" } });
		send("response.output_item.done", { output_index: 0, item });
		send("response.completed", { response: { id: "r1", output: [item], usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } } });
	}

	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const model: PracticeModel = {
		origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
		call: first,
		tools: () => offered.map((tool) => (tool.namespace ? `${tool.namespace}/${tool.name}` : tool.name)),
		requests,
		close: () => {
			server.closeAllConnections();
			server.close();
		},
	};
	return model;
}
