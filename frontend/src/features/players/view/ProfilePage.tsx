import { Card } from "@heroui/react";
import { useState } from "react";
import { ButtonLink } from "#/components/AppLink";
import { DataTable } from "#/components/DataTable";
import { PageHeader, Section } from "#/components/Page";
import { SelectField } from "#/components/SelectField";
import { useMe } from "#/features/auth/hooks";
import { couponColumns } from "#/features/coupons/components/couponColumns";
import { useCoupons } from "#/features/coupons/hooks";
import {
	DATE_RANGE_OPTIONS,
	type DateRange,
	PAGE_SIZE,
	toFrom,
} from "#/features/filters";
import { useGameTypes } from "#/features/games/hooks";
import { formatDate } from "#/lib/format";

export function ProfilePage() {
	const me = useMe();
	const gameTypes = useGameTypes();
	const [gameTypeId, setGameTypeId] = useState("all");
	const [range, setRange] = useState<DateRange>("all");
	const [offset, setOffset] = useState(0);
	const coupons = useCoupons({
		gameTypeId: gameTypeId === "all" ? undefined : gameTypeId,
		from: toFrom(range),
		limit: PAGE_SIZE,
		offset,
	});

	const gameTypeOptions = [
		{ value: "all", label: "Wszystkie gry" },
		...(gameTypes.data ?? []).map((gt) => ({ value: gt.id, label: gt.name })),
	];

	return (
		<>
			<PageHeader
				title="Mój profil"
				actions={
					me.data && (
						<ButtonLink
							to="/players/$userId"
							params={{ userId: me.data.id }}
							variant="outline"
						>
							Zobacz profil publiczny
						</ButtonLink>
					)
				}
			/>
			<Card className="mb-10">
				<Card.Content>
					<dl className="grid gap-4 sm:grid-cols-3">
						<Detail label="Nazwa użytkownika" value={me.data?.username} />
						<Detail label="E-mail" value={me.data?.email} />
						<Detail
							label="Konto od"
							value={me.data ? formatDate(me.data.created_at) : undefined}
						/>
					</dl>
				</Card.Content>
			</Card>

			<Section
				title="Historia kuponów"
				actions={
					<div className="flex flex-wrap gap-3">
						<SelectField
							label="Gra"
							options={gameTypeOptions}
							value={gameTypeId}
							onChange={(v) => {
								setGameTypeId(v);
								setOffset(0);
							}}
						/>
						<SelectField
							label="Data"
							options={DATE_RANGE_OPTIONS}
							value={range}
							onChange={(v) => {
								setRange(v);
								setOffset(0);
							}}
						/>
					</div>
				}
			>
				<DataTable
					ariaLabel="Historia kuponów"
					columns={couponColumns}
					rows={coupons.data?.items}
					getRowId={(c) => c.id}
					isLoading={coupons.isLoading}
					emptyText="Brak kuponów dla tych filtrów."
					pagination={{
						limit: PAGE_SIZE,
						offset,
						total: coupons.data?.total ?? 0,
						onOffsetChange: setOffset,
					}}
				/>
			</Section>
		</>
	);
}

function Detail({
	label,
	value,
}: {
	label: string;
	value: string | undefined;
}) {
	return (
		<div>
			<dt className="text-sm text-muted">{label}</dt>
			<dd className="font-medium">{value ?? "…"}</dd>
		</div>
	);
}
