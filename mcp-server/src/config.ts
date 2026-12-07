// Branje nastavitev iz spremenljivk okolja (F1, F4).

export const PRIVZETI_URL = "http://localhost:3000";

export interface Poverilnice {
    username: string;
    password: string;
}

export interface Nastavitve {
    baseUrl: string;
    poverilnice: Poverilnice | null;
}

export type Okolje = Record<string, string | undefined>;

// Vrednost manjka, če ni nastavljena, je prazna po trim() ali je ostala neraztegnjena oznaka "${...}".
function jeManjkajoca(vrednost: string | undefined): vrednost is undefined {
    return vrednost === undefined || vrednost.trim() === "" || vrednost.includes("${");
}

function preberiUrl(vrednost: string | undefined): string {
    const surov = jeManjkajoca(vrednost) ? PRIVZETI_URL : vrednost.trim();

    let url: URL;
    try {
        url = new URL(surov);
    } catch {
        throw new Error(`DEMACIAHUB_URL ni veljaven URL: ${surov}`);
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
        throw new Error(`DEMACIAHUB_URL mora uporabljati http ali https: ${surov}`);
    }

    return surov.replace(/\/+$/, "");
}

export function preberiNastavitve(env: Okolje = process.env): Nastavitve {
    const username = env.DEMACIAHUB_USERNAME;
    const password = env.DEMACIAHUB_PASSWORD;

    const poverilnice = jeManjkajoca(username) || jeManjkajoca(password)
        ? null
        : { username, password };

    return {
        baseUrl: preberiUrl(env.DEMACIAHUB_URL),
        poverilnice,
    };
}
