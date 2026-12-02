import { Card } from "@heroui/react";
import type { ReactNode } from "react";

export function AuthCard({
	title,
	description,
	children,
	footer,
}: {
	title: string;
	description: string;
	children: ReactNode;
	footer: ReactNode;
}) {
	return (
		<div className="mx-auto max-w-md py-8">
			<Card>
				<Card.Header>
					<h1 className="text-2xl font-bold">{title}</h1>
					<Card.Description>{description}</Card.Description>
				</Card.Header>
				<Card.Content>{children}</Card.Content>
				<Card.Footer className="text-sm text-muted">{footer}</Card.Footer>
			</Card>
		</div>
	);
}
