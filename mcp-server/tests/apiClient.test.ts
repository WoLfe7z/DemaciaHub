// Neposredni testi odjemalca API-ja (naloge 7 in 8). Testi prek orodij sledijo v nalogah 17 in 18.
import { describe, expect, it, vi } from "vitest";
import { DemaciaHubApi } from "../src/apiClient.js";
import { ApiNapaka, NEPRICAKOVANA_NAPAKA, vRezultatNapake } from "../src/napake.js";
import { odgovor } from "./pomocniki.js";

const BASE_URL = "http://localhost:3000";
const POVERILNICE = { username: "agent", password: "skrito-geslo-123" };
const PISKOTEK = "connect.sid=skrivni-piskotek; Path=/; HttpOnly";

function ustvariApi(fetchMock: typeof fetch, poverilnice: typeof POVERILNICE | null = POVERILNICE) {
    return new DemaciaHubApi({ baseUrl: BASE_URL, poverilnice, fetch: fetchMock });
}

function napakaKlica(obljuba: Promise<unknown>): Promise<ApiNapaka> {
    return obljuba.then(
        () => { throw new Error("pričakovana napaka"); },
        (napaka: unknown) => {
            expect(napaka).toBeInstanceOf(ApiNapaka);
            return napaka as ApiNapaka;
        },
    );
}

function klicaneOznake(fetchMock: ReturnType<typeof vi.fn>): string[] {
    return fetchMock.mock.calls.map(([url, init]) => `${(init as RequestInit).method} ${String(url)}`);
}

describe("DemaciaHubApi.get", () => {
    it("vrne razčlenjen JSON in pošlje časovno omejitev", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(200, [{ name: "Cup" }]));

        const telo = await ustvariApi(fetchMock).get("/api/tournaments");

        expect(telo).toEqual([{ name: "Cup" }]);
        expect(fetchMock).toHaveBeenCalledWith(`${BASE_URL}/api/tournaments`, expect.objectContaining({ method: "GET" }));
        const init = fetchMock.mock.calls[0][1] as RequestInit;
        expect(init.signal).toBeInstanceOf(AbortSignal);
        expect(new Headers(init.headers).has("Cookie")).toBe(false);
    });

    it("pri 404 s sporocilo vrže ApiNapaka z istim besedilom", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(404, { sporocilo: "Ekipa ne obstaja" }));

        const napaka = await napakaKlica(ustvariApi(fetchMock).get("/api/teams/x"));

        expect(napaka.message).toBe("Ekipa ne obstaja");
        expect(napaka.status).toBe(404);
    });

    it("pri ne-JSON odgovoru z napako vrže splošno sporočilo s kodo", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(404, "<html>Not found</html>"));

        const napaka = await napakaKlica(ustvariApi(fetchMock).get("/api/teams/x"));

        expect(napaka.message).toBe("Zahtevek ni uspel (HTTP 404).");
    });

    it("pri 500 brez sporocilo vrže splošno sporočilo s kodo", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(500, { napaka: "x" }));

        const napaka = await napakaKlica(ustvariApi(fetchMock).get("/api/tournaments"));

        expect(napaka.message).toBe("Zahtevek ni uspel (HTTP 500).");
    });

    it("pri uspešnem ne-JSON odgovoru vrže napako o neveljavnem odgovoru", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(200, "<html></html>"));

        const napaka = await napakaKlica(ustvariApi(fetchMock).get("/api/tournaments"));

        expect(napaka.message).toContain("neveljaven odgovor");
    });

    it("napako omrežja pretvori v sporočilo o nedosegljivem backendu", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("fetch failed"));

        const napaka = await napakaKlica(ustvariApi(fetchMock).get("/api/tournaments"));

        expect(napaka.message).toBe(`Backend DemaciaHub ni dosegljiv na ${BASE_URL}.`);
    });

    it("časovno omejitev pretvori v sporočilo o 10 sekundah", async () => {
        const fetchMock = vi.fn<typeof fetch>()
            .mockRejectedValue(new DOMException("The operation timed out.", "TimeoutError"));

        const napaka = await napakaKlica(ustvariApi(fetchMock).get("/api/tournaments"));

        expect(napaka.message).toBe("Backend DemaciaHub ni odgovoril v 10 sekundah.");
    });
});

