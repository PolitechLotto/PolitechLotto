import { ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { getDemoUserIds } from "#/api/auth";
import { type SessionRole, setSession, useSession } from "#/api/session";

const ROLES: readonly SessionRole[] = ["guest", "player", "admin"];

export function Footer() {
	return (
		<footer className="mt-16 border-t border-border">
			<div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm text-muted">
				<p>© {new Date().getFullYear()} PolitechLotto</p>
				<MockSessionSwitcher />
			</div>
		</footer>
	);
}

/**
 * Mockup-only: switches the mocked session between guest, the seeded player and the seeded admin.
 * Remove when real auth lands (POL-62).
 */
function MockSessionSwitcher() {
	const session = useSession();
	const router = useRouter();
	const navigate = useNavigate();

	const switchTo = async (role: SessionRole) => {
		const ids = await getDemoUserIds();
		setSession({ role, userId: role === "guest" ? null : ids[role] });
		await router.invalidate();
		await navigate({
			to:
				role === "player"
					? "/dashboard"
					: role === "admin"
						? "/admin/games"
						: "/",
		});
	};

	return (
		<div className="flex items-center gap-2">
			<span className="text-xs uppercase tracking-wide">Sesja testowa</span>
			<ToggleButtonGroup
				size="sm"
				selectionMode="single"
				disallowEmptySelection
				selectedKeys={[session.role]}
				onSelectionChange={(keys) => {
					const role = ROLES.find((r) => keys.has(r));
					if (role && role !== session.role) void switchTo(role);
				}}
				aria-label="Rola w sesji testowej"
			>
				<ToggleButton id="guest">Gość</ToggleButton>
				<ToggleButton id="player">Gracz</ToggleButton>
				<ToggleButton id="admin">Administrator</ToggleButton>
			</ToggleButtonGroup>
		</div>
	);
}
