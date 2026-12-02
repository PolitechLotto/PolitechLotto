import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { NumberPicker } from "#/components/NumberPicker";

describe("NumberPicker", () => {
	it("adds a clicked number to the picked numbers", async () => {
		const onChange = vi.fn();
		render(
			<NumberPicker
				pickCount={3}
				poolSize={10}
				value={{ numbers: [2], isQuickPick: false }}
				onChange={onChange}
			/>,
		);
		const expected = { numbers: [2, 7], isQuickPick: false };

		await userEvent.click(screen.getByRole("button", { name: "Liczba 7" }));

		expect(onChange).toHaveBeenCalledWith(expected);
	});

	it("disables unpicked numbers once enough numbers are picked", () => {
		render(
			<NumberPicker
				pickCount={2}
				poolSize={10}
				value={{ numbers: [1, 2], isQuickPick: false }}
				onChange={vi.fn()}
			/>,
		);

		expect(screen.getByRole("button", { name: "Liczba 3" })).toBeDisabled();
	});

	it("switches to quick pick without choosing numbers itself", async () => {
		const onChange = vi.fn();
		render(
			<NumberPicker
				pickCount={3}
				poolSize={10}
				value={{ numbers: [], isQuickPick: false }}
				onChange={onChange}
			/>,
		);
		const expected = { numbers: [], isQuickPick: true };

		await userEvent.click(
			screen.getByRole("button", { name: "Chybił trafił" }),
		);

		expect(onChange).toHaveBeenCalledWith(expected);
	});
});
