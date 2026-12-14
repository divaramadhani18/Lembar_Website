const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");

const apiScript = fs.readFileSync(
    path.join(__dirname, "..", "frontend", "js", "api.js"),
    "utf8"
);

function loadApi(config) {
    const requestedUrls = [];
    const context = {
        window: { LEMBAR_CONFIG: config },
        localStorage: { getItem: () => null },
        fetch: async (url) => {
            requestedUrls.push(url);
            return {
                ok: true,
                status: 200,
                text: async () => JSON.stringify({ success: true, data: [] }),
            };
        },
        console: { error() {} },
    };

    vm.runInNewContext(apiScript, context);
    return { api: context, requestedUrls };
}

test("API requests use the configured base URL", async () => {
    const { api, requestedUrls } = loadApi({
        apiBaseUrl: "https://api.example.test/v1/",
    });

    await api.apiRequest("/books");

    assert.deepEqual(requestedUrls, ["https://api.example.test/v1/books"]);
});

test("API requests use localhost when no runtime config is supplied", async () => {
    const { api, requestedUrls } = loadApi(undefined);

    await api.apiRequest("/books");

    assert.deepEqual(requestedUrls, ["http://localhost:3000/api/books"]);
});

test("HTML escaping makes dynamic text safe for HTML interpolation", () => {
    const { api } = loadApi(undefined);

    assert.equal(
        api.escapeHTML(`<img src=x onerror="alert('x')">&`),
        "&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;&amp;"
    );
});

test("Vite injects the configured API URL and converts page scripts to modules", async () => {
    const configModule = await import("../vite.config.mjs");
    const originalBaseUrl = process.env.VITE_API_BASE_URL;
    process.env.VITE_API_BASE_URL = "https://api.example.test/v1/";

    try {
        const config = configModule.default({ mode: "test", command: "serve" });
        const html = config.plugins[0].transformIndexHtml.handler(
            '<html><head></head><body><script src="/js/api.js"></script></body></html>'
        );

        assert.match(html, /"apiBaseUrl":"https:\/\/api\.example\.test\/v1"/);
        assert.match(html, /<script type="module" src="\/js\/api\.js"><\/script>/);
    } finally {
        if (originalBaseUrl === undefined) {
            delete process.env.VITE_API_BASE_URL;
        } else {
            process.env.VITE_API_BASE_URL = originalBaseUrl;
        }
    }
});
