const {test, expect} = require("@playwright/test");
const {
    novUporabnik,
    unikatnoImeEkipe,
    registrirajPrekApi,
    registrirajInPrijavi,
    ustvariEkipoPrekApi,
    prijaviPrekUi,
    novKontekst,
} = require("../helpers");

test.describe("Povabila v ekipo", () => {
    test("kapetan povabi igralca, ta povabilo sprejme in nato zapusti ekipo", async ({page, request, browser}, testInfo) => {
        const kapetan = novUporabnik("kapetan");
        const igralec = novUporabnik("igralec");
        const imeEkipe = unikatnoImeEkipe();

        // priprava podatkov: kapetan z ekipo (seja se deli s stranjo `page`) in drugi uporabnik
        await registrirajInPrijavi(page.request, kapetan);
        const ekipa = await ustvariEkipoPrekApi(page.request, imeEkipe);
        await registrirajPrekApi(request, igralec);

        const kontekstIgralca = await novKontekst(browser, testInfo, "igralec");

        try {
            const stranIgralca = await kontekstIgralca.newPage();

            await test.step("kapetan pošlje povabilo prek obrazca", async () => {
                await page.goto("/profile.html");
                await expect(page.locator("#current-team-name")).toHaveText(imeEkipe);

                await page.locator("#invite-username").fill(igralec.username);
                await page.locator('#invite-form button[type="submit"]').click();

                await expect(page.locator("#invite-message")).toHaveClass(/success/);
                await expect(page.locator("#invite-message")).toHaveText("Povabilo je bilo uspešno poslano.");
            });

            await test.step("igralec vidi povabilo in ga sprejme", async () => {
                await prijaviPrekUi(stranIgralca, igralec);
                await stranIgralca.goto("/profile.html");

                const povabilo = stranIgralca.locator("#invitations-list .invitation-item", {hasText: imeEkipe});
                await expect(povabilo).toBeVisible();
                await povabilo.getByRole("button", {name: "ACCEPT"}).click();

                // po sprejemu se stran osveži in prikaže ekipo kot člansko
                await expect(stranIgralca.locator("#current-team-name")).toHaveText(imeEkipe);
                await expect(stranIgralca.locator("#current-team-role")).toHaveText("Team Member");
                await expect(stranIgralca.locator("#invite-section")).toBeHidden();
                await expect(stranIgralca.locator("#leave-team-button")).toBeVisible();
            });

            await test.step("profil ekipe prikazuje oba člana, kapetan je prvi", async () => {
                await stranIgralca.locator("#team-profile-link").click();
                await expect(stranIgralca).toHaveURL(new RegExp(`/team\\.html\\?id=${ekipa.id}$`));

                const clani = stranIgralca.locator("#team-members li");
                await expect(clani).toHaveCount(2);
                await expect(clani.nth(0)).toContainText(kapetan.username);
                await expect(clani.nth(0).locator(".captain-badge")).toHaveText("Captain");
                await expect(clani.nth(1)).toContainText(igralec.username);
                await expect(clani.nth(1).locator(".captain-badge")).toHaveCount(0);
            });

            await test.step("igralec zapusti ekipo", async () => {
                await stranIgralca.goto("/profile.html");
                await stranIgralca.locator("#leave-team-button").click();

                // po odhodu se stran osveži in igralec nima več ekipe
                await expect(stranIgralca.locator("#no-team")).toBeVisible();
                await expect(stranIgralca.locator("#has-team")).toBeHidden();
            });

            await test.step("po osvežitvi ima ekipa spet samo kapetana", async () => {
                await page.goto(`/team.html?id=${ekipa.id}`);
                await page.reload();

                const clani = page.locator("#team-members li");
                await expect(clani).toHaveCount(1);
                await expect(clani.first()).toContainText(kapetan.username);
            });
        } finally {
            await kontekstIgralca.close();
        }
    });
});
