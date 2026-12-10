import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, buildUrl, http } from "#/api/http";
import { clearSession, setSession } from "#/api/session";
import { ApiError } from "#/api/types";

const fetchMock = vi.fn<typeof fetch>();

function lastRequest() {
	const [url, init] = fetchMock.mock.calls.at(-1) ?? [];
	return {
		url,
		init: init as RequestInit,
		headers: init?.headers as Record<string, string>,
	};
}

function json(body: unknown, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

beforeEach(() => {
	fetchMock.mockReset();
	vi.stubGlobal("fetch", fetchMock);
	clearSession();
});

afterEach(() => {
	vi.unstubAllGlobals();
	clearSession();
});

describe("buildUrl", () => {
	it("prefixes /api and leaves out empty query values", () => {
		expect(buildUrl("/wallet/v1/leaderboard")).toBe(
			"/api/wallet/v1/leaderboard",
		);
		expect(
			buildUrl("/wallet/v1/wallets/me/transactions", {
				limit: 20,
				offset: 0,
				type: undefined,
				from: null,
				active: true,
			}),
		).toBe(
			"/api/wallet/v1/wallets/me/transactions?limit=20&offset=0&active=true",
		);
	});

	it("repeats a key for array values", () => {
		expect(buildUrl("/x", { id: ["a", "b", undefined] })).toBe(
			"/api/x?id=a&id=b",
		);
	});
});

describe("http", () => {
	it("GETs JSON without an Authorization header for guests", async () => {
		fetchMock.mockResolvedValue(json({ balance: 100 }));

		await expect(api.get("/wallet/v1/wallets/me")).resolves.toEqual({
			balance: 100,
		});

		const { url, init, headers } = lastRequest();
		expect(url).toBe("/api/wallet/v1/wallets/me");
		expect(init.method).toBe("GET");
		expect(init.body).toBeUndefined();
		expect(headers.Accept).toBe("application/json");
		expect(headers.Authorization).toBeUndefined();
		expect(headers["Content-Type"]).toBeUndefined();
	});

	it("attaches the stored access token as a bearer token", async () => {
		setSession({ role: "player", userId: "u1", accessToken: "jwt-123" });
		fetchMock.mockResolvedValue(json({}));

		await api.get("/wallet/v1/wallets/me");

		expect(lastRequest().headers.Authorization).toBe("Bearer jwt-123");
	});

	it("sends a JSON body with POST", async () => {
		fetchMock.mockResolvedValue(json({ id: "c1" }, 201));

		await expect(
			api.post("/betting/v1/coupons", { game_id: "g1", numbers: [1, 2, 3] }),
		).resolves.toEqual({ id: "c1" });

		const { init, headers } = lastRequest();
		expect(init.method).toBe("POST");
		expect(init.body).toBe('{"game_id":"g1","numbers":[1,2,3]}');
		expect(headers["Content-Type"]).toBe("application/json");
	});

	it("returns undefined for an empty body", async () => {
		fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

		await expect(api.delete("/auth/v1/users/u1")).resolves.toBeUndefined();
		expect(lastRequest().init.method).toBe("DELETE");
	});

	it("passes the abort signal on", async () => {
		const controller = new AbortController();
		fetchMock.mockResolvedValue(json([]));

		await http("/lotto/v1/games", { signal: controller.signal });

		expect(lastRequest().init.signal).toBe(controller.signal);
	});

	it("throws ApiError with the service's detail", async () => {
		fetchMock.mockResolvedValue(json({ detail: "Game not found" }, 404));

		const error = await api.get("/lotto/v1/games/x").catch((e: unknown) => e);

		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({ status: 404, message: "Game not found" });
	});

	it("joins validation messages from a 422", async () => {
		fetchMock.mockResolvedValue(
			json(
				{
					detail: [
						{ msg: "Field required" },
						{ msg: "Input should be a valid integer" },
					],
				},
				422,
			),
		);

		await expect(api.post("/lotto/v1/games", {})).rejects.toMatchObject({
			status: 422,
			message: "Field required; Input should be a valid integer",
		});
	});

	it("falls back to the status when the body is not JSON", async () => {
		fetchMock.mockResolvedValue(
			new Response("<html>Bad Gateway</html>", {
				status: 502,
				statusText: "Bad Gateway",
			}),
		);

		await expect(api.get("/wallet/v1/leaderboard")).rejects.toMatchObject({
			status: 502,
			message: "502 Bad Gateway",
		});
	});
});
