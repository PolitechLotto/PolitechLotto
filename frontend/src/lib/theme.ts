import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

const STORAGE_KEY = "politechlotto.theme";
const listeners = new Set<() => void>();

function initial(): Theme {
	const stored = localStorage.getItem(STORAGE_KEY);
	if (stored === "light" || stored === "dark") return stored;
	return window.matchMedia?.("(prefers-color-scheme: dark)").matches
		? "dark"
		: "light";
}

let current: Theme = initial();

/** HeroUI switches its tokens on the `dark` class and the `data-theme` attribute. */
export function applyTheme(theme: Theme = current): void {
	const root = document.documentElement;
	root.classList.toggle("dark", theme === "dark");
	root.dataset.theme = theme;
}

export function setTheme(theme: Theme): void {
	current = theme;
	localStorage.setItem(STORAGE_KEY, theme);
	applyTheme(theme);
	for (const listener of listeners) listener();
}

export function useTheme(): Theme {
	return useSyncExternalStore(
		(listener) => {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		() => current,
	);
}
