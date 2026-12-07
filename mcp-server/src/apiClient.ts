// Odjemalec za REST API DemaciaHub (F4, F5, F6, F7).
import type { Poverilnice } from "./config.js";
import { dnevnik } from "./logger.js";
import { ApiNapaka } from "./napake.js";

export const CASOVNA_OMEJITEV_MS = 10_000;

export const SPOROCILO_BREZ_POVERILNIC =
    "Pisanje ni na voljo: nastavi DEMACIAHUB_USERNAME in DEMACIAHUB_PASSWORD (račun agenta).";
export const SPOROCILO_NAPACNA_PRIJAVA =
    "Prijava računa agenta ni uspela: napačno uporabniško ime ali geslo.";
export const SPOROCILO_PRIJAVA_NI_USPELA = "Prijava računa agenta ni uspela.";

export interface MoznostiApi {
    baseUrl: string;
    poverilnice: Poverilnice | null;
    fetch?: typeof fetch;
}

interface Odgovor {
    status: number;
    headers: Headers;
    telo: unknown;
    jeJson: boolean;
}

function imeNapake(napaka: unknown): string | undefined {
    if (typeof napaka === "object" && napaka !== null && "name" in napaka) {
        const ime = (napaka as { name: unknown }).name;
        return typeof ime === "string" ? ime : undefined;
    }
    return undefined;
}

function sporociloBackenda(telo: unknown): string | null {
    if (typeof telo === "object" && telo !== null && "sporocilo" in telo) {
        const sporocilo = (telo as { sporocilo: unknown }).sporocilo;
        if (typeof sporocilo === "string" && sporocilo.trim() !== "") {
            return sporocilo;
        }
    }
    return null;
}

export class DemaciaHubApi {
    private readonly baseUrl: string;
    private readonly poverilnice: Poverilnice | null;
    private readonly fetchFn: typeof fetch;

    // Piškotek seje (samo del pred ";"), hranjen samo v pomnilniku.
    private piskotek: string | null = null;
    // Skupna obljuba, da sočasni klici ne prijavijo agenta večkrat.
    private prijavaVTeku: Promise<string> | null = null;

    constructor({ baseUrl, poverilnice, fetch: fetchFn }: MoznostiApi) {
        this.baseUrl = baseUrl;
        this.poverilnice = poverilnice;
        this.fetchFn = fetchFn ?? globalThis.fetch;
    }

    // Javni zahtevek brez prijave in brez piškotka.
    async get(pot: string): Promise<unknown> {
        const odgovor = await this.poslji(pot, { method: "GET" });
        return this.teloAliNapaka(odgovor);
    }

    // Zahtevek POST v imenu računa agenta. Ob 401 ena ponovna prijava in en ponovni zahtevek (F6).
    // Pri napaki omrežja, časovni omejitvi ali 5xx ni ponovitve (turnir bi se lahko ustvaril dvakrat).
    async postZPrijavo(pot: string, telo: unknown): Promise<unknown> {
        if (this.poverilnice === null) {
            throw new ApiNapaka(SPOROCILO_BREZ_POVERILNIC);
        }

        let piskotek = await this.pridobiPiskotek();
        let odgovor = await this.posljiPost(pot, telo, piskotek);

        if (odgovor.status === 401) {
            dnevnik("Seja agenta ni več veljavna (HTTP 401), ponovna prijava.");
            if (this.piskotek === piskotek) {
                this.piskotek = null;
            }
            piskotek = await this.pridobiPiskotek();
            odgovor = await this.posljiPost(pot, telo, piskotek);
        }

        return this.teloAliNapaka(odgovor);
    }

    private posljiPost(pot: string, telo: unknown, piskotek: string): Promise<Odgovor> {
        return this.poslji(pot, {
            method: "POST",
            headers: { "Content-Type": "application/json", Cookie: piskotek },
            body: JSON.stringify(telo),
        });
    }

    private pridobiPiskotek(): Promise<string> {
        if (this.piskotek !== null) {
            return Promise.resolve(this.piskotek);
        }
        if (this.prijavaVTeku === null) {
            this.prijavaVTeku = this.prijava().finally(() => {
                this.prijavaVTeku = null;
            });
        }
        return this.prijavaVTeku;
    }

    private async prijava(): Promise<string> {
        if (this.poverilnice === null) {
            throw new ApiNapaka(SPOROCILO_BREZ_POVERILNIC);
        }
        const { username, password } = this.poverilnice;

        const odgovor = await this.poslji("/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password }),
        });

        // Sporočila backenda ne posredujemo (lahko vsebuje notranje podrobnosti).
        if (odgovor.status === 401) {
            dnevnik("Prijava računa agenta ni uspela (HTTP 401).");
            throw new ApiNapaka(SPOROCILO_NAPACNA_PRIJAVA, 401);
        }

        const setCookie = odgovor.status === 200 ? odgovor.headers.getSetCookie() : [];
        const piskotek = setCookie.length > 0 ? setCookie[0].split(";")[0].trim() : "";

        if (odgovor.status !== 200 || piskotek === "") {
            dnevnik(`Prijava računa agenta ni uspela (HTTP ${odgovor.status}).`);
            throw new ApiNapaka(SPOROCILO_PRIJAVA_NI_USPELA, odgovor.status);
        }

        dnevnik("Prijava računa agenta uspela.");
        this.piskotek = piskotek;
        return piskotek;
    }

    // Pošlje zahtevek in prebere telo. Napake omrežja in časovno omejitev pretvori v ApiNapaka.
    private async poslji(pot: string, init: RequestInit): Promise<Odgovor> {
        let odgovor: Response;
        let besedilo: string;
        try {
            odgovor = await this.fetchFn(this.baseUrl + pot, {
                ...init,
                signal: AbortSignal.timeout(CASOVNA_OMEJITEV_MS),
            });
            besedilo = await odgovor.text();
        } catch (napaka) {
            const ime = imeNapake(napaka);
            if (ime === "TimeoutError" || ime === "AbortError") {
                throw new ApiNapaka("Backend DemaciaHub ni odgovoril v 10 sekundah.");
            }
            throw new ApiNapaka(`Backend DemaciaHub ni dosegljiv na ${this.baseUrl}.`);
        }

        let telo: unknown = null;
        let jeJson = false;
        if (besedilo.trim() !== "") {
            try {
                telo = JSON.parse(besedilo);
                jeJson = true;
            } catch {
                // ne-JSON odgovor (npr. HTML stran 404 statičnega strežnika)
            }
        }

        return { status: odgovor.status, headers: odgovor.headers, telo, jeJson };
    }

    private teloAliNapaka(odgovor: Odgovor): unknown {
        if (odgovor.status >= 400) {
            const sporocilo = sporociloBackenda(odgovor.telo);
            throw new ApiNapaka(sporocilo ?? `Zahtevek ni uspel (HTTP ${odgovor.status}).`, odgovor.status);
        }
        if (!odgovor.jeJson) {
            throw new ApiNapaka(
                `Backend DemaciaHub je vrnil neveljaven odgovor (HTTP ${odgovor.status}).`,
                odgovor.status,
            );
        }
        return odgovor.telo;
    }
}
