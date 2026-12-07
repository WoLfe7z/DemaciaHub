const {naloziStran, pocakaj, odgovor} = require("./helpers");

const ID_EKIPE = "665f1a2b3c4d5e6f7a8b9c0d";

function ekipaOdgovor() {
    return {
        ekipa: {_id: ID_EKIPE, name: "Demacia Knights", captainId: "u-zed"},
        kapetan: {_id: "u-zed", username: "Zed"},
        clani: [
            {_id: "u-zed", username: "Zed"},
            {_id: "u-ana", username: "ana"},
            {_id: "u-bor", username: "Bor"},
        ],
    };
}

async function odpriEkipo(iskanje) {
    window.history.pushState({}, "", "/team.html" + iskanje);
    naloziStran("team.html", "team.js");
    await pocakaj();
}

beforeEach(() => {
    global.fetch = jest.fn();
});

describe("team.js (profil ekipe)", () => {
    test("prikaze ime ekipe, kapetana in clane v vrstnem redu odgovora", async () => {
        fetch.mockReturnValue(odgovor(true, ekipaOdgovor()));

        await odpriEkipo("?id=" + ID_EKIPE);

        expect(fetch).toHaveBeenCalledTimes(1);
        expect(fetch.mock.calls[0][0]).toBe("/api/teams/" + ID_EKIPE);
        expect(fetch.mock.calls[0][1]).toEqual({credentials: "include"});
        expect(document.getElementById("team-name").textContent).toBe(
            "Demacia Knights",
        );
        expect(document.getElementById("team-captain").textContent).toBe("Zed");

        const imena = [...document.querySelectorAll("#team-members a")].map(
            (a) => a.textContent,
        );
        expect(imena).toEqual(["Zed", "ana", "Bor"]);
    });

    test("vsak clan je povezava na user.html z njegovim ID-jem", async () => {
        fetch.mockReturnValue(odgovor(true, ekipaOdgovor()));

        await odpriEkipo("?id=" + ID_EKIPE);

        const povezave = [...document.querySelectorAll("#team-members a")].map(
            (a) => a.getAttribute("href"),
        );
        expect(povezave).toEqual([
            "user.html?id=u-zed",
            "user.html?id=u-ana",
            "user.html?id=u-bor",
        ]);
    });

    test("znacka Captain je natanko ena in samo pri kapetanu", async () => {
        fetch.mockReturnValue(odgovor(true, ekipaOdgovor()));

        await odpriEkipo("?id=" + ID_EKIPE);

        const znacke = document.querySelectorAll("#team-members .captain-badge");
        expect(znacke).toHaveLength(1);
        expect(znacke[0].textContent).toBe("Captain");
        expect(znacke[0].closest("li").querySelector("a").textContent).toBe("Zed");
    });

    test("brez ID-ja prikaze Team not found. in ne poslje zahtevka", async () => {
        await odpriEkipo("");

        expect(fetch).not.toHaveBeenCalled();
        expect(document.getElementById("team-message").textContent).toBe(
            "Team not found.",
        );
    });

    test("odgovor 404 prikaze Team not found.", async () => {
        fetch.mockReturnValue(
            odgovor(false, {sporocilo: "Ekipa ne obstaja"}, 404),
        );

        await odpriEkipo("?id=" + ID_EKIPE);

        expect(document.getElementById("team-message").textContent).toBe(
            "Team not found.",
        );
        expect(document.querySelectorAll("#team-members li")).toHaveLength(0);
    });

    test("odgovor 400 prikaze Team not found.", async () => {
        fetch.mockReturnValue(
            odgovor(false, {sporocilo: "Neveljaven ID ekipe."}, 400),
        );

        await odpriEkipo("?id=abc");

        expect(document.getElementById("team-message").textContent).toBe(
            "Team not found.",
        );
    });

    test("odgovor 500 prikaze sporocilo o napaki", async () => {
        fetch.mockReturnValue(
            odgovor(false, {sporocilo: "Napaka pri pridobivanju ekipe."}, 500),
        );

        await odpriEkipo("?id=" + ID_EKIPE);

        expect(document.getElementById("team-message").textContent).toBe(
            "Failed to load team.",
        );
    });

    test("napaka omrezja prikaze sporocilo o napaki", async () => {
        fetch.mockReturnValue(Promise.reject(new Error("offline")));

        await odpriEkipo("?id=" + ID_EKIPE);

        expect(document.getElementById("team-message").textContent).toBe(
            "Failed to load team.",
        );
    });

    test("ime ekipe in clana z oznako <b> se prikaze kot besedilo", async () => {
        const telo = ekipaOdgovor();
        telo.ekipa.name = "<b>Ekipa</b>";
        telo.clani[1].username = "<b>ana</b>";
        fetch.mockReturnValue(odgovor(true, telo));

        await odpriEkipo("?id=" + ID_EKIPE);

        const ime = document.getElementById("team-name");
        expect(ime.textContent).toBe("<b>Ekipa</b>");
        expect(ime.querySelector("b")).toBeNull();

        const clani = document.getElementById("team-members");
        expect(clani.textContent).toContain("<b>ana</b>");
        expect(clani.querySelector("b")).toBeNull();
    });

    test("brez kapetana prikaze Unknown in nobene znacke", async () => {
        const telo = ekipaOdgovor();
        telo.kapetan = null;
        telo.clani = telo.clani.slice(1);
        fetch.mockReturnValue(odgovor(true, telo));

        await odpriEkipo("?id=" + ID_EKIPE);

        expect(document.getElementById("team-captain").textContent).toBe("Unknown");
        expect(document.querySelectorAll(".captain-badge")).toHaveLength(0);
    });
});
