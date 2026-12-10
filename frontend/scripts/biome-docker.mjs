// Runs Biome from its official Docker image instead of the native binary, for
// machines that cannot run it (Windows Smart App Control blocks the unsigned
// biome.exe). Uses the Biome version pinned in package.json and this folder's
// biome.json. Arguments go to Biome: `node scripts/biome-docker.mjs check --write`.

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
const version = pkg.devDependencies["@biomejs/biome"].replace(/^\D*/, "");
const args = process.argv.slice(2);

const docker = ["run", "--rm", "-v", `${root}:/code`, "-w", "/code"];
// On Linux and macOS, write fixed files as the current user, not root.
if (process.getuid) docker.push("--user", `${process.getuid()}:${process.getgid()}`);

const result = spawnSync(
	"docker",
	[...docker, `ghcr.io/biomejs/biome:${version}`, ...(args.length ? args : ["check"])],
	{ stdio: "inherit" },
);
if (result.error) {
	console.error(`Could not start Docker: ${result.error.message}`);
	process.exit(1);
}
process.exit(result.status ?? 1);
