const {naloziStran, pocakaj, odgovor} = require("./helpers");

const URA = 60 * 60 * 1000;

function turnir(ime, startCez) {
    return {
        _id: "id-" + ime,
        name: ime,
        description: "Opis " + ime,
        maxTeams: 8,
        startDate: new Date(Date.now() + startCez).toISOString(),
    };
}

beforeEach(() => {
    global.fetch = jest.fn();
});

describe("tournaments.js (seznam turnirjev)", () => {
    test("razvrsti turnirje na tekoce in prihajajoce", async () => {
        fetch.mockReturnValue(
            odgovor(true, [turnir("Danes", -1 * URA), turnir("Kmalu", 48 * URA)]),
        );

        naloziStran("tournaments.html", "tournaments.js");
        await pocakaj();

        const tekoci = document.getElementById("ongoing-tournaments");
        const prihajajoci = document.getElementById("upcoming-tournaments");

        expect(tekoci.textContent).toContain("Danes");
        expect(prihajajoci.textContent).toContain("Kmalu");
        expect(prihajajoci.textContent).not.toContain("Danes");
    });

    test("kartica turnirja povezuje na tournament.html z ID-jem", async () => {
        fetch.mockReturnValue(odgovor(true, [turnir("Kmalu", 48 * URA)]));

        naloziStran("tournaments.html", "tournaments.js");
        await pocakaj();

        const povezava = document.querySelector("#upcoming-tournaments a");
        expect(povezava.getAttribute("href")).toBe("tournament.html?id=id-Kmalu");
    });

    test("brez turnirjev prikaze ustrezni sporocili", async () => {
        fetch.mockReturnValue(odgovor(true, []));

        naloziStran("tournaments.html", "tournaments.js");
        await pocakaj();

        expect(document.getElementById("ongoing-tournaments").textContent).toBe(
            "No ongoing tournaments.",
        );
        expect(document.getElementById("upcoming-tournaments").textContent).toBe(
            "No upcoming tournaments.",
        );
    });

    test("napaka pri nalaganju se prikaze v obeh seznamih", async () => {
        fetch.mockReturnValue(odgovor(false, {sporocilo: "Napaka streznika."}));

        naloziStran("tournaments.html", "tournaments.js");
        await pocakaj();

        expect(document.getElementById("ongoing-tournaments").textContent).toBe(
            "Napaka streznika.",
        );
    });
});

describe("tournaments.js (iskanje turnirjev)", () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    async function naloziInPocakaj() {
        naloziStran("tournaments.html", "tournaments.js");
        await jest.advanceTimersByTimeAsync(0);
        fetch.mockClear();
    }

    function vnesi(besedilo) {
        const polje = document.getElementById("tournament-search");
        polje.value = besedilo;
        polje.dispatchEvent(new Event("input"));
    }

    function jeSkrit(id) {
        return document.getElementById(id).classList.contains("hidden");
    }

    test("iskalno polje ni onemogoceno", async () => {
        fetch.mockReturnValue(odgovor(true, []));
        await naloziInPocakaj();

        expect(document.getElementById("tournament-search").disabled).toBe(false);
    });

    test("vnos po 300 ms poslje en zahtevek z URL-kodiranim izrazom", async () => {
        fetch.mockReturnValue(odgovor(true, []));
        await naloziInPocakaj();

        vnesi("a");
        vnesi("a b");
        vnesi("a b&c");
        await jest.advanceTimersByTimeAsync(299);
        expect(fetch).not.toHaveBeenCalled();

        await jest.advanceTimersByTimeAsync(1);
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(fetch.mock.calls[0][0]).toBe("/api/tournaments?search=a%20b%26c");
    });

    test("kartica prikaze ime, datum zacetka in status", async () => {
        fetch.mockReturnValue(
            odgovor(true, [turnir("Danes", -1 * URA), turnir("Kmalu", 48 * URA)]),
        );
        await naloziInPocakaj();

        const tekoca = document.querySelector("#ongoing-tournaments a");
        const prihajajoca = document.querySelector("#upcoming-tournaments a");

        expect(tekoca.querySelector("h3").textContent).toBe("Danes");
        expect(tekoca.textContent).toContain("Start: ");
        expect(tekoca.querySelector(".tournament-status").textContent).toBe("Ongoing");
        expect(prihajajoca.querySelector("h3").textContent).toBe("Kmalu");
        expect(prihajajoca.querySelector(".tournament-status").textContent).toBe(
            "Upcoming",
        );
    });

    test("iskanje brez zadetkov prikaze sporocilo in skrije razdelka", async () => {
        fetch.mockReturnValue(odgovor(true, [turnir("Kmalu", 48 * URA)]));
        await naloziInPocakaj();

        fetch.mockReturnValue(odgovor(true, []));
        vnesi("xyz");
        await jest.advanceTimersByTimeAsync(300);

        expect(jeSkrit("no-results")).toBe(false);
        expect(document.getElementById("no-results").textContent).toBe(
            "No tournaments found.",
        );
        expect(jeSkrit("ongoing-section")).toBe(true);
        expect(jeSkrit("upcoming-section")).toBe(true);
    });

    test("izpraznjeno polje nalozi celoten seznam in prikaze razdelka", async () => {
        fetch.mockReturnValue(odgovor(true, []));
        await naloziInPocakaj();

        vnesi("xyz");
        await jest.advanceTimersByTimeAsync(300);
        expect(jeSkrit("no-results")).toBe(false);

        fetch.mockClear();
        fetch.mockReturnValue(odgovor(true, [turnir("Kmalu", 48 * URA)]));
        vnesi("   ");
        await jest.advanceTimersByTimeAsync(300);

        expect(fetch).toHaveBeenCalledTimes(1);
        expect(fetch.mock.calls[0][0]).toBe("/api/tournaments");
        expect(jeSkrit("no-results")).toBe(true);
        expect(jeSkrit("ongoing-section")).toBe(false);
        expect(jeSkrit("upcoming-section")).toBe(false);
        expect(document.getElementById("upcoming-tournaments").textContent).toContain(
            "Kmalu",
        );
    });

    test("ime turnirja z oznako <b> se prikaze kot besedilo", async () => {
        fetch.mockReturnValue(odgovor(true, [turnir("<b>Krepko</b>", 48 * URA)]));
        await naloziInPocakaj();

        const ime = document.querySelector("#upcoming-tournaments h3");
        expect(ime.textContent).toBe("<b>Krepko</b>");
        expect(ime.querySelector("b")).toBeNull();
    });

    test("zastarel odgovor ne prepise novejsega rezultata", async () => {
        fetch.mockReturnValue(odgovor(true, []));
        await naloziInPocakaj();

        let razresiStarega;
        fetch.mockReturnValueOnce(
            new Promise((resolve) => {
                razresiStarega = resolve;
            }),
        );
        vnesi("star");
        await jest.advanceTimersByTimeAsync(300);

        fetch.mockReturnValueOnce(odgovor(true, [turnir("Nov", 48 * URA)]));
        vnesi("nov");
        await jest.advanceTimersByTimeAsync(300);

        razresiStarega({ok: true, json: () => Promise.resolve([turnir("Star", 48 * URA)])});
        await jest.advanceTimersByTimeAsync(0);

        const imena = [...document.querySelectorAll("#upcoming-tournaments h3")]
            .map((ime) => ime.textContent);
        expect(imena).toEqual(["Nov"]);
    });
});
