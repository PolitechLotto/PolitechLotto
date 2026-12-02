import { describe, expect, it } from "vitest";
import { shiftDates } from "#/api/mockDb";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

describe("shiftDates", () => {
	it("moves timestamps and dates by the offset and leaves other values alone", () => {
		const input = {
			scheduled_at: "2026-12-01T12:00:00.000Z",
			day: "2026-11-30",
			name: "Quick 3 #101",
			numbers: [1, 2, 3],
			finished_at: null,
			nested: [{ created_at: "2026-12-01T00:00:00.000Z" }],
		};
		const expected = {
			scheduled_at: "2026-12-03T13:00:00.000Z",
			day: "2026-12-02",
			name: "Quick 3 #101",
			numbers: [1, 2, 3],
			finished_at: null,
			nested: [{ created_at: "2026-12-03T01:00:00.000Z" }],
		};

		const result = shiftDates(input, 2 * DAY + HOUR);

		expect(result).toEqual(expected);
	});
});
