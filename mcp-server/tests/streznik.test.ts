import { afterEach, describe, expect, it, vi } from "vitest";
import { dnevnik } from "../src/logger.js";
import { povezanOdjemalec } from "./pomocniki.js";

afterEach(() => {
    vi.restoreAllMocks();
});

describe("ustvariStreznik", () => {
    it("odjemalec se poveže s strežnikom demaciahub brez klica API-ja", async () => {
        const fetchMock = vi.fn<typeof fetch>();

        const client = await povezanOdjemalec({}, fetchMock);

        expect(client.getServerVersion()).toEqual(expect.objectContaining({ name: "demaciahub" }));
        expect(fetchMock).not.toHaveBeenCalled();
        await client.close();
    });
});

describe("dnevnik", () => {
    it("piše na stderr in nikoli na stdout", () => {
        const stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
        const stdout = vi.spyOn(process.stdout, "write").mockImplementation(() => true);

        dnevnik("testno sporočilo");

        expect(stderr).toHaveBeenCalledWith(expect.stringContaining("testno sporočilo"));
        expect(stdout).not.toHaveBeenCalled();
    });
});
