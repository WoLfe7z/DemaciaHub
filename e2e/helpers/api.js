const {expect} = require("@playwright/test");
const {novUporabnik, zacetekTurnirja} = require("./podatki");

async function registrirajPrekApi(request, uporabnik = novUporabnik()) {
    const odgovor = await request.post("/api/auth/register", {
        data: uporabnik,
    });

    expect(odgovor.status(), "registracija prek API-ja").toBe(201);

    return uporabnik;
}

async function prijaviPrekApi(request, {username, password}) {
    const odgovor = await request.post("/api/auth/login", {
        data: {username, password},
    });

    expect(odgovor.status(), "prijava prek API-ja").toBe(200);
}

async function registrirajInPrijavi(request, uporabnik) {
    const ustvarjen = await registrirajPrekApi(request, uporabnik);
    await prijaviPrekApi(request, ustvarjen);

    return ustvarjen;
}

async function ustvariEkipoPrekApi(request, ime) {
    const odgovor = await request.post("/api/teams", {
        data: {name: ime},
    });

    expect(odgovor.status(), "ustvarjanje ekipe prek API-ja").toBe(201);

    const telo = await odgovor.json();

    return {id: telo.ekipa._id, name: telo.ekipa.name};
}

// Samostojen API kontekst z lastno sejo (piškotki se ne delijo z brskalnikom).
function novApiKontekst(playwright, testInfo) {
    return playwright.request.newContext({baseURL: testInfo.project.use.baseURL});
}

async function ustvariTurnirPrekApi(request, {name, maxTeams = 4, dni = 5} = {}) {
    const odgovor = await request.post("/api/tournaments", {
        data: {
            name,
            description: "Opis E2E turnirja",
            rules: "Pravila E2E turnirja",
            maxTeams,
            startDate: zacetekTurnirja(dni).toISOString(),
        },
    });

    expect(odgovor.status(), "ustvarjanje turnirja prek API-ja").toBe(201);

    const telo = await odgovor.json();

    return {id: telo.turnir._id, name: telo.turnir.name};
}

// Kapetan povabi uporabnika, ta povabilo sprejme (vse prek API-ja, brez brskalnika).
async function dodajClanaPrekApi(playwright, testInfo, requestKapetana, ekipaId, clan) {
    await registrirajPrekApi(requestKapetana, clan);

    const povabilo = await requestKapetana.post(`/api/teams/${ekipaId}/invites`, {
        data: {username: clan.username},
    });
    expect(povabilo.status(), "povabilo prek API-ja").toBe(201);

    const requestClana = await novApiKontekst(playwright, testInfo);

    try {
        await prijaviPrekApi(requestClana, clan);

        const odgovor = await requestClana.get("/api/teams/invites/my");
        const povabila = await odgovor.json();
        const najdeno = povabila.find((p) => String(p.teamId._id) === String(ekipaId));
        expect(najdeno, "povabilo v seznamu čakajočih").toBeTruthy();

        const sprejem = await requestClana.patch(`/api/teams/invites/${najdeno._id}/accept`);
        expect(sprejem.status(), "sprejem povabila prek API-ja").toBe(200);
    } finally {
        await requestClana.dispose();
    }
}

// Ekipa s kapetanom in štirimi člani (skupaj 5, kolikor jih zahteva prijava na turnir).
async function ustvariEkipoSPetimiClani(playwright, testInfo, requestKapetana, ime) {
    const kapetan = await registrirajInPrijavi(requestKapetana, novUporabnik("kapetan"));
    const ekipa = await ustvariEkipoPrekApi(requestKapetana, ime);

    for (let i = 1; i <= 4; i++) {
        await dodajClanaPrekApi(playwright, testInfo, requestKapetana, ekipa.id, novUporabnik(`clan${i}`));
    }

    return {kapetan, ekipa};
}

module.exports = {
    registrirajPrekApi,
    prijaviPrekApi,
    registrirajInPrijavi,
    ustvariEkipoPrekApi,
    novApiKontekst,
    ustvariTurnirPrekApi,
    dodajClanaPrekApi,
    ustvariEkipoSPetimiClani,
};
