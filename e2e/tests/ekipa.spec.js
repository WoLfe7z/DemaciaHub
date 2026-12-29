const {test, expect} = require("@playwright/test");
const {
    novUporabnik,
    unikatnoImeEkipe,
    registrirajPrekApi,
    prijaviPrekUi,
} = require("../helpers");

test.describe("Ekipe", () => {
    test("igralec ustvari ekipo in jo vidi na profilu in na javnem profilu ekipe", async ({page}) => {
        const kapetan = novUporabnik("kapetan");
        const imeEkipe = unikatnoImeEkipe();

        await registrirajPrekApi(page.request, kapetan);

        await test.step("prijava in profil brez ekipe", async () => {
            await prijaviPrekUi(page, kapetan);
            await page.goto("/profile.html");

            await expect(page.locator("#no-team")).toBeVisible();
            await expect(page.locator("#has-team")).toBeHidden();
        });

        await test.step("ustvarjanje ekipe prek obrazca", async () => {
            await page.locator("#show-create-team").click();
            await page.locator("#team-name").fill(imeEkipe);
            await page.locator('#create-team-form button[type="submit"]').click();

            await expect(page.locator("#team-message")).toHaveText("Team created successfully!");
            await expect(page.locator("#current-team-name")).toHaveText(imeEkipe);
            await expect(page.locator("#current-team-role")).toHaveText("Team Captain X");

            // kapetan lahko vabi igralce, ekipe pa ne more zapustiti
            await expect(page.locator("#invite-section")).toBeVisible();
            await expect(page.locator("#leave-team-button")).toBeHidden();
        });

        await test.step("javni profil ekipe prikazuje kapetana z značko", async () => {
            await page.locator("#team-profile-link").click();

            await expect(page).toHaveURL(/\/team\.html\?id=[0-9a-f]{24}$/);
            await expect(page.locator("#team-name")).toHaveText(imeEkipe);
            await expect(page.locator("#team-captain")).toHaveText(kapetan.username);

            const clani = page.locator("#team-members li");
            await expect(clani).toHaveCount(1);
            await expect(clani.first()).toContainText(kapetan.username);
            await expect(clani.first().locator(".captain-badge")).toHaveText("Captain");
        });

        await test.step("po osvežitvi ekipa ostane", async () => {
            await page.goto("/profile.html");
            await page.reload();

            await expect(page.locator("#current-team-name")).toHaveText(imeEkipe);
            await expect(page.locator("#current-team-role")).toHaveText("Team Captain");
        });
    });
});
