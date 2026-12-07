import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { besediloRezultata, jsonRezultata, odgovor, povezanOdjemalec, zahtevki } from "./pomocniki.js";

const ZDAJ = new Date("2026-12-07T12:00:00Z");
const ENV = { DEMACIAHUB_USERNAME: "agent-bot", DEMACIAHUB_PASSWORD: "geslo-agenta" };
const ID_TURNIRJA = "65a000000000000000000042";

const VELJAVEN_VHOD = {
    name: "  Zimski pokal  ",
    description: "  Turnir za začetnike ",
    rules: " Best of 1, finale Best of 3 ",
    maxTeams: 8,
    startDate: "2026-12-10T18:00:00Z",
};

// Lažen backend: prijava vrne piškotek, POST /api/tournaments vrne ustvarjen turnir (ali podan odgovor).
function lazenBackend(odgovorTurnirja?: () => Response) {
    return vi.fn<typeof fetch>(async (url) => {
        if (String(url).endsWith("/api/auth/login")) {
            return odgovor(200, { sporocilo: "Prijava uspešna." }, "connect.sid=s%3Aseja-agenta; Path=/; HttpOnly");
        }
        if (odgovorTurnirja) {
            return odgovorTurnirja();
        }
        return odgovor(201, {
            sporocilo: "Turnir je bil uspešno ustvarjen.",
            turnir: {
                _id: ID_TURNIRJA,
                name: "Zimski pokal",
                description: "Turnir za začetnike",
                rules: "Best of 1, finale Best of 3",
                organizerId: "65b000000000000000000001",
                adminIds: ["65b000000000000000000001"],
                maxTeams: 8,
                startDate: "2026-12-10T18:00:00.000Z",
                status: "upcoming",
            },
        });
    });
}

let client: Client | null = null;

async function ustvari(fetchMock: typeof fetch, args: Record<string, unknown>) {
    client = await povezanOdjemalec(ENV, fetchMock);
    return (await client.callTool({ name: "create_tournament", arguments: args })) as CallToolResult;
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(ZDAJ);
    // Dnevnik med testi ne smeti izpisa testov.
    vi.spyOn(process.stderr, "write").mockImplementation(() => true);
});

