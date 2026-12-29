const {expect} = require("@playwright/test");

async function prijaviPrekUi(page, {username, password}) {
    await page.goto("/index.html");

    await page.locator("#login-tab").click();
    await page.locator("#login-username").fill(username);
    await page.locator("#login-password").fill(password);
    await page.locator("#login-form .submit-btn").click();

    await expect(page).toHaveURL(/\/home\.html$/);
}

// Ločena seja za drugega uporabnika v istem testu.
function novKontekst(browser, testInfo, ime) {
    return browser.newContext({
        baseURL: testInfo.project.use.baseURL,
        recordVideo: {dir: testInfo.outputPath(`video-${ime}`)},
    });
}

module.exports = {prijaviPrekUi, novKontekst};
