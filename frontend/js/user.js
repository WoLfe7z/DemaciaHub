const API_URL = "/api";
const userId = new URLSearchParams(window.location.search).get("id");

const imeUporabnika = document.getElementById("user-name");
const ekipaUporabnika = document.getElementById("user-team");
const sporociloUporabnika = document.getElementById("user-message");

function prikaziNapako(besedilo) {
    imeUporabnika.textContent = "Player profile";
    sporociloUporabnika.textContent = besedilo;
    sporociloUporabnika.className = "form-message error";
}

async function naloziUporabnika() {
    if (!userId) {
        prikaziNapako("User not found.");
        return;
    }

    try {
        const odgovor = await fetch(
            API_URL + "/users/" + encodeURIComponent(userId),
            {credentials: "include"},
        );

        if (odgovor.status === 400 || odgovor.status === 404) {
            prikaziNapako("User not found.");
            return;
        }

        if (!odgovor.ok) {
            throw new Error("Failed to load user.");
        }

        const rezultat = await odgovor.json();

        imeUporabnika.textContent = rezultat.uporabnik.username;
        ekipaUporabnika.replaceChildren();

        if (rezultat.ekipa) {
            const povezava = document.createElement("a");
            povezava.href =
                "team.html?id=" + encodeURIComponent(rezultat.ekipa._id);
            povezava.textContent = rezultat.ekipa.name;
            ekipaUporabnika.appendChild(povezava);
        } else {
            ekipaUporabnika.textContent = "No team.";
        }
    } catch (error) {
        prikaziNapako("Failed to load user.");
    }
}

naloziUporabnika();
