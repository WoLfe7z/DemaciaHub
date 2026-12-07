// Orodje create_tournament (F12, F13, F4): edino pisalno orodje, ustvari turnir v imenu računa agenta.
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { DemaciaHubApi } from "../apiClient.js";
import { ApiNapaka, vRezultatNapake } from "../napake.js";
import { besediloPolja, SPOROCILO_NEVELJAVEN_ODGOVOR, uspesenRezultat, zahtevajObjekt } from "./skupno.js";

export const SPOROCILO_DATUM_V_PRETEKLOSTI = "startDate must be in the future.";

export interface IzhodUstvarjanja {
    id: string;
    name: string;
    startDate: string;
    url: string;
}

export function urlTurnirja(baseUrl: string, id: string): string {
    return `${baseUrl}/tournament.html?id=${encodeURIComponent(id)}`;
}

export function registrirajCreateTournament(server: McpServer, api: DemaciaHubApi, baseUrl: string): void {
    server.registerTool(
        "create_tournament",
        {
            title: "Create tournament",
            description:
                "Create a new DemaciaHub tournament on behalf of the configured agent account, which becomes its "
                + "organizer. Use only when the user explicitly asks to create a tournament. Not idempotent: every "
                + "call creates a new tournament. Returns the new tournament's id, name, startDate and url.",
            inputSchema: {
                name: z.string().trim().min(1).max(100)
                    .describe("Tournament name (1-100 characters)."),
                description: z.string().trim().min(1).max(500)
                    .describe("Short tournament description (1-500 characters)."),
                rules: z.string().trim().min(1).max(2000)
                    .describe("Tournament rules (1-2000 characters)."),
                maxTeams: z.number().int().min(2).max(8)
                    .describe("Maximum number of teams, an integer from 2 to 8."),
                startDate: z.iso.datetime({ offset: true })
                    .describe(
                        "Start date and time in ISO 8601 format with a time zone, e.g. 2026-12-10T18:00:00Z "
                        + "or 2026-12-10T19:00:00+01:00. Must be in the future.",
                    ),
            },
            annotations: {
                readOnlyHint: false,
                destructiveHint: false,
                idempotentHint: false,
                openWorldHint: false,
            },
        },
        async ({ name, description, rules, maxTeams, startDate }) => {
            try {
                // Preverjanje pred klicem API-ja: brez prijave in brez zahtevka, če datum ni v prihodnosti.
                if (!(Date.parse(startDate) > Date.now())) {
                    throw new ApiNapaka(SPOROCILO_DATUM_V_PRETEKLOSTI);
                }

                // postZPrijavo brez poverilnic vrže ApiNapaka, preden pokliče fetch (F4).
                const telo = zahtevajObjekt(await api.postZPrijavo("/api/tournaments", {
                    name,
                    description,
                    rules,
                    maxTeams,
                    startDate,
                }));
                const turnir = zahtevajObjekt(telo.turnir);
                const id = besediloPolja(turnir, "_id");
                if (id === "") {
                    throw new ApiNapaka(SPOROCILO_NEVELJAVEN_ODGOVOR);
                }

                const izhod: IzhodUstvarjanja = {
                    id,
                    name: besediloPolja(turnir, "name"),
                    startDate: besediloPolja(turnir, "startDate"),
                    url: urlTurnirja(baseUrl, id),
                };
                return uspesenRezultat(izhod);
            } catch (napaka) {
                return vRezultatNapake(napaka);
            }
        },
    );
}
