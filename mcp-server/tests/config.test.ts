import { describe, expect, it } from "vitest";
import { preberiNastavitve } from "../src/config.js";

describe("preberiNastavitve", () => {
    it("brez spremenljivk uporabi privzeti URL in nima poverilnic", () => {
        const nastavitve = preberiNastavitve({});

        expect(nastavitve.baseUrl).toBe("http://localhost:3000");
        expect(nastavitve.poverilnice).toBeNull();
    });

    it("DEMACIAHUB_URL s končnim / uporabi brez njega", () => {
        const nastavitve = preberiNastavitve({ DEMACIAHUB_URL: "https://demaciahub.example.com/" });

        expect(nastavitve.baseUrl).toBe("https://demaciahub.example.com");
    });

    it("vrne obe poverilnici, ko sta nastavljeni", () => {
        const nastavitve = preberiNastavitve({
            DEMACIAHUB_USERNAME: "agent",
            DEMACIAHUB_PASSWORD: "geslo123",
        });

        expect(nastavitve.poverilnice).toEqual({ username: "agent", password: "geslo123" });
    });

    it("prazno geslo pomeni, da poverilnic ni", () => {
        const nastavitve = preberiNastavitve({ DEMACIAHUB_USERNAME: "agent", DEMACIAHUB_PASSWORD: "" });

        expect(nastavitve.poverilnice).toBeNull();
    });

    it("geslo iz samih presledkov pomeni, da poverilnic ni", () => {
        const nastavitve = preberiNastavitve({ DEMACIAHUB_USERNAME: "agent", DEMACIAHUB_PASSWORD: "   " });

        expect(nastavitve.poverilnice).toBeNull();
    });

    it("neraztegnjena oznaka ${DEMACIAHUB_USERNAME} pomeni, da poverilnic ni", () => {
        const nastavitve = preberiNastavitve({
            DEMACIAHUB_USERNAME: "${DEMACIAHUB_USERNAME}",
            DEMACIAHUB_PASSWORD: "geslo123",
        });

        expect(nastavitve.poverilnice).toBeNull();
    });

    it("samo uporabniško ime brez gesla pomeni, da poverilnic ni", () => {
        const nastavitve = preberiNastavitve({ DEMACIAHUB_USERNAME: "agent" });

        expect(nastavitve.poverilnice).toBeNull();
    });

    it("neraztegnjen DEMACIAHUB_URL uporabi privzeti URL", () => {
        const nastavitve = preberiNastavitve({ DEMACIAHUB_URL: "${DEMACIAHUB_URL}" });

        expect(nastavitve.baseUrl).toBe("http://localhost:3000");
    });

    it("neveljaven DEMACIAHUB_URL vrže napako", () => {
        expect(() => preberiNastavitve({ DEMACIAHUB_URL: "ni-url" })).toThrow("DEMACIAHUB_URL ni veljaven URL");
    });

    it("DEMACIAHUB_URL z drugim protokolom kot http(s) vrže napako", () => {
        expect(() => preberiNastavitve({ DEMACIAHUB_URL: "ftp://example.com" })).toThrow("http ali https");
    });
});
