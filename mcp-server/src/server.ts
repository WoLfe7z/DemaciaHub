// Ustvarjanje MCP strežnika DemaciaHub.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { DemaciaHubApi } from "./apiClient.js";
import type { Nastavitve } from "./config.js";

export const IME_STREZNIKA = "demaciahub";
export const VERZIJA = "1.0.0";

export interface MoznostiStreznika {
    nastavitve: Nastavitve;
    fetch?: typeof fetch;
}

export function ustvariStreznik({ nastavitve, fetch }: MoznostiStreznika): McpServer {
    const server = new McpServer({ name: IME_STREZNIKA, version: VERZIJA });
    const api = new DemaciaHubApi({
        baseUrl: nastavitve.baseUrl,
        poverilnice: nastavitve.poverilnice,
        fetch,
    });

    // Orodja in viri se registrirajo tukaj v naslednjih nalogah (11, 13, 15, 19)
    // in uporabljajo `api` ter `nastavitve`.
    void api;

    return server;
}
