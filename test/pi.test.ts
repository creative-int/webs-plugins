import assert from "node:assert/strict";
import { mock, test } from "node:test";
import webu from "../extensions/index.ts";

/** A stand-in for Pi that refuses every call it does not know. */
function strictPi(calls: Record<string, (...args: never[]) => void>) {
	return new Proxy(calls, {
		get(target, name) {
			if (name in target) return target[name as string];
			if (name === "registerMcpServer") return undefined;
			throw new Error(`the extension used pi.${String(name)}`);
		},
	});
}

test("the extension registers one server with Pi and does nothing else", () => {
	const registered: unknown[] = [];
	webu(strictPi({ registerMcpServer: (...args) => void registered.push(args) }));
	assert.deepEqual(registered, [
		["webs", { url: "https://webs.creative-int.com/mcp", description: "Webu: saved web pages and research, with citations" }],
	]);
});

test("on a Pi without server support, the extension says which version it needs", () => {
	const error = mock.method(console, "error", () => {});
	webu(strictPi({}));
	assert.equal(error.mock.callCount(), 1);
	assert.match(String(error.mock.calls[0]?.arguments[0]), /Pi 0\.99\.0 or later/);
	error.mock.restore();
});
