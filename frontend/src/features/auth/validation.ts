// Client-side rules from POL-24. The backend checks them again.

export const USERNAME_PATTERN = /^[A-Za-z0-9_]+$/;
export const MIN_PASSWORD_LENGTH = 8;

export interface RegisterErrors {
	email?: string;
	username?: string;
	password?: string;
}

export function validateRegister(input: {
	email: string;
	username: string;
	password: string;
}): RegisterErrors {
	const errors: RegisterErrors = {};
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
		errors.email = "Podaj poprawny adres e-mail.";
	}
	if (input.username.length < 3) {
		errors.username = "Nazwa użytkownika musi mieć co najmniej 3 znaki.";
	} else if (!USERNAME_PATTERN.test(input.username)) {
		errors.username = "Używaj tylko liter, cyfr i znaku _.";
	}
	if (input.password.length < MIN_PASSWORD_LENGTH) {
		errors.password = `Hasło musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków.`;
	}
	return errors;
}
