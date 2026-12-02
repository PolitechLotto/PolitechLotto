import { Form } from "@heroui/react";
import { useMutation } from "@tanstack/react-query";
import { getRouteApi, useNavigate, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { DEMO_PASSWORD_HINT, getMe, login } from "#/api/auth";
import { AppButton } from "#/components/AppButton";
import { AppLink } from "#/components/AppLink";
import { Feedback, TextInput } from "#/components/FormFields";
import { AuthCard } from "#/features/auth/components/AuthCard";
import { MIN_PASSWORD_LENGTH } from "#/features/auth/validation";

const routeApi = getRouteApi("/login");

export function LoginPage() {
	const { redirect: redirectTo } = routeApi.useSearch();
	const navigate = useNavigate();
	const router = useRouter();
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const [touched, setTouched] = useState(false);

	const mutation = useMutation({
		// POST /token, then GET /users/me to learn the role.
		mutationFn: async () => {
			await login({ username: username.trim(), password });
			return getMe();
		},
		onSuccess: async (user) => {
			await router.invalidate();
			if (redirectTo) {
				await router.history.push(redirectTo);
			} else {
				await navigate({
					to: user.role === "admin" ? "/admin/games" : "/dashboard",
				});
			}
		},
	});

	const passwordError =
		touched && password.length < MIN_PASSWORD_LENGTH
			? `Hasło musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków.`
			: null;
	const usernameError =
		touched && !username.trim() ? "Podaj nazwę użytkownika lub e-mail." : null;

	return (
		<AuthCard
			title="Zaloguj się"
			description="Witaj z powrotem. Twoje kupony czekają."
			footer={
				<p>
					Nie masz jeszcze konta?{" "}
					<AppLink to="/register" className="font-medium">
						Załóż konto
					</AppLink>
				</p>
			}
		>
			<Form
				className="flex flex-col gap-4"
				onSubmit={(e) => {
					e.preventDefault();
					setTouched(true);
					if (username.trim() && password.length >= MIN_PASSWORD_LENGTH)
						mutation.mutate();
				}}
			>
				{mutation.error && (
					<Feedback status="danger" title={mutation.error.message} />
				)}
				<TextInput
					label="Nazwa użytkownika lub e-mail"
					name="username"
					value={username}
					onChange={setUsername}
					autoComplete="username"
					error={usernameError}
				/>
				<TextInput
					label="Hasło"
					name="password"
					type="password"
					value={password}
					onChange={setPassword}
					autoComplete="current-password"
					error={passwordError}
				/>
				<AppButton type="submit" fullWidth isLoading={mutation.isPending}>
					Zaloguj się
				</AppButton>
				<Feedback status="accent" title="Wersja demonstracyjna">
					Zaloguj się jako <strong>demo_player</strong> lub{" "}
					<strong>admin</strong> {DEMO_PASSWORD_HINT}.
				</Feedback>
			</Form>
		</AuthCard>
	);
}
