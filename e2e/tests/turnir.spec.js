const {test, expect} = require("@playwright/test");
const {
    novUporabnik,
    unikatnoImeTurnirja,
    datumZaVnos,
    pripona,
    registrirajPrekApi,
    prijaviPrekUi,
} = require("../helpers");

test.describe("Turnirji", () => {
    test("organizator ustvari turnir, ga najde z iskanjem in odpre njegovo stran", async ({page}) => {
        const organizator = novUporabnik("organizator");
        const imeTurnirja = unikatnoImeTurnirja();

        await registrirajPrekApi(page.request, organizator);

        await test.step("ustvarjanje turnirja prek obrazca", async () => {
            await prijaviPrekUi(page, organizator);
            await page.goto("/create-tournament.html");

            await page.locator("#name").fill(imeTurnirja);
            await page.locator("#startDate").fill(datumZaVnos());
            await page.locator("#maxTeams").fill("4");
            await page.locator("#description").fill("Opis E2E turnirja");
            await page.locator("#rules").fill("Pravila E2E turnirja");
            await page.locator('#tournament-form button[type="submit"]').click();

            await expect(page.locator("#tournament-message")).toHaveText("Tournament created successfully!");
        });

        const kartica = page.locator("#upcoming-tournaments .tournament-item", {hasText: imeTurnirja});

        await test.step("iskanje po imenu najde turnir med prihajajočimi", async () => {
            await page.goto("/tournaments.html");
            await page.locator("#tournament-search").fill(imeTurnirja);

            await expect(kartica).toBeVisible();
            await expect(kartica).toContainText("Upcoming");
            await expect(kartica).toContainText("Max teams: 4");
        });

        await test.step("iskanje po neobstoječem imenu prikaže sporočilo", async () => {
            await page.locator("#tournament-search").fill(`neobstojec-${pripona()}`);

            await expect(page.locator("#no-results")).toBeVisible();
            await expect(page.locator("#no-results")).toHaveText("No tournaments found.");
        });

        await test.step("po osvežitvi strani je turnir spet najden", async () => {
            await page.reload();
            await page.locator("#tournament-search").fill(imeTurnirja);

            await expect(kartica).toBeVisible();
        });

        await test.step("stran turnirja prikazuje vneseno vsebino", async () => {
            await kartica.click();

            await expect(page).toHaveURL(/\/tournament\.html\?id=[0-9a-f]{24}$/);
            await expect(page.locator("#overview-name")).toHaveText(imeTurnirja);
            await expect(page.locator("#overview-description")).toHaveText("Opis E2E turnirja");
            await expect(page.locator("#overview-rules")).toHaveText("Pravila E2E turnirja");
            await expect(page.locator("#overview-teams")).toHaveText("4");
        });
    });
});
