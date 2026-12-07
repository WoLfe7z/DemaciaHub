// Ustvarjanje MCP strežnika DemaciaHub.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { DemaciaHubApi } from "./apiClient.js";
import type { Nastavitve } from "./config.js";
import { registrirajBusinessRules } from "./resources/businessRules.js";
import { registrirajDataModel } from "./resources/dataModel.js";
import { registrirajCreateTournament } from "./tools/createTournament.js";
import { registrirajGetPlayer } from "./tools/getPlayer.js";
import { registrirajGetTeam } from "./tools/getTeam.js";
import { registrirajSearchTournaments } from "./tools/searchTournaments.js";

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

    // Orodja za branje (naloge 11 in 13).
    registrirajSearchTournaments(server, api);
    registrirajGetTeam(server, api);
    registrirajGetPlayer(server, api);

    // Edino pisalno orodje (naloga 15, F13).
    registrirajCreateTournament(server, api, nastavitve.baseUrl);

    // Viri (naloga 19, F14 do F16).
    registrirajDataModel(server);
    registrirajBusinessRules(server);

    return server;
}
