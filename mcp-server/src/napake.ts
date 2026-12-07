// Napake API-ja in njihova pretvorba v rezultat orodja (F7).
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

export const NEPRICAKOVANA_NAPAKA = "Nepričakovana napaka v MCP strežniku.";

// Napaka z varnim sporočilom, ki ga lahko pokažemo agentu (brez sledi sklada, glav ali poverilnic).
export class ApiNapaka extends Error {
    readonly status?: number;

    constructor(sporocilo: string, status?: number) {
        super(sporocilo);
        this.name = "ApiNapaka";
        this.status = status;
    }
}

export function vRezultatNapake(napaka: unknown): CallToolResult {
    const text = napaka instanceof ApiNapaka ? napaka.message : NEPRICAKOVANA_NAPAKA;
    return {
        isError: true,
        content: [{ type: "text", text }],
    };
}
