const request = require("supertest");

jest.mock("../config/db", () => jest.fn().mockResolvedValue());
jest.mock("../models/User", () => require("./mocks/modelMock")());
jest.mock("../models/Team", () => require("./mocks/modelMock")());

const User = require("../models/User");
const Team = require("../models/Team");
const {zazeniStrezniku, ustaviStrezniku} = require("./helpers");

const ID_UPORABNIKA = "507f1f77bcf86cd799439011";
const ID_EKIPE = "507f1f77bcf86cd799439022";

let server;
let url;

beforeAll(async () => {
    ({server, url} = await zazeniStrezniku(4105));
});

afterAll(() => ustaviStrezniku(server));

beforeEach(() => {
    User.ponastavi();
    Team.ponastavi();
});

function nastaviUporabnika(uporabnik) {
    User.findById.mockReturnValue({select: jest.fn().mockResolvedValue(uporabnik)});
}

function nastaviEkipo(ekipa) {
    Team.findById.mockReturnValue({select: jest.fn().mockResolvedValue(ekipa)});
}

describe("GET /api/users/:id", () => {
    test("uporabnik z ekipo brez prijave vrne 200 z uporabnikom in ekipo", async () => {
        nastaviUporabnika({_id: ID_UPORABNIKA, username: "igralec", teamId: ID_EKIPE});
        nastaviEkipo({_id: ID_EKIPE, name: "Demacia"});

        const odgovor = await request(url).get(`/api/users/${ID_UPORABNIKA}`);

        expect(odgovor.status).toBe(200);
        expect(odgovor.body).toEqual({
            uporabnik: {_id: ID_UPORABNIKA, username: "igralec"},
            ekipa: {_id: ID_EKIPE, name: "Demacia"},
        });
    });

    test("uporabnik brez ekipe vrne ekipa: null", async () => {
        nastaviUporabnika({_id: ID_UPORABNIKA, username: "igralec", teamId: null});

        const odgovor = await request(url).get(`/api/users/${ID_UPORABNIKA}`);

        expect(odgovor.status).toBe(200);
        expect(odgovor.body.ekipa).toBeNull();
        expect(Team.findById).not.toHaveBeenCalled();
    });

    test("odgovor ne vsebuje e-naslova, gesla in teamId", async () => {
        nastaviUporabnika({
            _id: ID_UPORABNIKA,
            username: "igralec",
            email: "igralec@x.si",
            password: "hash",
            teamId: ID_EKIPE,
        });
        nastaviEkipo({_id: ID_EKIPE, name: "Demacia"});

        const odgovor = await request(url).get(`/api/users/${ID_UPORABNIKA}`);

        expect(odgovor.body.uporabnik).not.toHaveProperty("email");
        expect(odgovor.body.uporabnik).not.toHaveProperty("password");
        expect(odgovor.body.uporabnik).not.toHaveProperty("teamId");
    });

    test("neveljaven ID vrne 400", async () => {
        const odgovor = await request(url).get("/api/users/abc");

        expect(odgovor.status).toBe(400);
        expect(odgovor.body.sporocilo).toEqual(expect.any(String));
        expect(User.findById).not.toHaveBeenCalled();
    });

    test("neobstojec uporabnik vrne 404", async () => {
        nastaviUporabnika(null);

        const odgovor = await request(url).get(`/api/users/${ID_UPORABNIKA}`);

        expect(odgovor.status).toBe(404);
        expect(odgovor.body).toEqual({sporocilo: "Uporabnik ne obstaja."});
    });

    test("napaka baze vrne 500", async () => {
        User.findById.mockImplementation(() => {
            throw new Error("interna napaka baze");
        });

        const odgovor = await request(url).get(`/api/users/${ID_UPORABNIKA}`);

        expect(odgovor.status).toBe(500);
        expect(odgovor.body).toEqual({sporocilo: "Napaka pri pridobivanju uporabnika."});
    });
});
