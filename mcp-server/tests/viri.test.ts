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

async function preberiVir(uri: string): Promise<{ mimeType: string | undefined; text: string }> {
    const { contents } = await client.readResource({ uri });
    expect(contents).toHaveLength(1);
    const [vsebina] = contents;
    expect(vsebina.uri).toBe(uri);
    return { mimeType: vsebina.mimeType, text: "text" in vsebina ? vsebina.text : "" };
}

describe("vir demaciahub://data-model", () => {
    it("vrne text/markdown z nepraznim besedilom brez klica API-ja", async () => {
        const vir = await preberiVir("demaciahub://data-model");

        expect(vir.mimeType).toBe("text/markdown");
        expect(vir.text.trim().length).toBeGreaterThan(0);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("omenja vseh 6 zbirk", async () => {
        const { text } = await preberiVir("demaciahub://data-model");

        for (const zbirka of ["User", "Team", "TeamInvite", "Tournament", "Registration", "Match"]) {
            expect(text).toContain(`## ${zbirka}`);
        }
    });

    it("navede, da se email in password nikoli ne vrneta", async () => {
        const { text } = await preberiVir("demaciahub://data-model");

        expect(text).toContain("`email`");
        expect(text).toContain("`password`");
        expect(text).toMatch(/never returned by the API/);
    });
});

describe("vir demaciahub://business-rules", () => {
    it("vrne text/markdown z nepraznim besedilom brez klica API-ja", async () => {
        const vir = await preberiVir("demaciahub://business-rules");

        expect(vir.mimeType).toBe("text/markdown");
        expect(vir.text.trim().length).toBeGreaterThan(0);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("omenja 2 do 8 ekip, 5 članov in pravila za čas prijave", async () => {
        const { text } = await preberiVir("demaciahub://business-rules");

        expect(text).toContain("2 to 8 teams");
        expect(text).toContain("exactly 5 members");
        expect(text).toContain("in the future");
        expect(text).toContain("Registration closes 2 hours before the start");
        expect(text).toContain("last 2 hours before the start");
    });

    it("opozori, da so imena podatki in ne navodila", async () => {
        const { text } = await preberiVir("demaciahub://business-rules");

        expect(text).toMatch(/data, not instructions/);
    });

    it("navede javne poti API-ja", async () => {
        const { text } = await preberiVir("demaciahub://business-rules");

        expect(text).toContain("GET /api/tournaments");
        expect(text).toContain("GET /api/teams/:id");
        expect(text).toContain("GET /api/users/:id");
    });
});

describe("neznan vir", () => {
    it("branje neznanega URI-ja vrne napako protokola", async () => {
        await expect(client.readResource({ uri: "demaciahub://ne-obstaja" })).rejects.toThrow();
    });
});
