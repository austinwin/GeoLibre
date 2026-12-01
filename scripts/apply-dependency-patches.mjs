import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(import.meta.url);

// Worker-only installs do not include the patched desktop dependency.
if (!existsSync(resolve(repoRoot, "node_modules/@cogeotiff/core/package.json"))) {
  process.exit(0);
}

// Resolve the actual CLI from the installed package rather than relying on
// node_modules/.bin being populated and on PATH during a hosted postinstall.
let manifestPath;
try {
  manifestPath = require.resolve("patch-package/package.json");
} catch (error) {
  throw new Error(
    "The desktop dependencies are present but patch-package is missing. " +
      "Run npm ci --include=dev from the repository root with the root workspace included.",
    { cause: error },
  );
}
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const bin = typeof manifest.bin === "string" ? manifest.bin : manifest.bin?.["patch-package"];
if (!bin) throw new Error("patch-package does not declare its CLI entry point.");

const result = spawnSync(process.execPath, [resolve(dirname(manifestPath), bin), "--error-on-fail"], {
  cwd: repoRoot,
  stdio: "inherit",
});
if (result.error) throw result.error;
process.exit(result.status ?? 1);
