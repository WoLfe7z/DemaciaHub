/* global require, module, process */
const fs = require("fs");

const OZNAKA = "<!-- e2e-porocilo -->";
const DATOTEKA = "e2e/rezultati.json";
const NAJVEC_NAPAK = 10;
const NAJVEC_ZNAKOV_NAPAKE = 600;

// ANSI barve iz izpisa Playwrighta
// eslint-disable-next-line no-control-regex
const odstraniBarve = (besedilo) => besedilo.replace(/\u001b\[[0-9;]*m/g, "");

// Rekurzivno zbere teste, ki so padli ("unexpected") ali so bili nestabilni ("flaky")
function zberiTeste(suite, pot, rezultat) {
    const novaPot = suite.title && !suite.title.endsWith(".js") ? [...pot, suite.title] : pot;
    for (const spec of suite.specs || []) {
        for (const test of spec.tests || []) {
            if (test.status === "unexpected" || test.status === "flaky") {
                const napaka = test.results
                    .map((r) => r.error && r.error.message)
                    .find(Boolean);
                rezultat.push({
                    naslov: [...novaPot, spec.title].join(" › "),
                    datoteka: spec.file,
                    status: test.status,
                    napaka: napaka ? odstraniBarve(napaka).slice(0, NAJVEC_ZNAKOV_NAPAKE) : "",
                });
            }
        }
    }
    for (const podsuite of suite.suites || []) {
        zberiTeste(podsuite, novaPot, rezultat);
    }
}

function sestaviTelo({ uspeh, porocilo, urlPoteka, urlArtefakta }) {
    const vrstice = [OZNAKA, "## E2E testi (Playwright)", ""];

    if (!porocilo) {
        vrstice.push(
            ":x: Testi se niso izvedli ali poročila ni mogoče prebrati (npr. napaka pri namestitvi).",
            "",
            `[Poglej izpis zagona](${urlPoteka})`
        );
        return vrstice.join("\n");
    }

    const { expected = 0, unexpected = 0, flaky = 0, skipped = 0 } = porocilo.stats;
    const trajanje = Math.round((porocilo.stats.duration || 0) / 1000);
    vrstice.push(
        uspeh ? ":white_check_mark: **Vsi E2E testi so uspeli.**" : ":x: **E2E testi so padli.**",
        "",
        "| Uspešni | Neuspešni | Nestabilni | Preskočeni | Trajanje |",
        "| ------- | --------- | ---------- | ---------- | -------- |",
        `| ${expected} | ${unexpected} | ${flaky} | ${skipped} | ${trajanje} s |`
    );

    const padli = [];
    for (const suite of porocilo.suites || []) {
        zberiTeste(suite, [], padli);
    }
    if (padli.length > 0) {
        vrstice.push("", "### Neuspeli testi", "");
        for (const t of padli.slice(0, NAJVEC_NAPAK)) {
            vrstice.push(`- **${t.naslov}** (\`${t.datoteka}\`, ${t.status})`);
            if (t.napaka) {
                vrstice.push("  ```", ...t.napaka.split("\n").map((v) => `  ${v}`), "  ```");
            }
        }
        if (padli.length > NAJVEC_NAPAK) {
            vrstice.push(`- … in še ${padli.length - NAJVEC_NAPAK} drugih`);
        }
    }

    if (!uspeh) {
        vrstice.push(
            "",
            "### Videoposnetki in poročilo",
            "",
            urlArtefakta
                ? `Videoposnetki neuspelih testov, sledi (trace) in HTML poročilo so v artefaktu [e2e-porocilo](${urlArtefakta}).`
                : `Videoposnetki neuspelih testov so v artefaktu \`e2e-porocilo\` na strani [zagona](${urlPoteka}).`,
            "",
            "Lokalni ogled sledi: `npx playwright show-trace <trace.zip>` v mapi `e2e/`."
        );
    }

    vrstice.push("", `[Zagon cevovoda](${urlPoteka})`);
    return vrstice.join("\n");
}

module.exports = async ({ github, context, core }) => {
    const uspeh = process.env.E2E_IZID === "success";
    const urlPoteka = `${context.serverUrl}/${context.repo.owner}/${context.repo.repo}/actions/runs/${context.runId}`;
    const urlArtefakta = process.env.URL_ARTEFAKTA || "";

    let porocilo = null;
    try {
        porocilo = JSON.parse(fs.readFileSync(DATOTEKA, "utf8"));
    } catch (napaka) {
        core.warning(`Poročila ${DATOTEKA} ni mogoče prebrati: ${napaka.message}`);
    }

    const telo = sestaviTelo({ uspeh, porocilo, urlPoteka, urlArtefakta });
    await core.summary.addRaw(telo).write();

    const { owner, repo } = context.repo;
    const issue_number = context.payload.pull_request.number;
    const komentarji = await github.paginate(github.rest.issues.listComments, {
        owner,
        repo,
        issue_number,
    });
    const obstojec = komentarji.find((k) => k.body && k.body.includes(OZNAKA));

    if (obstojec) {
        await github.rest.issues.updateComment({ owner, repo, comment_id: obstojec.id, body: telo });
    } else {
        await github.rest.issues.createComment({ owner, repo, issue_number, body: telo });
    }
};
