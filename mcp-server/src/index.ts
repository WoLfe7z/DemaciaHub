#!/usr/bin/env node
// Vstopna točka MCP strežnika DemaciaHub (stdio). Na stdout piše samo protokol, dnevnik gre na stderr (F8).
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { preberiNastavitve } from "./config.js";
import { dnevnik } from "./logger.js";
import { ustvariStreznik } from "./server.js";

// Samo sporočilo, brez sledi sklada.
function opisNapake(napaka: unknown): string {
    return napaka instanceof Error ? napaka.message : String(napaka);
}

process.on("unhandledRejection", (razlog) => {
    dnevnik(`Neobravnavana napaka: ${opisNapake(razlog)}`);
    process.exitCode = 1;
});

async function zazeni(): Promise<void> {
    const nastavitve = preberiNastavitve();
    const server = ustvariStreznik({ nastavitve });

    await server.connect(new StdioServerTransport());

    const pisanje = nastavitve.poverilnice ? "na voljo" : "ni na voljo";
    dnevnik(`DemaciaHub MCP strežnik teče (API: ${nastavitve.baseUrl}, pisanje: ${pisanje}).`);
}

zazeni().catch((napaka: unknown) => {
    dnevnik(`Zagon MCP strežnika ni uspel: ${opisNapake(napaka)}`);
    process.exitCode = 1;
});
