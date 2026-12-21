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
    novUporabnik,
};
