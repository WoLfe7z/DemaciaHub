const {naloziStran, pocakaj, odgovor} = require("./helpers");

const ID_UPORABNIKA = "665f1a2b3c4d5e6f7a8b9c01";
const ID_EKIPE = "665f1a2b3c4d5e6f7a8b9c0d";

beforeEach(() => {
    global.fetch = jest.fn((url) => {
        if (url === "/api/auth/me") {
            return odgovor(true, {
                uporabnik: {
                    id: ID_UPORABNIKA,
                    username: "Garen",
                    email: "garen@example.com",
                    teamId: ID_EKIPE,
                },
            });
        }

        if (url === "/api/teams/" + ID_EKIPE) {
            return odgovor(true, {
                ekipa: {
                    _id: ID_EKIPE,
                    name: "Demacia Knights",
                    captainId: ID_UPORABNIKA,
                },
                kapetan: {_id: ID_UPORABNIKA, username: "Garen"},
                clani: [{_id: ID_UPORABNIKA, username: "Garen"}],
            });
        }

        if (url === "/api/teams/invites/my") {
            return odgovor(true, []);
        }

        return odgovor(false, {sporocilo: "Neznana pot."}, 404);
    });
});

describe("app.js (stran profila)", () => {
    test("prikaze ime ekipe in povezavo na profil ekipe", async () => {
        window.history.pushState({}, "", "/profile.html");
        naloziStran("profile.html", "app.js");
        await pocakaj();

        expect(document.getElementById("current-team-name").textContent).toBe(
            "Demacia Knights",
        );

        const povezava = document.getElementById("team-profile-link");
        expect(povezava.getAttribute("href")).toBe("team.html?id=" + ID_EKIPE);
        expect(povezava.textContent).toBe("View team profile");
        expect(document.getElementById("has-team").classList.contains("hidden")).toBe(
            false,
        );
    });
});
