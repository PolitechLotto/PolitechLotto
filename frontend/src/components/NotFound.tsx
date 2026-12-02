import { ButtonLink } from "./AppLink";

export function NotFound() {
	return (
		<div className="py-24 text-center">
			<h1 className="text-3xl font-bold">Nie znaleziono strony</h1>
			<p className="mt-2 text-muted">Ta strona nie istnieje.</p>
			<ButtonLink to="/" className="mt-6">
				Wróć na stronę główną
			</ButtonLink>
		</div>
	);
}
