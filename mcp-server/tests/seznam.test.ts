import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { povezanOdjemalec } from "./pomocniki.js";

let client: Client;
let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;

beforeEach(async () => {
    fetchMock = vi.fn<typeof fetch>();
    client = await povezanOdjemalec({}, fetchMock);
});

afterEach(async () => {
    await client.close();
});

const PRICAKOVANE_LASTNOSTI: Record<string, string[]> = {
    search_tournaments: ["search"],
    get_team: ["teamId"],
    get_player: ["playerId"],
    create_tournament: ["name", "description", "rules", "maxTeams", "startDate"],
};

describe("seznam orodij", () => {
    it("vrne natanko štiri orodja strežnika", async () => {
        const { tools } = await client.listTools();

        expect(tools.map((orodje) => orodje.name).sort()).toEqual(
            ["create_tournament", "get_player", "get_team", "search_tournaments"],
        );
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("vsako orodje ima neprazen opis in shemo tipa object s pričakovanimi lastnostmi", async () => {
        const { tools } = await client.listTools();

        for (const orodje of tools) {
            expect(orodje.description?.trim()).toBeTruthy();
            expect(orodje.inputSchema.type).toBe("object");
            expect(Object.keys(orodje.inputSchema.properties ?? {}).sort())
                .toEqual([...PRICAKOVANE_LASTNOSTI[orodje.name]].sort());
        }
    });

    it("bralna orodja imajo readOnlyHint true, create_tournament pa false", async () => {
        const { tools } = await client.listTools();
        const oznake = Object.fromEntries(tools.map((orodje) => [orodje.name, orodje.annotations?.readOnlyHint]));

        expect(oznake).toEqual({
            search_tournaments: true,
            get_team: true,
            get_player: true,
            create_tournament: false,
        });
    });
});

describe("seznam virov", () => {
    it("vrne data-model in business-rules z mimeType text/markdown", async () => {
        const { resources } = await client.listResources();

        expect(resources.map((vir) => vir.uri).sort()).toEqual(
            ["demaciahub://business-rules", "demaciahub://data-model"],
        );
        for (const vir of resources) {
            expect(vir.mimeType).toBe("text/markdown");
            expect(vir.description?.trim()).toBeTruthy();
        }
        expect(fetchMock).not.toHaveBeenCalled();
    });
});
