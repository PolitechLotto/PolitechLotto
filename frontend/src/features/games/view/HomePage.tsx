import { useSession } from "#/api/session";
import { ButtonLink } from "#/components/AppLink";
import { GameList } from "#/components/GameList";
import { Section } from "#/components/Page";
import { ResultsTable } from "#/features/games/components/ResultsTable";
import { useUpcomingGames } from "#/features/games/hooks";

/** Landing page, following the "Desktop - Landing" wireframe: logo, headline, recent results. */
export function HomePage() {
	const session = useSession();
	const upcoming = useUpcomingGames();

	return (
		<>
			<section className="mb-12 flex flex-col items-center py-8 text-center md:py-12">
				<img src="/logo.svg" alt="" className="size-32 md:size-48" />
				<h1 className="mt-6 max-w-3xl text-5xl font-bold tracking-tight md:text-7xl">
					Dołącz do gry z PolitechLotto!
				</h1>
				<p className="mt-4 max-w-xl text-lg text-muted">
					Na start dostajesz 1000 punktów. Każde losowanie jest ucziwe - hash
					seedu jest publikowany przed każdym losowaniem.
				</p>
				<div className="mt-6 flex flex-wrap justify-center gap-3">
					{session.role === "guest" ? (
						<ButtonLink to="/register" size="lg">
							Załóż konto i odbierz 1000 pkt
						</ButtonLink>
					) : (
						<ButtonLink to="/dashboard" size="lg">
							Przejdź do pulpitu
						</ButtonLink>
					)}
					<ButtonLink to="/leaderboard" size="lg" variant="outline">
						Zobacz ranking
					</ButtonLink>
				</div>
			</section>

			<Section title="Ostatnie wyniki">
				<ResultsTable limit={10} />
			</Section>

			<Section title="Nadchodzące losowania">
				<GameList
					games={upcoming.data}
					isLoading={upcoming.isLoading}
					emptyText="Obecnie nie ma zaplanowanych losowań."
				/>
			</Section>
		</>
	);
}
