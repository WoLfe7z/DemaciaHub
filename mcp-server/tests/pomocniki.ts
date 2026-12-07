// Skupni pomočniki za teste MCP strežnika.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { preberiNastavitve, type Okolje } from "../src/config.js";
import { ustvariStreznik } from "../src/server.js";

// Pravi Response (Node 22), po potrebi z glavo Set-Cookie, da getSetCookie() deluje kot v produkciji.
export function odgovor(status: number, telo: unknown, piskotek?: string): Response {
    const headers = new Headers();
    let besedilo: string | null = null;
    if (typeof telo === "string") {
        besedilo = telo;
        headers.set("Content-Type", "text/html");
    } else if (telo !== undefined) {
        besedilo = JSON.stringify(telo);
        headers.set("Content-Type", "application/json");
    }
    if (piskotek !== undefined) {
        headers.append("Set-Cookie", piskotek);
    }
    return new Response(besedilo, { status, headers });
}

// Strežnik in odjemalec, povezana prek InMemoryTransport (tako kot ga uporablja agent).
export async function povezanOdjemalec(env: Okolje, fetchMock: typeof fetch): Promise<Client> {
    const server = ustvariStreznik({ nastavitve: preberiNastavitve(env), fetch: fetchMock });
    const client = new Client({ name: "testni-odjemalec", version: "1.0.0" });
    const [odjemalcev, streznikov] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(streznikov), client.connect(odjemalcev)]);
    return client;
}

interface RezultatOrodja {
    content?: unknown;
    isError?: boolean;
}

export function besediloRezultata(rezultat: RezultatOrodja): string {
    const vsebina = Array.isArray(rezultat.content) ? rezultat.content : [];
    return vsebina
        .filter((del): del is { type: "text"; text: string } =>
            typeof del === "object" && del !== null && del.type === "text" && typeof del.text === "string")
        .map((del) => del.text)
        .join("\n");
}

export function jsonRezultata(rezultat: RezultatOrodja): unknown {
    return JSON.parse(besediloRezultata(rezultat));
}

export interface ZabelezenZahtevek {
    url: string;
    method: string;
    headers: Headers;
    telo: unknown;
}

// Klici lažnega fetch v berljivi obliki (URL, metoda, glave in razčlenjeno telo JSON).
export function zahtevki(fetchMock: { mock: { calls: unknown[][] } }): ZabelezenZahtevek[] {
    return fetchMock.mock.calls.map(([url, init]) => {
        const moznosti = (init ?? {}) as RequestInit;
        const surovo = typeof moznosti.body === "string" ? moznosti.body : null;
        return {
            url: String(url),
            method: moznosti.method ?? "GET",
            headers: new Headers(moznosti.headers),
            telo: surovo === null ? null : JSON.parse(surovo),
        };
    });
}
