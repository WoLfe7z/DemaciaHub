const {naloziStran, pocakaj, odgovor} = require("./helpers");

const ID_UPORABNIKA = "665f1a2b3c4d5e6f7a8b9c01";
const ID_EKIPE = "665f1a2b3c4d5e6f7a8b9c0d";

async function odpriUporabnika(iskanje) {
    window.history.pushState({}, "", "/user.html" + iskanje);
    naloziStran("user.html", "user.js");
    await pocakaj();
}

beforeEach(() => {
    global.fetch = jest.fn();
});

describe("user.js (javni profil clana)", () => {
    test("prikaze uporabnisko ime in povezavo na ekipo", async () => {
        fetch.mockReturnValue(
            odgovor(true, {
                uporabnik: {_id: ID_UPORABNIKA, username: "Garen"},
                ekipa: {_id: ID_EKIPE, name: "Demacia Knights"},
            }),
        );

        await odpriUporabnika("?id=" + ID_UPORABNIKA);

        expect(fetch).toHaveBeenCalledTimes(1);
        expect(fetch.mock.calls[0][0]).toBe("/api/users/" + ID_UPORABNIKA);
        expect(fetch.mock.calls[0][1]).toEqual({credentials: "include"});
        expect(document.getElementById("user-name").textContent).toBe("Garen");

        const povezava = document.querySelector("#user-team a");
        expect(povezava.textContent).toBe("Demacia Knights");
        expect(povezava.getAttribute("href")).toBe("team.html?id=" + ID_EKIPE);
    });

    test("uporabnik brez ekipe prikaze No team.", async () => {
        fetch.mockReturnValue(
            odgovor(true, {
                uporabnik: {_id: ID_UPORABNIKA, username: "Lux"},
                ekipa: null,
            }),
        );

        await odpriUporabnika("?id=" + ID_UPORABNIKA);

        expect(document.getElementById("user-team").textContent).toBe("No team.");
        expect(document.querySelector("#user-team a")).toBeNull();
    });

    test("brez ID-ja prikaze User not found. in ne poslje zahtevka", async () => {
        await odpriUporabnika("");

        expect(fetch).not.toHaveBeenCalled();
        expect(document.getElementById("user-message").textContent).toBe(
            "User not found.",
        );
    });

    test("odgovor 404 prikaze User not found.", async () => {
        fetch.mockReturnValue(
            odgovor(false, {sporocilo: "Uporabnik ne obstaja."}, 404),
        );

        await odpriUporabnika("?id=" + ID_UPORABNIKA);

        expect(document.getElementById("user-message").textContent).toBe(
            "User not found.",
        );
    });

    test("odgovor 500 prikaze sporocilo o napaki", async () => {
        fetch.mockReturnValue(
            odgovor(false, {sporocilo: "Napaka pri pridobivanju uporabnika."}, 500),
        );

        await odpriUporabnika("?id=" + ID_UPORABNIKA);

        expect(document.getElementById("user-message").textContent).toBe(
            "Failed to load user.",
        );
    });

    test("ime uporabnika in ekipe z oznako <b> se prikaze kot besedilo", async () => {
        fetch.mockReturnValue(
            odgovor(true, {
                uporabnik: {_id: ID_UPORABNIKA, username: "<b>Garen</b>"},
                ekipa: {_id: ID_EKIPE, name: "<b>Ekipa</b>"},
            }),
        );

        await odpriUporabnika("?id=" + ID_UPORABNIKA);

        const ime = document.getElementById("user-name");
        expect(ime.textContent).toBe("<b>Garen</b>");
        expect(ime.querySelector("b")).toBeNull();
        expect(document.querySelector("#user-team a").textContent).toBe(
            "<b>Ekipa</b>",
        );
        expect(document.querySelector("#user-team b")).toBeNull();
    });
});