describe("DemaciaHubApi.postZPrijavo", () => {
    it("brez poverilnic vrže napako o manjkajočih spremenljivkah in ne kliče fetch", async () => {
        const fetchMock = vi.fn<typeof fetch>();

        const napaka = await napakaKlica(ustvariApi(fetchMock, null).postZPrijavo("/api/tournaments", {}));

        expect(napaka.message).toContain("DEMACIAHUB_USERNAME");
        expect(napaka.message).toContain("DEMACIAHUB_PASSWORD");
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("se prijavi lenivo, pošlje piškotek in ga ponovno uporabi", async () => {
        const fetchMock = vi.fn<typeof fetch>(async (url) =>
            String(url).endsWith("/api/auth/login")
                ? odgovor(200, { uporabnik: {} }, PISKOTEK)
                : odgovor(201, { turnir: { _id: "1" } }));
        const api = ustvariApi(fetchMock);

        expect(fetchMock).not.toHaveBeenCalled();
        await api.postZPrijavo("/api/tournaments", { name: "A" });
        const telo = await api.postZPrijavo("/api/tournaments", { name: "B" });

        expect(telo).toEqual({ turnir: { _id: "1" } });
        expect(klicaneOznake(fetchMock)).toEqual([
            `POST ${BASE_URL}/api/auth/login`,
            `POST ${BASE_URL}/api/tournaments`,
            `POST ${BASE_URL}/api/tournaments`,
        ]);
        const prijava = fetchMock.mock.calls[0][1] as RequestInit;
        expect(JSON.parse(String(prijava.body))).toEqual(POVERILNICE);
        const zahtevek = fetchMock.mock.calls[1][1] as RequestInit;
        expect(new Headers(zahtevek.headers).get("Cookie")).toBe("connect.sid=skrivni-piskotek");
        expect(JSON.parse(String(zahtevek.body))).toEqual({ name: "A" });
    });

    it("sočasna klica delita eno prijavo", async () => {
        const fetchMock = vi.fn<typeof fetch>(async (url) =>
            String(url).endsWith("/api/auth/login")
                ? odgovor(200, {}, PISKOTEK)
                : odgovor(201, {}));
        const api = ustvariApi(fetchMock);

        await Promise.all([api.postZPrijavo("/api/tournaments", {}), api.postZPrijavo("/api/tournaments", {})]);

        const prijave = klicaneOznake(fetchMock).filter((o) => o.endsWith("/api/auth/login"));
        expect(prijave).toHaveLength(1);
    });

    it("200 brez Set-Cookie pri prijavi je napaka in zahtevek ni poslan", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(200, {}));

        const napaka = await napakaKlica(ustvariApi(fetchMock).postZPrijavo("/api/tournaments", {}));

        expect(napaka.message).toBe("Prijava računa agenta ni uspela.");
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("401 pri prijavi vrne sporočilo o napačnih podatkih brez besedila backenda", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(401, { sporocilo: "Napačno geslo za agent" }));

        const napaka = await napakaKlica(ustvariApi(fetchMock).postZPrijavo("/api/tournaments", {}));

        expect(napaka.message).toBe("Prijava računa agenta ni uspela: napačno uporabniško ime ali geslo.");
    });

    it("500 pri prijavi ne posreduje sporočila backenda", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(odgovor(500, { sporocilo: "MongoError at db.js" }));

        const napaka = await napakaKlica(ustvariApi(fetchMock).postZPrijavo("/api/tournaments", {}));

        expect(napaka.message).toBe("Prijava računa agenta ni uspela.");
    });

    it("ob 401 se enkrat ponovno prijavi in ponovi zahtevek", async () => {
        let stevecPost = 0;
        const fetchMock = vi.fn<typeof fetch>(async (url) => {
            if (String(url).endsWith("/api/auth/login")) {
                return odgovor(200, {}, PISKOTEK);
            }
            stevecPost += 1;
            return stevecPost === 1 ? odgovor(401, { sporocilo: "Niste prijavljeni" }) : odgovor(201, { ok: true });
        });

        const telo = await ustvariApi(fetchMock).postZPrijavo("/api/tournaments", {});

        expect(telo).toEqual({ ok: true });
        expect(klicaneOznake(fetchMock)).toEqual([
            `POST ${BASE_URL}/api/auth/login`,
            `POST ${BASE_URL}/api/tournaments`,
            `POST ${BASE_URL}/api/auth/login`,
            `POST ${BASE_URL}/api/tournaments`,
        ]);
    });

    it("drugi 401 je napaka brez tretjega poskusa", async () => {
        const fetchMock = vi.fn<typeof fetch>(async (url) =>
            String(url).endsWith("/api/auth/login")
                ? odgovor(200, {}, PISKOTEK)
                : odgovor(401, { sporocilo: "Niste prijavljeni" }));

        const napaka = await napakaKlica(ustvariApi(fetchMock).postZPrijavo("/api/tournaments", {}));

        expect(napaka.message).toBe("Niste prijavljeni");
        expect(fetchMock).toHaveBeenCalledTimes(4);
    });

    it("pri 500 zahtevka ni ponovitve", async () => {
        const fetchMock = vi.fn<typeof fetch>(async (url) =>
            String(url).endsWith("/api/auth/login")
                ? odgovor(200, {}, PISKOTEK)
                : odgovor(500, { sporocilo: "Napaka strežnika" }));

        const napaka = await napakaKlica(ustvariApi(fetchMock).postZPrijavo("/api/tournaments", {}));

        expect(napaka.message).toBe("Napaka strežnika");
        expect(klicaneOznake(fetchMock).filter((o) => o.endsWith("/api/tournaments"))).toHaveLength(1);
    });

    it("pri napaki omrežja zahtevka ni ponovitve", async () => {
        const fetchMock = vi.fn<typeof fetch>(async (url) => {
            if (String(url).endsWith("/api/auth/login")) {
                return odgovor(200, {}, PISKOTEK);
            }
            throw new TypeError("fetch failed");
        });

        const napaka = await napakaKlica(ustvariApi(fetchMock).postZPrijavo("/api/tournaments", {}));

        expect(napaka.message).toContain("ni dosegljiv");
        expect(klicaneOznake(fetchMock).filter((o) => o.endsWith("/api/tournaments"))).toHaveLength(1);
    });

    it("sporočila napak ne vsebujejo gesla ali piškotka", async () => {
        const fetchMock = vi.fn<typeof fetch>(async (url) =>
            String(url).endsWith("/api/auth/login")
                ? odgovor(200, {}, PISKOTEK)
                : odgovor(401, {}));

        const napaka = await napakaKlica(ustvariApi(fetchMock).postZPrijavo("/api/tournaments", {}));

        expect(napaka.message).not.toContain("skrito-geslo-123");
        expect(napaka.message).not.toContain("skrivni-piskotek");
    });
});

describe("vRezultatNapake", () => {
    it("za ApiNapaka vrne njeno sporočilo z isError", () => {
        expect(vRezultatNapake(new ApiNapaka("Ekipa ne obstaja", 404))).toEqual({
            isError: true,
            content: [{ type: "text", text: "Ekipa ne obstaja" }],
        });
    });

    it("za drugo napako vrne splošno sporočilo brez sledi sklada", () => {
        const rezultat = vRezultatNapake(new Error("notranja podrobnost"));

        expect(rezultat).toEqual({ isError: true, content: [{ type: "text", text: NEPRICAKOVANA_NAPAKA }] });
    });
});
