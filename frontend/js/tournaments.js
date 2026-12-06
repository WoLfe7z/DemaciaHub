const API_URL = "/api";
const ZAKASNITEV_ISKANJA = 300;

let zadnjiKlic = 0;

function jeTekoci(turnir) {
    return new Date(turnir.startDate) <= new Date();
}

function prikaziPrazenRezultat(prazen) {
    document.getElementById("ongoing-section").classList.toggle("hidden", prazen);
    document.getElementById("upcoming-section").classList.toggle("hidden", prazen);
    document.getElementById("no-results").classList.toggle("hidden", !prazen);
}

async function naloziTurnirje(izraz = "") {
    const ongoing = document.getElementById("ongoing-tournaments");
    const upcoming = document.getElementById("upcoming-tournaments");

    zadnjiKlic++;
    const stevilkaKlica = zadnjiKlic;

    let url = API_URL + "/tournaments";
    if (izraz !== "") {
        url += "?search=" + encodeURIComponent(izraz);
    }

    try {
        const odgovor = await fetch(url, {
            credentials: "include"
        });

        const turnirji = await odgovor.json();

        if (stevilkaKlica !== zadnjiKlic) {
            return;
        }

        if (!odgovor.ok) {
            throw new Error(turnirji.sporocilo);
        }

        ongoing.replaceChildren();
        upcoming.replaceChildren();

        prikaziPrazenRezultat(izraz !== "" && turnirji.length === 0);

        for (const turnir of turnirji) {
            const tekoci = jeTekoci(turnir);

            const kartica = document.createElement("a");
            kartica.className = "tournament-item";
            kartica.href = "tournament.html?id=" + turnir._id;

            const ime = document.createElement("h3");
            ime.textContent = turnir.name;

            const status = document.createElement("p");
            status.className = "tournament-status";
            status.textContent = tekoci ? "Ongoing" : "Upcoming";

            const opis = document.createElement("p");
            opis.textContent = turnir.description;

            const datum = document.createElement("p");
            datum.textContent = "Start: " +
                new Date(turnir.startDate).toLocaleString("en-GB");

            const ekipe = document.createElement("p");
            ekipe.textContent = "Max teams: " + turnir.maxTeams;

            kartica.appendChild(ime);
            kartica.appendChild(status);
            kartica.appendChild(opis);
            kartica.appendChild(datum);
            kartica.appendChild(ekipe);

            if (tekoci) {
                ongoing.appendChild(kartica);
            } else {
                upcoming.appendChild(kartica);
            }
        }

        if (ongoing.children.length === 0) {
            ongoing.textContent = "No ongoing tournaments.";
        }

        if (upcoming.children.length === 0) {
            upcoming.textContent = "No upcoming tournaments.";
        }

    } catch (error) {
        if (stevilkaKlica !== zadnjiKlic) {
            return;
        }

        prikaziPrazenRezultat(false);
        ongoing.textContent = error.message;
        upcoming.textContent = error.message;
    }
}

const iskalnoPolje = document.getElementById("tournament-search");
let casovnikIskanja = null;

iskalnoPolje.addEventListener("input", () => {
    clearTimeout(casovnikIskanja);
    casovnikIskanja = setTimeout(() => {
        naloziTurnirje(iskalnoPolje.value.trim());
    }, ZAKASNITEV_ISKANJA);
});

naloziTurnirje();


naloziTurnirje();
