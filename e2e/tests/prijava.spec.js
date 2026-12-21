const {test, expect} = require("@playwright/test");
const {novUporabnik, prijaviPrekUi} = require("../helpers");

test.describe("Registracija in prijava", () => {
    test("nov uporabnik se registrira, odjavi, ponovno prijavi in vidi svoj profil", async ({page}) => {
        const uporabnik = novUporabnik("prijava");

        await test.step("registracija prek obrazca", async () => {
            await page.goto("/index.html");
            await page.locator("#register-tab").click();
            await expect(page.locator("#register-form")).toBeVisible();

            await page.locator("#register-username").fill(uporabnik.username);
            await page.locator("#register-email").fill(uporabnik.email);
            await page.locator("#register-password").fill(uporabnik.password);
            await page.locator("#register-form .submit-btn").click();

            // po uspehu se prikaže obrazec za prijavo z vnesenim imenom
            await expect(page.locator("#form-message")).toHaveClass(/success/);
            await expect(page.locator("#login-form")).toBeVisible();
            await expect(page.locator("#login-username")).toHaveValue(uporabnik.username);
        });

        await test.step("prva prijava in prikaz profila", async () => {
            await prijaviPrekUi(page, uporabnik);

            await page.goto("/profile.html");
            await expect(page.locator("#profile-username")).toHaveText(uporabnik.username);
        });

        await test.step("odjava", async () => {
            await page.locator("#logout-button").click();
            await expect(page).toHaveURL(/\/index\.html$/);

            // brez seje profil preusmeri nazaj na prijavo
            await page.goto("/profile.html");
            await expect(page).toHaveURL(/\/index\.html$/);
        });

        await test.step("ponovna prijava", async () => {
            await prijaviPrekUi(page, uporabnik);
            await page.goto("/profile.html");
        });

        await test.step("profil po osvežitvi prikazuje pravilne podatke", async () => {
            await page.reload();

            await expect(page).toHaveURL(/\/profile\.html$/);
            await expect(page.locator("#profile-username")).toHaveText(uporabnik.username);
            await expect(page.locator("#profile-email")).toHaveText(uporabnik.email);
        });
    });
});
