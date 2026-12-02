import { Button, Chip, Dropdown, Label } from "@heroui/react";
import {
	Link,
	type LinkProps,
	useNavigate,
	useRouter,
} from "@tanstack/react-router";
import { revokeToken } from "#/api/auth";
import { type SessionRole, useSession } from "#/api/session";
import { useMe } from "#/features/auth/hooks";
import { useMyWallet } from "#/features/wallet/hooks";
import { formatPoints } from "#/lib/format";
import { setTheme, useTheme } from "#/lib/theme";
import { ButtonLink } from "./AppLink";
import { Avatar } from "./Avatar";

// Typed against the route tree: a misspelt or removed path fails the typecheck.
const LINKS = {
	guest: [
		{ to: "/", label: "Gry" },
		{ to: "/leaderboard", label: "Ranking" },
	],
	player: [
		{ to: "/dashboard", label: "Pulpit" },
		{ to: "/leaderboard", label: "Ranking" },
		{ to: "/wallet", label: "Portfel" },
		{ to: "/profile", label: "Profil" },
	],
	admin: [
		{ to: "/admin/games", label: "Gry" },
		{ to: "/admin/players", label: "Gracze" },
		{ to: "/admin/statistics", label: "Statystyki" },
		{ to: "/leaderboard", label: "Ranking" },
	],
} as const satisfies Record<
	SessionRole,
	ReadonlyArray<{ to: LinkProps["to"]; label: string }>
>;

type NavLink = (typeof LINKS)[SessionRole][number];

const HOME = {
	guest: "/",
	player: "/dashboard",
	admin: "/admin/games",
} as const satisfies Record<SessionRole, LinkProps["to"]>;

export function Navbar() {
	const session = useSession();

	return (
		<header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur">
			<nav
				className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4"
				aria-label="Główna nawigacja"
			>
				<Link
					to={HOME[session.role]}
					className="flex items-center gap-2 text-lg font-bold"
				>
					<img src="/logo.svg" alt="" className="size-8" />
					PolitechLotto
				</Link>
				<ul className="hidden items-center gap-1 md:flex">
					{LINKS[session.role].map((link) => (
						<li key={link.to}>
							<NavItem link={link} />
						</li>
					))}
				</ul>
				<div className="ms-auto flex items-center gap-2">
					{session.role === "player" && <WalletBalance />}
					{session.role === "admin" && (
						<Chip size="sm" variant="soft" color="warning">
							Administrator
						</Chip>
					)}
					<ThemeToggle />
					{session.role === "guest" ? (
						<>
							<ButtonLink
								to="/login"
								variant="ghost"
								size="sm"
								className="hidden sm:inline-flex"
							>
								Zaloguj się
							</ButtonLink>
							<ButtonLink to="/register" size="sm">
								Załóż konto
							</ButtonLink>
						</>
					) : (
						<UserMenu role={session.role} />
					)}
				</div>
			</nav>
			<ul className="flex gap-1 overflow-x-auto px-4 pb-2 md:hidden">
				{LINKS[session.role].map((link) => (
					<li key={link.to}>
						<NavItem link={link} />
					</li>
				))}
			</ul>
		</header>
	);
}

function NavItem({ link }: { link: NavLink }) {
	return (
		<Link
			to={link.to}
			activeOptions={{ exact: link.to === "/" }}
			className="block whitespace-nowrap rounded-lg px-3 py-2 text-sm text-muted hover:text-foreground data-[status=active]:bg-default data-[status=active]:text-foreground"
		>
			{link.label}
		</Link>
	);
}

/** The logged-in user's avatar, opening a HeroUI Dropdown with account actions. */
function UserMenu({ role }: { role: SessionRole }) {
	const me = useMe();
	const router = useRouter();
	const navigate = useNavigate();
	const username = me.data?.username ?? "";

	const logout = async () => {
		await revokeToken(); // POST /token:revoke
		await router.invalidate();
		await navigate({ to: "/" });
	};

	return (
		<Dropdown>
			<Button
				isIconOnly
				variant="ghost"
				className="rounded-full"
				aria-label="Menu konta"
			>
				<Avatar username={username || "?"} size="sm" />
			</Button>
			<Dropdown.Popover placement="bottom end">
				<Dropdown.Menu
					aria-label="Konto"
					onAction={(key) => {
						if (key === "logout") void logout();
					}}
				>
					<Dropdown.Section>
						<Dropdown.Item id="header" isDisabled textValue={username}>
							<div className="flex flex-col">
								<Label className="font-semibold">{username}</Label>
								<span className="text-xs text-muted">
									{role === "admin" ? "Administrator" : "Gracz"}
								</span>
							</div>
						</Dropdown.Item>
					</Dropdown.Section>
					{role === "player" ? (
						<Dropdown.Section>
							{/* Items with href are real links (cmd+click works); the hrefs come from the typed router. */}
							<Dropdown.Item
								id="profile"
								href={router.buildLocation({ to: "/profile" }).href}
								textValue="Mój profil"
							>
								<Label>Mój profil</Label>
							</Dropdown.Item>
							<Dropdown.Item
								id="public-profile"
								href={
									router.buildLocation({
										to: "/players/$userId",
										params: { userId: me.data?.id ?? "" },
									}).href
								}
								textValue="Profil publiczny"
							>
								<Label>Profil publiczny</Label>
							</Dropdown.Item>
							<Dropdown.Item
								id="wallet"
								href={router.buildLocation({ to: "/wallet" }).href}
								textValue="Portfel"
							>
								<Label>Portfel</Label>
							</Dropdown.Item>
						</Dropdown.Section>
					) : null}
					<Dropdown.Section>
						<Dropdown.Item id="logout" variant="danger" textValue="Wyloguj się">
							<Label>Wyloguj się</Label>
						</Dropdown.Item>
					</Dropdown.Section>
				</Dropdown.Menu>
			</Dropdown.Popover>
		</Dropdown>
	);
}

function WalletBalance() {
	const { data } = useMyWallet();
	return (
		<Link to="/wallet" aria-label="Stan portfela">
			<Chip
				variant="soft"
				color="accent"
				className="font-semibold tabular-nums"
			>
				{data ? formatPoints(data.balance) : "…"}
			</Chip>
		</Link>
	);
}

function ThemeToggle() {
	const theme = useTheme();
	const next = theme === "dark" ? "light" : "dark";
	return (
		<Button
			isIconOnly
			variant="ghost"
			size="sm"
			aria-label={next === "dark" ? "Włącz tryb ciemny" : "Włącz tryb jasny"}
			onPress={() => setTheme(next)}
		>
			{theme === "dark" ? (
				<svg
					viewBox="0 0 24 24"
					className="size-5"
					fill="none"
					stroke="currentColor"
					strokeWidth="2"
					aria-hidden="true"
				>
					<circle cx="12" cy="12" r="4" />
					<path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
				</svg>
			) : (
				<svg
					viewBox="0 0 24 24"
					className="size-5"
					fill="none"
					stroke="currentColor"
					strokeWidth="2"
					aria-hidden="true"
				>
					<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
				</svg>
			)}
		</Button>
	);
}
