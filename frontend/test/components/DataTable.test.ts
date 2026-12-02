import { describe, expect, it } from "vitest";
import { pageNumbers } from "#/components/DataTable";

describe("pageNumbers", () => {
	it("shows the first, last and neighbouring pages with gaps between", () => {
		const expected = [1, null, 4, 5, 6, null, 12];

		const result = pageNumbers(5, 12);

		expect(result).toEqual(expected);
	});
});
