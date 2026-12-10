/// <reference types="vitest/config" />

import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";

import { tanstackRouter } from "@tanstack/router-plugin/vite";

import viteReact from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const config = defineConfig(({ mode }) => {
	// GATEWAY_PORT comes from the repo's root .env (or the shell), like in Compose.
	const env = loadEnv(mode, "..", "");
	const gateway = `http://localhost:${env.GATEWAY_PORT || "8080"}`;

	return {
		resolve: { tsconfigPaths: true },
		plugins: [
			devtools(),
			tailwindcss(),
			tanstackRouter({
				target: "react",
				// Tests load every route up front instead of lazily inside the first
				// test of each file, which pushed those tests past the 5 s timeout.
				autoCodeSplitting: mode !== "test",
			}),
			viteReact(),
		],
		server: {
			// The browser calls /api on the dev server; Vite forwards it to the gateway.
			proxy: { "/api": gateway },
		},
		test: {
			environment: "jsdom",
			include: ["test/**/*.test.{ts,tsx}"],
			setupFiles: ["./test/setup.ts"],
			// Page tests render the whole app in jsdom, in parallel; the slowest take
			// about 3 s on a busy machine, so the 5 s default left too little margin.
			testTimeout: 15_000,
			passWithNoTests: true,
		},
	};
});

export default config;
