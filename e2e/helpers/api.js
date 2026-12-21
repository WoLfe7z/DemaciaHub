const {expect} = require("@playwright/test");
const {novUporabnik} = require("./podatki");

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

module.exports = {
    registrirajPrekApi,
    prijaviPrekApi,
    registrirajInPrijavi,
    ustvariEkipoPrekApi,
};
