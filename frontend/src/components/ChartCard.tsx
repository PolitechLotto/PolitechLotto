import { Card, Skeleton } from "@heroui/react";

export function ChartCard({
	title,
	description,
	children,
}: {
	title: string;
	description?: string;
	children: React.ReactNode;
}) {
	return (
		<Card>
			<Card.Header>
				<Card.Title>{title}</Card.Title>
				{description && <Card.Description>{description}</Card.Description>}
			</Card.Header>
			<Card.Content>
				{children ?? <Skeleton className="h-64 rounded-lg" />}
			</Card.Content>
		</Card>
	);
}
