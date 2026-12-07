import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { besediloRezultata, jsonRezultata, odgovor, povezanOdjemalec } from "./pomocniki.js";

const ZDAJ = new Date("2026-12-07T12:00:00Z");

function turnir(stevilka: number, dodatno: Record<string, unknown> = {}) {
    return {
        _id: `65a0000000000000000000${String(stevilka).padStart(2, "0")}`,
        name: `Turnir ${stevilka}`,
        description: "Opis turnirja",
        rules: "Pravila",
        organizerId: "65b000000000000000000001",
        adminIds: ["65b000000000000000000001"],
        maxTeams: 8,
        startDate: "2026-12-20T18:00:00.000Z",
        status: "upcoming",
        __v: 0,
        ...dodatno,
    };
}

async function poklici(fetchMock: typeof fetch, args: Record<string, unknown> = {}) {
    const client = await povezanOdjemalec({}, fetchMock);
    const rezultat = (await client.callTool({ name: "search_tournaments", arguments: args })) as CallToolResult;
    await client.close();
    return rezultat;
}

function klicaniUrl(fetchMock: ReturnType<typeof vi.fn>): string {
    return String(fetchMock.mock.calls[0][0]);
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(ZDAJ);
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe("search_tournaments", () => {
    it("obrezan iskalni izraz pošlje kot parameter search", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(200, []));

        await poklici(fetchMock, { search: "  cup " });

        expect(klicaniUrl(fetchMock)).toBe("http://localhost:3000/api/tournaments?search=cup");
    });

    it("iskalni izraz s posebnimi znaki zakodira", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(200, []));

        await poklici(fetchMock, { search: "a&b c" });

        expect(klicaniUrl(fetchMock)).toBe("http://localhost:3000/api/tournaments?search=a%26b+c");
    });

    it("brez izraza kliče seznam brez parametra", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(200, []));

        await poklici(fetchMock);

        expect(klicaniUrl(fetchMock)).toBe("http://localhost:3000/api/tournaments");
    });

    it("prazen izraz (samo presledki) kliče seznam brez parametra", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(200, []));

        await poklici(fetchMock, { search: "   " });

        expect(klicaniUrl(fetchMock)).toBe("http://localhost:3000/api/tournaments");
    });

    it("izpelje status iz startDate in ohrani completed iz backenda", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(200, [
            turnir(1, { startDate: "2026-12-01T18:00:00.000Z" }),
            turnir(2, { startDate: "2026-12-20T18:00:00.000Z" }),
            turnir(3, { startDate: "2026-11-01T18:00:00.000Z", status: "completed" }),
            turnir(4, { startDate: ZDAJ.toISOString() }),
        ]));

        const rezultat = await poklici(fetchMock);

        const { tournaments } = jsonRezultata(rezultat) as { tournaments: { status: string }[] };
        expect(tournaments.map((t) => t.status)).toEqual(["ongoing", "upcoming", "completed", "ongoing"]);
    });

    it("vrne id namesto _id in ne vrne rules, organizerId ali adminIds", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(200, [turnir(1)]));

        const rezultat = await poklici(fetchMock);

        expect(rezultat.isError).toBeFalsy();
        expect(jsonRezultata(rezultat)).toEqual({
            tournaments: [{
                id: "65a000000000000000000001",
                name: "Turnir 1",
                description: "Opis turnirja",
                startDate: "2026-12-20T18:00:00.000Z",
                maxTeams: 8,
                status: "upcoming",
            }],
            count: 1,
        });
        const besedilo = besediloRezultata(rezultat);
        expect(besedilo).not.toContain("_id");
        expect(besedilo).not.toContain("rules");
        expect(besedilo).not.toContain("organizerId");
        expect(besedilo).not.toContain("adminIds");
    });

    it("prazen rezultat vrne prazen seznam brez napake", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(200, []));

        const rezultat = await poklici(fetchMock, { search: "ne obstaja" });

        expect(rezultat.isError).toBeFalsy();
        expect(jsonRezultata(rezultat)).toEqual({ tournaments: [], count: 0 });
    });

    it("pri 60 turnirjih vrne prvih 50 in total 60", async () => {
        const turnirji = Array.from({ length: 60 }, (_, i) => turnir(i));
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(200, turnirji));

        const rezultat = await poklici(fetchMock);

        const izhod = jsonRezultata(rezultat) as { tournaments: { name: string }[]; count: number; total?: number };
        expect(izhod.tournaments).toHaveLength(50);
        expect(izhod.tournaments[0].name).toBe("Turnir 0");
        expect(izhod.tournaments[49].name).toBe("Turnir 49");
        expect(izhod.count).toBe(50);
        expect(izhod.total).toBe(60);
    });

    it("pri natanko 50 turnirjih ni polja total", async () => {
        const turnirji = Array.from({ length: 50 }, (_, i) => turnir(i));
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(200, turnirji));

        const rezultat = await poklici(fetchMock);

        const izhod = jsonRezultata(rezultat) as Record<string, unknown>;
        expect(izhod.count).toBe(50);
        expect(izhod).not.toHaveProperty("total");
    });

    it("search s 101 znaki vrne isError in ne kliče fetch", async () => {
        const fetchMock = vi.fn<typeof fetch>();

        const rezultat = await poklici(fetchMock, { search: "a".repeat(101) });

        expect(rezultat.isError).toBe(true);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("500 s sporocilo vrne isError z istim besedilom", async () => {
        const fetchMock = vi.fn<typeof fetch>()
            .mockResolvedValue(odgovor(500, { sporocilo: "Napaka pri pridobivanju turnirjev." }));

        const rezultat = await poklici(fetchMock);

        expect(rezultat.isError).toBe(true);
        expect(besediloRezultata(rezultat)).toBe("Napaka pri pridobivanju turnirjev.");
    });

    it("odgovor, ki ni seznam, vrne isError", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(200, { turnirji: [] }));

        const rezultat = await poklici(fetchMock);

        expect(rezultat.isError).toBe(true);
        expect(besediloRezultata(rezultat)).toContain("nepričakovani obliki");
    });
});