afterEach(async () => {
    await client?.close();
    client = null;
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe("create_tournament", () => {
    it("ustvari turnir z obrezanimi polji in piškotkom prijave", async () => {
        const fetchMock = lazenBackend();

        const rezultat = await ustvari(fetchMock, VELJAVEN_VHOD);

        expect(rezultat.isError).toBeFalsy();
        const ustvarjanje = zahtevki(fetchMock).find((z) => z.url.endsWith("/api/tournaments"));
        expect(ustvarjanje).toBeDefined();
        expect(ustvarjanje?.url).toBe("http://localhost:3000/api/tournaments");
        expect(ustvarjanje?.method).toBe("POST");
        expect(ustvarjanje?.headers.get("Cookie")).toBe("connect.sid=s%3Aseja-agenta");
        expect(ustvarjanje?.telo).toEqual({
            name: "Zimski pokal",
            description: "Turnir za začetnike",
            rules: "Best of 1, finale Best of 3",
            maxTeams: 8,
            startDate: "2026-12-10T18:00:00Z",
        });
        expect(jsonRezultata(rezultat)).toEqual({
            id: ID_TURNIRJA,
            name: "Zimski pokal",
            startDate: "2026-12-10T18:00:00.000Z",
            url: `http://localhost:3000/tournament.html?id=${ID_TURNIRJA}`,
        });
    });

    it.each([
        ["maxTeams 1", { maxTeams: 1 }],
        ["maxTeams 9", { maxTeams: 9 }],
        ["maxTeams 2.5", { maxTeams: 2.5 }],
        ["startDate brez časovnega pasu", { startDate: "2026-12-10T18:00:00" }],
        ["name samo s presledki", { name: "   " }],
        ["name s 101 znaki", { name: "a".repeat(101) }],
        ["description s 501 znaki", { description: "a".repeat(501) }],
        ["rules s 2001 znaki", { rules: "a".repeat(2001) }],
    ])("neveljaven vhod (%s) vrne isError in ne kliče fetch", async (_opis, sprememba) => {
        const fetchMock = lazenBackend();

        const rezultat = await ustvari(fetchMock, { ...VELJAVEN_VHOD, ...sprememba });

        expect(rezultat.isError).toBe(true);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("startDate v preteklosti vrne isError in ne kliče fetch", async () => {
        const fetchMock = lazenBackend();

        const rezultat = await ustvari(fetchMock, { ...VELJAVEN_VHOD, startDate: "2026-12-01T18:00:00Z" });

        expect(rezultat.isError).toBe(true);
        expect(besediloRezultata(rezultat)).toBe("startDate must be in the future.");
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("startDate enak trenutnemu času ni v prihodnosti", async () => {
        const fetchMock = lazenBackend();

        const rezultat = await ustvari(fetchMock, { ...VELJAVEN_VHOD, startDate: ZDAJ.toISOString() });

        expect(rezultat.isError).toBe(true);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("sprejme startDate z odmikom +01:00 in ga pošlje nespremenjenega", async () => {
        const fetchMock = lazenBackend();

        const rezultat = await ustvari(fetchMock, { ...VELJAVEN_VHOD, startDate: "2026-12-10T19:00:00+01:00" });

        expect(rezultat.isError).toBeFalsy();
        const ustvarjanje = zahtevki(fetchMock).find((z) => z.url.endsWith("/api/tournaments"));
        expect(ustvarjanje?.telo).toMatchObject({ startDate: "2026-12-10T19:00:00+01:00" });
    });

    it("sprejme mejni vrednosti maxTeams 2 in 8", async () => {
        for (const maxTeams of [2, 8]) {
            const fetchMock = lazenBackend();

            const rezultat = await ustvari(fetchMock, { ...VELJAVEN_VHOD, maxTeams });

            expect(rezultat.isError).toBeFalsy();
            await client?.close();
        }
    });

    it("400 s sporocilo iz API-ja vrne isError z istim besedilom", async () => {
        const fetchMock = lazenBackend(() => odgovor(400, { sporocilo: "Izpolnite vsa obvezna polja." }));

        const rezultat = await ustvari(fetchMock, VELJAVEN_VHOD);

        expect(rezultat.isError).toBe(true);
        expect(besediloRezultata(rezultat)).toBe("Izpolnite vsa obvezna polja.");
    });

    it("odgovor 201 brez turnirja vrne isError", async () => {
        const fetchMock = lazenBackend(() => odgovor(201, { sporocilo: "Turnir je bil uspešno ustvarjen." }));

        const rezultat = await ustvari(fetchMock, VELJAVEN_VHOD);

        expect(rezultat.isError).toBe(true);
        expect(besediloRezultata(rezultat)).toContain("nepričakovani obliki");
    });

    it("URL turnirja upošteva DEMACIAHUB_URL", async () => {
        const fetchMock = lazenBackend();
        client = await povezanOdjemalec({ ...ENV, DEMACIAHUB_URL: "https://demaciahub.example.com/" }, fetchMock);

        const rezultat = (await client.callTool({ name: "create_tournament", arguments: VELJAVEN_VHOD })) as CallToolResult;

        expect(String(fetchMock.mock.calls[0][0])).toBe("https://demaciahub.example.com/api/auth/login");
        expect((jsonRezultata(rezultat) as { url: string }).url)
            .toBe(`https://demaciahub.example.com/tournament.html?id=${ID_TURNIRJA}`);
    });

    it("create_tournament je edino orodje, ki ni samo za branje (F13)", async () => {
        client = await povezanOdjemalec(ENV, lazenBackend());

        const { tools } = await client.listTools();

        const pisalna = tools.filter((orodje) => orodje.annotations?.readOnlyHint !== true);
        expect(pisalna.map((orodje) => orodje.name)).toEqual(["create_tournament"]);
        expect(pisalna[0].annotations).toMatchObject({
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: false,
        });
        const startDate = pisalna[0].inputSchema.properties?.startDate as { description?: string };
        expect(startDate.description).toContain("2026-12-10T18:00:00Z");
    });
});
