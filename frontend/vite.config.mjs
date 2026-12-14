import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));
const appRoot = resolve(projectRoot, "frontend");

function findHtmlEntrypoints(directory) {
    return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const entryPath = resolve(directory, entry.name);
        return entry.isDirectory()
            ? findHtmlEntrypoints(entryPath)
            : entry.name.endsWith(".html")
                ? [entryPath]
                : [];
    });
}

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, projectRoot, "VITE_");
    const apiBaseUrl = (env.VITE_API_BASE_URL || "http://localhost:3000/api")
        .replace(/\/+$/, "");
    const serializedConfig = JSON.stringify({ apiBaseUrl }).replace(/</g, "\\u003c");

    return {
        root: appRoot,
        plugins: [
            {
                name: "lembar-runtime-config",
                transformIndexHtml: {
                    order: "pre",
                    handler(html) {
                        const moduleScripts = html.replace(
                            /<script src=/g,
                            '<script type="module" src='
                        );
                        return moduleScripts.replace(
                            /<head>/i,
                            `<head>\n<script>window.LEMBAR_CONFIG = Object.freeze(${serializedConfig});</script>`
                        );
                    },
                },
            },
        ],
        server: {
            host: "localhost",
            port: 5173,
            strictPort: true,
        },
        build: {
            outDir: resolve(projectRoot, "dist"),
            emptyOutDir: true,
            rollupOptions: {
                input: Object.fromEntries(
                    findHtmlEntrypoints(appRoot).map((entry) => [
                        entry.slice(appRoot.length + 1).replace(/\.html$/, "").replace(/\\/g, "/"),
                        entry,
                    ])
                ),
            },
        },
    };
});
