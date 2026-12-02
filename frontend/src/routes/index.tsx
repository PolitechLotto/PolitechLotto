import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "#/features/games/view/HomePage";

export const Route = createFileRoute("/")({ component: HomePage });
