import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { dnevnik } from "../src/logger.js";
import { besediloRezultata, odgovor, povezanOdjemalec } from "./pomocniki.js";

const ZDAJ = new Date("2026-12-07T12:00:00Z");
const UPORABNIK = "agent-bot-skrit";
const GESLO = "skrito-geslo-123";
const PISKOTEK = "connect.sid=skrivni-piskotek";
const ENV = { DEMACIAHUB_USERNAME: UPORABNIK, DEMACIAHUB_PASSWORD: GESLO };

const VHOD = {
    name: "Zimski pokal",
    description: "Turnir za začetnike",
    rules: "Best of 1",
    maxTeams: 4,
    startDate: "2026-12-10T18:00:00Z",
};

type Upravljalnik = () => Response;

const prijavaUspe: Upravljalnik = () => odgovor(200, { sporocilo: "Prijava uspešna." }, `${PISKOTEK}; Path=/; HttpOnly`);
const turnirUstvarjen: Upravljalnik = () => odgovor(201, {
    turnir: { _id: "65a000000000000000000042", name: "Zimski pokal", startDate: "2026-12-10T18:00:00.000Z" },
});

function lazenBackend(prijava: Upravljalnik, turnir: Upravljalnik) {
    return vi.fn<typeof fetch>(async (url) => (String(url).endsWith("/api/auth/login") ? prijava() : turnir()));
}

function vrziNapako(napaka: Error): Upravljalnik {
    return () => {
        throw napaka;
    };
}

// Napaka omrežja s sledjo sklada in poverilnicami v sporočilu: nič od tega ne sme priti do agenta.
function napakaOmrezja(): TypeError {
    const napaka = new TypeError(`fetch failed for ${UPORABNIK}:${GESLO} (${PISKOTEK})`);
    napaka.stack = `TypeError: fetch failed\n    at node:internal/deps/undici:13510:13\n    at prijava (${GESLO})`;
    return napaka;
}

const SCENARIJI: [string, Upravljalnik, Upravljalnik][] = [
    ["uspeh", prijavaUspe, turnirUstvarjen],
    [
        "401 pri prijavi",
        () => odgovor(401, { sporocilo: `Napačno geslo ${GESLO} za ${UPORABNIK}` }),
        turnirUstvarjen,
    ],
    [
        "500 s sledjo sklada",
        prijavaUspe,
        () => odgovor(500, {
            sporocilo: "Napaka strežnika.",
            stack: `Error: Cookie ${PISKOTEK}\n    at ustvariTurnir (tournamentController.js:33:5)`,
        }),
    ],
    ["napaka omrežja", prijavaUspe, vrziNapako(napakaOmrezja())],
    ["napaka omrežja pri prijavi", vrziNapako(napakaOmrezja()), turnirUstvarjen],
    [
        "časovna omejitev",
        prijavaUspe,
        vrziNapako(new DOMException(`timeout ${GESLO}`, "TimeoutError")),
    ],
];

const SKRIVNOSTI = [GESLO, UPORABNIK, "skrivni-piskotek", "at "];

function zapisi(vohun: { mock: { calls: unknown[][] } }): string {
    return vohun.mock.calls.map(([vsebina]) => String(vsebina)).join("");
}

let stderr: ReturnType<typeof vi.spyOn>;
let stdout: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(ZDAJ);
    stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    stdout = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe("skrivnosti v rezultatih in dnevniku (F2, F7)", () => {
    it.each(SCENARIJI)("%s: rezultat in stderr ne vsebujeta poverilnic, piškotka ali sledi sklada",
        async (_opis, prijava, turnir) => {
            const fetchMock = lazenBackend(prijava, turnir);
            const client = await povezanOdjemalec(ENV, fetchMock);

            const rezultati = [
                (await client.callTool({ name: "create_tournament", arguments: VHOD })) as CallToolResult,
                // Drugi klic pokrije še pot s shranjenim piškotkom oz. ponovno prijavo.
                (await client.callTool({ name: "create_tournament", arguments: VHOD })) as CallToolResult,
            ];
            await client.close();

            const besedila = rezultati.map(besediloRezultata).join("\n");
            const dnevnikStderr = zapisi(stderr);
            const izpisStdout = zapisi(stdout);
            for (const skrivnost of SKRIVNOSTI) {
                expect(besedila).not.toContain(skrivnost);
                expect(dnevnikStderr).not.toContain(skrivnost);
                expect(izpisStdout).not.toContain(skrivnost);
            }
        });

    it("uspešen rezultat ne vsebuje polj seje ali poverilnic", async () => {
        const client = await povezanOdjemalec(ENV, lazenBackend(prijavaUspe, turnirUstvarjen));

        const rezultat = (await client.callTool({ name: "create_tournament", arguments: VHOD })) as CallToolResult;
        await client.close();

        expect(rezultat.isError).toBeFalsy();
        expect(besediloRezultata(rezultat)).not.toMatch(/cookie|password|username/i);
    });
});

describe("dnevnik (F8)", () => {
    it("piše na stderr in nikoli na stdout", () => {
        dnevnik("Testno sporočilo.");

        expect(stderr).toHaveBeenCalledWith("[demaciahub-mcp] Testno sporočilo.\n");
        expect(stdout).not.toHaveBeenCalled();
    });

    it("strežnik med klici orodij ne piše na stdout", async () => {
        const client = await povezanOdjemalec(ENV, lazenBackend(prijavaUspe, turnirUstvarjen));

        await client.callTool({ name: "create_tournament", arguments: VHOD });
        await client.callTool({ name: "search_tournaments", arguments: {} });
        await client.close();

        expect(stderr).toHaveBeenCalled();
        expect(stdout).not.toHaveBeenCalled();
    });
});
