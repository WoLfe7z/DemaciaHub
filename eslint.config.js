const js = require("@eslint/js");
const globals = require("globals");

module.exports = [
    {
        ignores: ["**/node_modules/**", "**/dist/**", "**/coverage/**"],
    },

    js.configs.recommended,

    {
        rules: {
            // Potencialne napake: prazen catch/blok in nedosegljiva koda sta napaki
            "no-empty": "error",
            "no-unreachable": "error",
            // Vzdrzevanje: neuporabljene spremenljivke in prevelika kompleksnost funkcij
            "no-unused-vars": ["error", {caughtErrors: "none"}],
            complexity: ["error", 25],
            // Bliznjice agentov: nedokoncana implementacija ter preskoceni ali izolirani testi
            "no-restricted-syntax": [
                "error",
                {
                    selector:
                        "ThrowStatement > NewExpression[callee.name='Error'] > Literal[value=/^(not implemented|unimplemented|todo)/i]",
                    message: "Nedokoncana implementacija (throw new Error('Not implemented')) ni dovoljena.",
                },
                {
                    selector:
                        "CallExpression[callee.object.name=/^(test|it|describe)$/][callee.property.name=/^(skip|only|fixme)$/]",
                    message: "Ne uporabljaj skip, only ali fixme v testih.",
                },
                {
                    selector:
                        "CallExpression[callee.object.property.name='describe'][callee.property.name=/^(skip|only|fixme)$/]",
                    message: "Ne uporabljaj describe.skip ali describe.only v testih.",
                },
                {
                    selector: "CallExpression[callee.name=/^(xit|xtest|xdescribe|fit|fdescribe)$/]",
                    message: "Ne uporabljaj xit, xdescribe, fit ali fdescribe v testih.",
                },
            ],
        },
    },

    // Backend (Node.js, CommonJS) in pomozne skripte
    {
        files: ["backend/**/*.js", "scripts/**/*.js", "eslint.config.js"],
        languageOptions: {
            sourceType: "commonjs",
            globals: {...globals.node},
        },
    },

    // Frontend (brskalnik, navadne skripte)
    {
        files: ["frontend/js/**/*.js"],
        languageOptions: {
            sourceType: "script",
            globals: {...globals.browser},
        },
        rules: {
            // funkcije na vrhnji ravni se kličejo iz HTML-ja ali drugih skript
            "no-unused-vars": ["error", {vars: "local", caughtErrors: "none"}],
        },
    },

    // Testi (Jest)
    {
        files: ["backend/tests/**/*.js", "frontend/tests/**/*.js"],
        languageOptions: {
            sourceType: "commonjs",
            globals: {...globals.node, ...globals.jest, ...globals.browser},
        },
    },

    // E2E testi (Playwright, Node.js, CommonJS)
    {
        ignores: ["e2e/test-results/**", "e2e/playwright-report/**"],
    },
    {
        files: ["e2e/**/*.js"],
        languageOptions: {
            sourceType: "commonjs",
            globals: {...globals.node},
        },
    },
];
