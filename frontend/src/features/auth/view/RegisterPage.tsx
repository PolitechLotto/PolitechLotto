import { Form } from "@heroui/react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { login, register } from "#/api/auth";
import { AppButton } from "#/components/AppButton";
import { AppLink } from "#/components/AppLink";
import { Feedback, TextInput } from "#/components/FormFields";
import { AuthCard } from "#/features/auth/components/AuthCard";
import { validateRegister } from "#/features/auth/validation";

export function RegisterPage() {
	const navigate = useNavigate();
	const router = useRouter();
	const [form, setForm] = useState({ email: "", username: "", password: "" });
	const [touched, setTouched] = useState(false);
	const errors = touched ? validateRegister(form) : {};

	const mutation = useMutation({
		// POST /users does not log in, so the new player logs in with POST /token.
		mutationFn: async () => {
			await register(form);
			await login({ username: form.username, password: form.password });
		},
		onSuccess: async () => {
			await router.invalidate();
			await navigate({ to: "/dashboard" });
		},
	});

	const set = (key: keyof typeof form) => (value: string) =>
		setForm((f) => ({ ...f, [key]: value }));

	return (
		<AuthCard
			title="Załóż konto"
			description="Na start dostajesz 1000 punktów."
			footer={
				<p>
					Masz już konto?{" "}
					<AppLink to="/login" className="font-medium">
						Zaloguj się
					</AppLink>
				</p>
			}
		>
			<Form
				className="flex flex-col gap-4"
				onSubmit={(e) => {
					e.preventDefault();
					setTouched(true);
					if (Object.keys(validateRegister(form)).length === 0)
						mutation.mutate();
				}}
			>
				{mutation.error && (
					<Feedback status="danger" title={mutation.error.message} />
				)}
				<TextInput
					label="E-mail"
					name="email"
					type="email"
					value={form.email}
					onChange={set("email")}
					autoComplete="email"
					error={errors.email}
				/>
				<TextInput
					label="Nazwa użytkownika"
					name="username"
					value={form.username}
					onChange={set("username")}
					autoComplete="username"
					description="Tylko litery, cyfry i znak _."
					error={errors.username}
				/>
				<TextInput
					label="Hasło"
					name="password"
					type="password"
					value={form.password}
					onChange={set("password")}
					autoComplete="new-password"
					description="Co najmniej 8 znaków."
					error={errors.password}
				/>
				<AppButton type="submit" fullWidth isLoading={mutation.isPending}>
					Załóż konto
				</AppButton>
				<Feedback status="accent" title="Wersja demonstracyjna">
					Wpisz nazwę <strong>kasia_k</strong>, aby zobaczyć błąd „nazwa
					zajęta”.
				</Feedback>
			</Form>
		</AuthCard>
	);
}
