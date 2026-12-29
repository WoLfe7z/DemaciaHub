const path = require("path");
const {defineConfig, devices} = require("@playwright/test");

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

module.exports = defineConfig({
    testDir: "./tests",
    // vsi testi zaporedno, ker si delijo isto bazo in strežnik
    fullyParallel: false,
    workers: 1,
    forbidOnly: !!process.env.CI,
    retries: 0,
    reporter: [
        ["list"],
        ["html", {open: "never"}],
        ["json", {outputFile: "rezultati.json"}],
    ],

    use: {
        baseURL: BASE_URL,
        video: "retain-on-failure",
        trace: "retain-on-failure",
    },

    projects: [
        {
            name: "chromium",
            use: {...devices["Desktop Chrome"]},
        },
    ],

    webServer: {
        command: "node backend/server.js",
        // koren projekta, da backend najde frontend/ za statične datoteke
        cwd: path.join(__dirname, ".."),
        url: BASE_URL,
        reuseExistingServer: !process.env.CI,
        timeout: 30000,
        stdout: "pipe",
        stderr: "pipe",
        env: {
            PORT: String(PORT),
            MONGODB_URI: "mongodb://127.0.0.1:27017/demaciahub-e2e",
            SESSION_SECRET: "e2e-skrivnost",
        },
    },
});
