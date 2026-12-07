import { afterEach, describe, expect, it, vi } from "vitest";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { besediloRezultata, jsonRezultata, odgovor, povezanOdjemalec } from "./pomocniki.js";

const ID_EKIPE = "65c0000000000000000000aa";
const ID_IGRALCA = "65d0000000000000000000bb";
const KAPETAN = { _id: "65d000000000000000000001", username: "Garen" };
const CLAN_1 = { _id: "65d000000000000000000002", username: "Lux" };
const CLAN_2 = { _id: "65d000000000000000000003", username: "Quinn" };

async function poklici(fetchMock: typeof fetch, name: string, args: Record<string, unknown>) {
    const client = await povezanOdjemalec({}, fetchMock);
    const rezultat = (await client.callTool({ name, arguments: args })) as CallToolResult;
    await client.close();
    return rezultat;
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe("get_team", () => {
    it("vrne ime, kapetana in člane v vrstnem redu backenda", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(200, {
            ekipa: { _id: ID_EKIPE, name: "Demacia", captainId: KAPETAN._id, createdAt: "2026-01-01", __v: 0 },
            kapetan: KAPETAN,
            clani: [KAPETAN, CLAN_1, CLAN_2],
        }));

        const rezultat = await poklici(fetchMock, "get_team", { teamId: ID_EKIPE });

        expect(fetchMock).toHaveBeenCalledWith(`http://localhost:3000/api/teams/${ID_EKIPE}`, expect.anything());
        expect(rezultat.isError).toBeFalsy();
        expect(jsonRezultata(rezultat)).toEqual({
            id: ID_EKIPE,
            name: "Demacia",
            captain: { id: KAPETAN._id, username: "Garen" },
            members: [
                { id: KAPETAN._id, username: "Garen" },
                { id: CLAN_1._id, username: "Lux" },
                { id: CLAN_2._id, username: "Quinn" },
            ],
        });
        const besedilo = besediloRezultata(rezultat);
        expect(besedilo).not.toContain("captainId");
        expect(besedilo).not.toContain("createdAt");
    });

    it("s kapetan: null vrne captain: null", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(200, {
            ekipa: { _id: ID_EKIPE, name: "Demacia", captainId: null },
            kapetan: null,
            clani: [CLAN_1],
        }));

        const rezultat = await poklici(fetchMock, "get_team", { teamId: ID_EKIPE });

        expect(jsonRezultata(rezultat)).toEqual({
            id: ID_EKIPE,
            name: "Demacia",
            captain: null,
            members: [{ id: CLAN_1._id, username: "Lux" }],
        });
    });

    it("404 s sporocilo vrne isError z istim besedilom", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(404, { sporocilo: "Ekipa ne obstaja" }));

        const rezultat = await poklici(fetchMock, "get_team", { teamId: ID_EKIPE });

        expect(rezultat.isError).toBe(true);
        expect(besediloRezultata(rezultat)).toBe("Ekipa ne obstaja");
    });
});

describe("get_player", () => {
    it("vrne igralca z ekipo", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(200, {
            uporabnik: { _id: ID_IGRALCA, username: "Lux" },
            ekipa: { _id: ID_EKIPE, name: "Demacia" },
        }));

        const rezultat = await poklici(fetchMock, "get_player", { playerId: ID_IGRALCA });

        expect(fetchMock).toHaveBeenCalledWith(`http://localhost:3000/api/users/${ID_IGRALCA}`, expect.anything());
        expect(jsonRezultata(rezultat)).toEqual({
            id: ID_IGRALCA,
            username: "Lux",
            team: { id: ID_EKIPE, name: "Demacia" },
        });
    });

    it("vrne igralca brez ekipe s team: null", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(200, {
            uporabnik: { _id: ID_IGRALCA, username: "Lux" },
            ekipa: null,
        }));

        const rezultat = await poklici(fetchMock, "get_player", { playerId: ID_IGRALCA });

        expect(jsonRezultata(rezultat)).toEqual({ id: ID_IGRALCA, username: "Lux", team: null });
    });

    it("404 s sporocilo vrne isError z istim besedilom", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(404, { sporocilo: "Uporabnik ne obstaja." }));

        const rezultat = await poklici(fetchMock, "get_player", { playerId: ID_IGRALCA });

        expect(rezultat.isError).toBe(true);
        expect(besediloRezultata(rezultat)).toBe("Uporabnik ne obstaja.");
    });
});

describe.each([
    ["get_team", "teamId"],
    ["get_player", "playerId"],
])("%s: neveljaven vhod in napake", (orodje, polje) => {
    it.each([
        ["prekratek ID", "abc"],
        ["23 znakov", "a".repeat(23)],
        ["ne-šestnajstiški znaki", "z".repeat(24)],
    ])("%s vrne isError in ne kliče fetch", async (_opis, id) => {
        const fetchMock = vi.fn<typeof fetch>();

        const rezultat = await poklici(fetchMock, orodje, { [polje]: id });

        expect(rezultat.isError).toBe(true);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("napaka omrežja vrne isError, strežnik pa odgovori na naslednji klic", async () => {
        const fetchMock = vi.fn<typeof fetch>()
            .mockRejectedValueOnce(new TypeError("fetch failed"))
            .mockResolvedValueOnce(odgovor(404, { sporocilo: "Ne obstaja" }));
        const client = await povezanOdjemalec({}, fetchMock);

        const prvi = (await client.callTool({ name: orodje, arguments: { [polje]: ID_EKIPE } })) as CallToolResult;
        const drugi = (await client.callTool({ name: orodje, arguments: { [polje]: ID_EKIPE } })) as CallToolResult;
        await client.close();

        expect(prvi.isError).toBe(true);
        expect(besediloRezultata(prvi)).toContain("ni dosegljiv");
        expect(besediloRezultata(drugi)).toBe("Ne obstaja");
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("časovna omejitev vrne isError s sporočilom o 10 sekundah", async () => {
        const fetchMock = vi.fn<typeof fetch>()
            .mockRejectedValue(new DOMException("The operation timed out.", "TimeoutError"));

        const rezultat = await poklici(fetchMock, orodje, { [polje]: ID_EKIPE });

        expect(rezultat.isError).toBe(true);
        expect(besediloRezultata(rezultat)).toContain("10 sekundah");
    });

    it("ne-JSON odgovor 404 vrne splošno sporočilo s kodo", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(404, "<html>Cannot GET</html>"));

        const rezultat = await poklici(fetchMock, orodje, { [polje]: ID_EKIPE });

        expect(rezultat.isError).toBe(true);
        expect(besediloRezultata(rezultat)).toBe("Zahtevek ni uspel (HTTP 404).");
    });
});
