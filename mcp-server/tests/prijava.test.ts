import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { Okolje } from "../src/config.js";
import { besediloRezultata, odgovor, povezanOdjemalec, zahtevki } from "./pomocniki.js";

const ZDAJ = new Date("2026-12-07T12:00:00Z");
const ENV = { DEMACIAHUB_USERNAME: "agent-bot", DEMACIAHUB_PASSWORD: "geslo-agenta" };
const PISKOTEK = "connect.sid=s%3Aseja-agenta; Path=/; HttpOnly";

const VHOD = {
    name: "Zimski pokal",
    description: "Turnir za začetnike",
    rules: "Best of 1",
    maxTeams: 4,
    startDate: "2026-12-10T18:00:00Z",
};

function turnirUstvarjen(): Response {
    return odgovor(201, {
        turnir: { _id: "65a000000000000000000042", name: "Zimski pokal", startDate: "2026-12-10T18:00:00.000Z" },
    });
}

type Upravljalnik = () => Response | Promise<Response>;

// Lažen backend z zaporedjem odgovorov za prijavo in za POST /api/tournaments.
// Zadnji odgovor v zaporedju se ponavlja.
function lazenBackend(prijave: Upravljalnik[], turnirji: Upravljalnik[] = [turnirUstvarjen]) {
    let stPrijav = 0;
    let stTurnirjev = 0;
    return vi.fn<typeof fetch>(async (url, init) => {
        const pot = new URL(String(url)).pathname;
        if (pot === "/api/auth/login") {
            return prijave[Math.min(stPrijav++, prijave.length - 1)]();
        }
        if (pot === "/api/tournaments" && init?.method === "POST") {
            return turnirji[Math.min(stTurnirjev++, turnirji.length - 1)]();
        }
        if (pot === "/api/tournaments") {
            return odgovor(200, []);
        }
        return odgovor(404, { sporocilo: "Ne obstaja." });
    });
}

const prijavaUspe: Upravljalnik = () => odgovor(200, { sporocilo: "Prijava uspešna." }, PISKOTEK);

function steviloKlicev(fetchMock: ReturnType<typeof lazenBackend>, pot: string, metoda = "POST"): number {
    return zahtevki(fetchMock).filter((z) => new URL(z.url).pathname === pot && z.method === metoda).length;
}

let client: Client | null = null;

async function povezi(fetchMock: typeof fetch, env: Okolje = ENV): Promise<Client> {
    client = await povezanOdjemalec(env, fetchMock);
    return client;
}

