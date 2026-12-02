import { describe, expect, it } from "vitest";
import { validateRegister } from "#/features/auth/validation";

describe("validateRegister", () => {
	it("accepts valid input", () => {
		const expected = {};

		const result = validateRegister({
			email: "ola@example.com",
			username: "ola_99",
			password: "longenough",
		});

		expect(result).toEqual(expected);
	});

	it("rejects a bad email, a username with symbols and a short password", () => {
		const expected = {
			email: "Podaj poprawny adres e-mail.",
			username: "Używaj tylko liter, cyfr i znaku _.",
			password: "Hasło musi mieć co najmniej 8 znaków.",
		};

		const result = validateRegister({
			email: "not-an-email",
			username: "ola-99!",
			password: "short",
		});

		expect(result).toEqual(expected);
	});
});
