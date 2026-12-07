const API_URL = "/api";
const teamId = new URLSearchParams(window.location.search).get("id");

const imeEkipe = document.getElementById("team-name");
const kapetanEkipe = document.getElementById("team-captain");
const seznamClanov = document.getElementById("team-members");
const sporociloEkipe = document.getElementById("team-message");

function prikaziNapako(besedilo) {
    imeEkipe.textContent = "Team profile";
    sporociloEkipe.textContent = besedilo;
    sporociloEkipe.className = "form-message error";
}

function ustvariClana(clan, kapetanId) {
    const element = document.createElement("li");

    const povezava = document.createElement("a");
    povezava.href = "user.html?id=" + encodeURIComponent(clan._id);
    povezava.textContent = clan.username;
    element.appendChild(povezava);

    if (kapetanId !== null && String(clan._id) === kapetanId) {
        const znacka = document.createElement("span");
        znacka.className = "captain-badge";
        znacka.textContent = "Captain";
        element.appendChild(znacka);
    }

    return element;
}

async function naloziEkipo() {
    if (!teamId) {
        prikaziNapako("Team not found.");
        return;
    }

    try {
        const odgovor = await fetch(
            API_URL + "/teams/" + encodeURIComponent(teamId),
            {credentials: "include"},
        );

        if (odgovor.status === 400 || odgovor.status === 404) {
            prikaziNapako("Team not found.");
            return;
        }

        if (!odgovor.ok) {
            throw new Error("Failed to load team.");
        }

        const rezultat = await odgovor.json();
        const kapetan = rezultat.kapetan;
        const kapetanId = kapetan ? String(kapetan._id) : null;

        imeEkipe.textContent = rezultat.ekipa.name;
        kapetanEkipe.textContent = kapetan ? kapetan.username : "Unknown";

        seznamClanov.replaceChildren();

        for (const clan of rezultat.clani) {
            seznamClanov.appendChild(ustvariClana(clan, kapetanId));
        }
    } catch (error) {
        prikaziNapako("Failed to load team.");
    }
}

naloziEkipo();