async function ustvari(odjemalec: Client): Promise<CallToolResult> {
    return (await odjemalec.callTool({ name: "create_tournament", arguments: VHOD })) as CallToolResult;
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

describe("leniva prijava (F5)", () => {
    it("povezava odjemalca in bralno orodje ne kličeta prijave", async () => {
        const fetchMock = lazenBackend([prijavaUspe]);
        const odjemalec = await povezi(fetchMock);

        const rezultat = (await odjemalec.callTool({ name: "search_tournaments", arguments: {} })) as CallToolResult;

        expect(rezultat.isError).toBeFalsy();
        expect(steviloKlicev(fetchMock, "/api/auth/login")).toBe(0);
    });

    it("prvi create_tournament najprej prijavi agenta, nato ustvari turnir", async () => {
        const fetchMock = lazenBackend([prijavaUspe]);
        const odjemalec = await povezi(fetchMock);

        const rezultat = await ustvari(odjemalec);

        expect(rezultat.isError).toBeFalsy();
        const klici = zahtevki(fetchMock);
        expect(klici.map((z) => `${z.method} ${new URL(z.url).pathname}`))
            .toEqual(["POST /api/auth/login", "POST /api/tournaments"]);
        expect(klici[0].telo).toEqual({ username: "agent-bot", password: "geslo-agenta" });
        expect(klici[0].headers.get("Cookie")).toBeNull();
        expect(klici[1].headers.get("Cookie")).toBe("connect.sid=s%3Aseja-agenta");
    });

    it("drugi create_tournament ponovno uporabi piškotek", async () => {
        const fetchMock = lazenBackend([prijavaUspe]);
        const odjemalec = await povezi(fetchMock);

        await ustvari(odjemalec);
        const rezultat = await ustvari(odjemalec);

        expect(rezultat.isError).toBeFalsy();
        expect(steviloKlicev(fetchMock, "/api/auth/login")).toBe(1);
        expect(steviloKlicev(fetchMock, "/api/tournaments")).toBe(2);
    });

    it("sočasna klica si delita eno prijavo", async () => {
        const fetchMock = lazenBackend([prijavaUspe]);
        const odjemalec = await povezi(fetchMock);

        const rezultati = await Promise.all([ustvari(odjemalec), ustvari(odjemalec)]);

        expect(rezultati.every((r) => !r.isError)).toBe(true);
        expect(steviloKlicev(fetchMock, "/api/auth/login")).toBe(1);
        expect(steviloKlicev(fetchMock, "/api/tournaments")).toBe(2);
    });

    it("prijava 200 brez Set-Cookie vrne isError in ne ustvari turnirja", async () => {
        const fetchMock = lazenBackend([() => odgovor(200, { sporocilo: "Prijava uspešna." })]);
        const odjemalec = await povezi(fetchMock);

        const rezultat = await ustvari(odjemalec);

        expect(rezultat.isError).toBe(true);
        expect(besediloRezultata(rezultat)).toBe("Prijava računa agenta ni uspela.");
        expect(steviloKlicev(fetchMock, "/api/tournaments")).toBe(0);
    });

    it("prijava 401 vrne isError o napačnih podatkih brez sporočila backenda", async () => {
        const fetchMock = lazenBackend([() => odgovor(401, { sporocilo: "Uporabnik agent-bot ne obstaja." })]);
        const odjemalec = await povezi(fetchMock);

        const rezultat = await ustvari(odjemalec);

        expect(rezultat.isError).toBe(true);
        expect(besediloRezultata(rezultat)).toContain("napačno uporabniško ime ali geslo");
        expect(besediloRezultata(rezultat)).not.toContain("agent-bot");
        expect(steviloKlicev(fetchMock, "/api/tournaments")).toBe(0);
    });

    it("po neuspeli prijavi naslednji klic poskusi znova", async () => {
        const fetchMock = lazenBackend([() => odgovor(401, {}), prijavaUspe]);
        const odjemalec = await povezi(fetchMock);

        expect((await ustvari(odjemalec)).isError).toBe(true);
        expect((await ustvari(odjemalec)).isError).toBeFalsy();
        expect(steviloKlicev(fetchMock, "/api/auth/login")).toBe(2);
    });
});

describe("ponovna prijava ob 401 (F6)", () => {
    it("prvi POST vrne 401, ponovna prijava, drugi POST uspe", async () => {
        const fetchMock = lazenBackend(
            [prijavaUspe],
            [() => odgovor(401, { sporocilo: "Niste prijavljeni." }), turnirUstvarjen],
        );
        const odjemalec = await povezi(fetchMock);

        const rezultat = await ustvari(odjemalec);

        expect(rezultat.isError).toBeFalsy();
        expect(steviloKlicev(fetchMock, "/api/auth/login")).toBe(2);
        expect(steviloKlicev(fetchMock, "/api/tournaments")).toBe(2);
    });

    it("401 tudi po ponovni prijavi vrne isError brez tretjega poskusa", async () => {
        const fetchMock = lazenBackend([prijavaUspe], [() => odgovor(401, { sporocilo: "Niste prijavljeni." })]);
        const odjemalec = await povezi(fetchMock);

        const rezultat = await ustvari(odjemalec);

        expect(rezultat.isError).toBe(true);
        expect(besediloRezultata(rezultat)).toBe("Niste prijavljeni.");
        expect(steviloKlicev(fetchMock, "/api/auth/login")).toBe(2);
        expect(steviloKlicev(fetchMock, "/api/tournaments")).toBe(2);
    });

    it("POST z odgovorom 500 se ne ponovi", async () => {
        const fetchMock = lazenBackend([prijavaUspe], [() => odgovor(500, { sporocilo: "Napaka baze." })]);
        const odjemalec = await povezi(fetchMock);

        const rezultat = await ustvari(odjemalec);

        expect(rezultat.isError).toBe(true);
        expect(steviloKlicev(fetchMock, "/api/tournaments")).toBe(1);
        expect(steviloKlicev(fetchMock, "/api/auth/login")).toBe(1);
    });

    it("POST z napako omrežja se ne ponovi", async () => {
        const fetchMock = lazenBackend([prijavaUspe], [() => {
            throw new TypeError("fetch failed");
        }]);
        const odjemalec = await povezi(fetchMock);

        const rezultat = await ustvari(odjemalec);

        expect(rezultat.isError).toBe(true);
        expect(besediloRezultata(rezultat)).toContain("ni dosegljiv");
        expect(steviloKlicev(fetchMock, "/api/tournaments")).toBe(1);
    });

    it("POST s časovno omejitvijo se ne ponovi", async () => {
        const fetchMock = lazenBackend([prijavaUspe], [() => {
            throw new DOMException("The operation timed out.", "TimeoutError");
        }]);
        const odjemalec = await povezi(fetchMock);

        const rezultat = await ustvari(odjemalec);

        expect(rezultat.isError).toBe(true);
        expect(besediloRezultata(rezultat)).toContain("10 sekundah");
        expect(steviloKlicev(fetchMock, "/api/tournaments")).toBe(1);
    });
});

describe("brez poverilnic (F4)", () => {
    it.each([
        ["brez spremenljivk", {}],
        ["z neraztegnjeno oznako", { DEMACIAHUB_USERNAME: "${DEMACIAHUB_USERNAME}", DEMACIAHUB_PASSWORD: "geslo" }],
        ["s praznim geslom", { DEMACIAHUB_USERNAME: "agent-bot", DEMACIAHUB_PASSWORD: "  " }],
    ])("%s: create_tournament vrne jasno napako, search_tournaments deluje", async (_opis, env) => {
        const fetchMock = lazenBackend([prijavaUspe]);
        const odjemalec = await povezi(fetchMock, env);

        const rezultat = await ustvari(odjemalec);

        expect(rezultat.isError).toBe(true);
        expect(besediloRezultata(rezultat)).toContain("DEMACIAHUB_USERNAME");
        expect(besediloRezultata(rezultat)).toContain("DEMACIAHUB_PASSWORD");
        expect(fetchMock).not.toHaveBeenCalled();

        const iskanje = (await odjemalec.callTool({ name: "search_tournaments", arguments: {} })) as CallToolResult;
        expect(iskanje.isError).toBeFalsy();
        expect(steviloKlicev(fetchMock, "/api/tournaments", "GET")).toBe(1);
    });
});
