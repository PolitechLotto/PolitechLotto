import { EmptyState, Pagination, Spinner, Table } from "@heroui/react";
import { type ReactNode, useMemo, useState } from "react";
import type { SortDescriptor } from "react-aria-components";

export interface Column<T> {
	key: string;
	label: string;
	render: (row: T) => ReactNode;
	/** When set, the column can be sorted by this value. */
	sortValue?: (row: T) => string | number;
	align?: "start" | "end";
	/** Defaults to the first column when no column sets it. */
	isRowHeader?: boolean;
}

/** Matches the API pagination: `limit` and `offset`, plus the `total` count. */
export interface PageState {
	limit: number;
	offset: number;
	total: number;
	onOffsetChange: (offset: number) => void;
}

export interface DataTableProps<T> {
	ariaLabel: string;
	columns: Column<T>[];
	rows: T[] | undefined;
	getRowId: (row: T) => string;
	isLoading?: boolean;
	emptyText?: string;
	pagination?: PageState;
	highlightRowId?: string | null;
	initialSort?: SortDescriptor;
}

export function DataTable<T>({
	ariaLabel,
	columns,
	rows,
	getRowId,
	isLoading = false,
	emptyText = "Nic tu jeszcze nie ma.",
	pagination,
	highlightRowId,
	initialSort,
}: DataTableProps<T>) {
	const [sort, setSort] = useState<SortDescriptor | undefined>(initialSort);

	const sorted = useMemo(() => {
		const list = rows ?? [];
		const column = columns.find((c) => c.key === sort?.column);
		if (!column?.sortValue || !sort) return list;
		const value = column.sortValue;
		const factor = sort.direction === "descending" ? -1 : 1;
		return [...list].sort((a, b) => {
			const va = value(a);
			const vb = value(b);
			return (va < vb ? -1 : va > vb ? 1 : 0) * factor;
		});
	}, [rows, columns, sort]);

	const items = sorted.map((row) => ({ id: getRowId(row), row }));
	const alignClass = (c: Column<T>) => (c.align === "end" ? "text-end" : "");
	// react-aria needs at least one row header column.
	const rowHeaderKey =
		columns.find((c) => c.isRowHeader)?.key ?? columns[0]?.key;

	return (
		<Table>
			<Table.ScrollContainer>
				<Table.Content
					aria-label={ariaLabel}
					sortDescriptor={sort}
					onSortChange={setSort}
				>
					<Table.Header columns={columns}>
						{(column) => (
							<Table.Column
								id={column.key}
								isRowHeader={column.key === rowHeaderKey || column.isRowHeader}
								allowsSorting={Boolean(column.sortValue)}
								className={alignClass(column)}
							>
								{({ sortDirection }) =>
									column.sortValue ? (
										<Table.SortableColumnHeader sortDirection={sortDirection}>
											{column.label}
										</Table.SortableColumnHeader>
									) : (
										column.label
									)
								}
							</Table.Column>
						)}
					</Table.Header>
					<Table.Body
						items={isLoading && !rows ? [] : items}
						dependencies={[columns, highlightRowId]}
						renderEmptyState={() =>
							isLoading ? (
								<div className="flex justify-center py-10">
									<Spinner size="md" />
								</div>
							) : (
								<EmptyState className="py-10 text-muted">
									{emptyText}
								</EmptyState>
							)
						}
					>
						{(item) => (
							<Table.Row
								id={item.id}
								columns={columns}
								className={
									item.id === highlightRowId
										? "bg-accent-soft font-semibold text-accent-soft-foreground"
										: undefined
								}
							>
								{(column) => (
									<Table.Cell className={alignClass(column)}>
										{column.render(item.row)}
									</Table.Cell>
								)}
							</Table.Row>
						)}
					</Table.Body>
				</Table.Content>
			</Table.ScrollContainer>
			{pagination && pagination.total > pagination.limit && (
				<Table.Footer>
					<PaginationControls {...pagination} />
				</Table.Footer>
			)}
		</Table>
	);
}

/** HeroUI Pagination for the API's limit/offset paging. */
function PaginationControls({
	limit,
	offset,
	total,
	onOffsetChange,
}: PageState) {
	const page = Math.floor(offset / limit) + 1;
	const pages = Math.max(1, Math.ceil(total / limit));
	const goTo = (p: number) => onOffsetChange((p - 1) * limit);
	return (
		<Pagination size="sm" className="w-full">
			<Pagination.Summary>
				{offset + 1}–{Math.min(offset + limit, total)} z {total}
			</Pagination.Summary>
			<Pagination.Content>
				<Pagination.Item>
					<Pagination.Previous
						isDisabled={page <= 1}
						onPress={() => goTo(page - 1)}
					>
						<Pagination.PreviousIcon />
						Poprzednia
					</Pagination.Previous>
				</Pagination.Item>
				{pageNumbers(page, pages).map((p, i) =>
					p === null ? (
						// biome-ignore lint/suspicious/noArrayIndexKey: ellipses have no identity
						<Pagination.Item key={`gap-${i}`}>
							<Pagination.Ellipsis />
						</Pagination.Item>
					) : (
						<Pagination.Item key={p}>
							<Pagination.Link
								isActive={p === page}
								aria-label={`Strona ${p}`}
								onPress={() => goTo(p)}
							>
								{p}
							</Pagination.Link>
						</Pagination.Item>
					),
				)}
				<Pagination.Item>
					<Pagination.Next
						isDisabled={page >= pages}
						onPress={() => goTo(page + 1)}
					>
						Następna
						<Pagination.NextIcon />
					</Pagination.Next>
				</Pagination.Item>
			</Pagination.Content>
		</Pagination>
	);
}

/** Page numbers to show, with `null` for a gap: 1 … 4 5 6 … 12. */
export function pageNumbers(page: number, pages: number): (number | null)[] {
	const shown = new Set([1, pages, page - 1, page, page + 1]);
	const result: (number | null)[] = [];
	for (let p = 1; p <= pages; p++) {
		if (!shown.has(p)) continue;
		if (result.length > 0 && p - (result.at(-1) ?? 0) > 1) result.push(null);
		result.push(p);
	}
	return result;
}
