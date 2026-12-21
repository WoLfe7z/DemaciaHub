const {test, expect} = require("@playwright/test");
const {
    unikatnoImeEkipe,
    unikatnoImeTurnirja,
    novUporabnik,
    novApiKontekst,
    registrirajInPrijavi,
    ustvariTurnirPrekApi,
    ustvariEkipoSPetimiClani,
    prijaviPrekUi,
} = require("../helpers");

test.describe("Prijava ekipe na turnir", () => {
    test("kapetan prijavi ekipo s petimi člani na turnir in jo po osvežitvi najde med prijavljenimi", async ({page, playwright}, testInfo) => {
        const imeEkipe = unikatnoImeEkipe();
        const imeTurnirja = unikatnoImeTurnirja();

        // priprava podatkov prek API-ja: turnir drugega uporabnika in ekipa s petimi člani
        const apiOrganizatorja = await novApiKontekst(playwright, testInfo);
        const apiKapetana = await novApiKontekst(playwright, testInfo);

        let kapetan;

        try {
            await registrirajInPrijavi(apiOrganizatorja, novUporabnik("organizator"));
            await ustvariTurnirPrekApi(apiOrganizatorja, {name: imeTurnirja});

            ({kapetan} = await ustvariEkipoSPetimiClani(playwright, testInfo, apiKapetana, imeEkipe));
        } finally {
            await apiOrganizatorja.dispose();
            await apiKapetana.dispose();
        }

        await test.step("kapetan v brskalniku poišče turnir in odpre njegovo stran", async () => {
            await prijaviPrekUi(page, kapetan);
            await page.goto("/tournaments.html");
            await page.locator("#tournament-search").fill(imeTurnirja);

            await page.locator("#upcoming-tournaments .tournament-item", {hasText: imeTurnirja}).click();

            await expect(page).toHaveURL(/\/tournament\.html\?id=[0-9a-f]{24}$/);
            await expect(page.locator("#tournament-name")).toHaveText(imeTurnirja);
            await expect(page.locator("#signup-button")).toHaveText("SIGN UP");
            await expect(page.locator("#signup-button")).toBeEnabled();
        });

        await test.step("prijava ekipe", async () => {
            await page.locator("#signup-button").click();

            await expect(page.locator("#signup-message")).toHaveText("Your team has been registered successfully!");
            await expect(page.locator("#signup-button")).toHaveText("REGISTERED");
            await expect(page.locator("#signup-button")).toBeDisabled();
        });

        await test.step("ekipa je na seznamu prijavljenih", async () => {
            await page.locator('.tournament-tab[data-tab="teams"]').click();

            await expect(page.locator("#registered-teams .registered-team")).toHaveText(imeEkipe);
        });

        await test.step("po osvežitvi je prijava še vedno vidna", async () => {
            await page.reload();

            await expect(page.locator("#signup-button")).toHaveText("REGISTERED");

            await page.locator('.tournament-tab[data-tab="teams"]').click();
            await expect(page.locator("#registered-teams .registered-team")).toHaveText(imeEkipe);
        });
    });
});
