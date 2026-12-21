const crypto = require("crypto");

// Naključna pripona, da se podatki med zagoni ne podvajajo in testom ni treba čistiti baze.
function pripona() {
    return Date.now().toString(36) + crypto.randomBytes(3).toString("hex");
}

// Uporabniško ime ima v modelu User največ 30 znakov.
function unikatnoUporabniskoIme(predpona = "e2e") {
    return `${predpona}_${pripona()}`.slice(0, 30);
}

function unikatnoImeEkipe(predpona = "E2E ekipa") {
    return `${predpona} ${pripona()}`;
}

function unikatnoImeTurnirja(predpona = "E2E turnir") {
    return `${predpona} ${pripona()}`;
}

// Začetek turnirja v prihodnosti (privzeto čez 5 dni ob 18:00), da so prijave še odprte
function zacetekTurnirja(dni = 5) {
    const datum = new Date(Date.now() + dni * 24 * 60 * 60 * 1000);
    datum.setHours(18, 0, 0, 0);

    return datum;
}

// Vrednost za polje datetime-local (YYYY-MM-DDTHH:mm, lokalni čas).
function datumZaVnos(dni = 5) {
    const datum = zacetekTurnirja(dni);
    const dvomestno = (n) => String(n).padStart(2, "0");

    return `${datum.getFullYear()}-${dvomestno(datum.getMonth() + 1)}-${dvomestno(datum.getDate())}T18:00`;
}

function novUporabnik(predpona) {
    const username = unikatnoUporabniskoIme(predpona);

    return {
        username,
        email: `${username}@e2e.test`,
        password: "Geslo123!",
    };
}

module.exports = {
    pripona,
    unikatnoUporabniskoIme,
    unikatnoImeEkipe,
    unikatnoImeTurnirja,
    zacetekTurnirja,
    datumZaVnos,
    novUporabnik,
};
