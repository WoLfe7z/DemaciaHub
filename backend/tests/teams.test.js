const request = require("supertest");

jest.mock("../config/db", () => jest.fn().mockResolvedValue());
jest.mock("../models/User", () => require("./mocks/modelMock")());
jest.mock("../models/Team", () => require("./mocks/modelMock")());
jest.mock("../models/TeamInvite", () => require("./mocks/modelMock")());

const User = require("../models/User");
const Team = require("../models/Team");
const {zazeniStrezniku, ustaviStrezniku, prijavljenAgent, ID_UPORABNIKA} = require("./helpers");

let server;
let url;

beforeAll(async () => {
    ({server, url} = await zazeniStrezniku(4102));
});

afterAll(() => ustaviStrezniku(server));

beforeEach(() => {
    User.ponastavi();
    Team.ponastavi();
});

describe("ekipe", () => {
    test("ustvarjanje ekipe zahteva prijavo (401)", async () => {
        const odgovor = await request(url).post("/api/teams").send({name: "Demacia"});

        expect(odgovor.status).toBe(401);
    });

    test("prazno ime ekipe vrne 400", async () => {
        const agent = await prijavljenAgent(url, User);

        const odgovor = await agent.post("/api/teams").send({name: "   "});

        expect(odgovor.status).toBe(400);
    });

    test("uporabnik, ki je ze v ekipi, ne more ustvariti nove (409)", async () => {
        const agent = await prijavljenAgent(url, User);
        User.findById.mockResolvedValue({_id: ID_UPORABNIKA, teamId: "tim1", save: jest.fn()});

        const odgovor = await agent.post("/api/teams").send({name: "Nova"});

        expect(odgovor.status).toBe(409);
        expect(Team).not.toHaveBeenCalled();
    });

    test("uspesno ustvarjanje ekipe naredi uporabnika kapetana", async () => {
        const agent = await prijavljenAgent(url, User);
        const uporabnik = {_id: ID_UPORABNIKA, teamId: null, save: jest.fn()};
        User.findById.mockResolvedValue(uporabnik);

        const odgovor = await agent.post("/api/teams").send({name: "  Demacia  "});

        expect(odgovor.status).toBe(201);
        expect(Team).toHaveBeenCalledWith({name: "Demacia", captainId: ID_UPORABNIKA});
        expect(uporabnik.teamId).toBeTruthy();
    });

    test("povabilo lahko poslje samo kapetan (403)", async () => {
        const agent = await prijavljenAgent(url, User);
        Team.findById.mockResolvedValue({
            _id: "507f1f77bcf86cd799439022",
            captainId: "507f1f77bcf86cd799439033",
        });

        const odgovor = await agent
            .post("/api/teams/507f1f77bcf86cd799439022/invites")
            .send({username: "prijatelj"});

        expect(odgovor.status).toBe(403);
    });

    test("kapetan ne more zapustiti ekipe (403)", async () => {
        const agent = await prijavljenAgent(url, User);
        User.findById.mockResolvedValue({_id: ID_UPORABNIKA, teamId: "tim1"});
        Team.findById.mockResolvedValue({captainId: ID_UPORABNIKA});

        const odgovor = await agent.patch("/api/teams/leave");

        expect(odgovor.status).toBe(403);
    });
});

describe("GET /api/teams/:id", () => {
    const ID_EKIPE = "507f1f77bcf86cd799439022";
    const ID_KAPETANA = "507f1f77bcf86cd799439033";
    const ekipaMock = {_id: ID_EKIPE, name: "Demacia", captainId: ID_KAPETANA};
    const claniMock = [
        {_id: "507f1f77bcf86cd799439044", username: "Bor", email: "bor@x.si", password: "hash1"},
        {_id: ID_KAPETANA, username: "Zed", email: "zed@x.si", password: "hash2"},
        {_id: "507f1f77bcf86cd799439055", username: "ana", email: "ana@x.si", password: "hash3"},
    ];

    function nastaviClane(clani) {
        const select = jest.fn().mockResolvedValue(clani);
        User.find.mockReturnValue({select});
        return select;
    }

    test("brez prijave vrne 200 z ekipo, kapetanom in clani", async () => {
        Team.findById.mockResolvedValue(ekipaMock);
        nastaviClane(claniMock);

        const odgovor = await request(url).get(`/api/teams/${ID_EKIPE}`);

        expect(odgovor.status).toBe(200);
        expect(odgovor.body.ekipa).toEqual(ekipaMock);
        expect(odgovor.body.kapetan).toEqual({_id: ID_KAPETANA, username: "Zed"});
        expect(odgovor.body.clani).toHaveLength(3);
    });

    test("kapetan je prvi, ostali clani so urejeni po imenu", async () => {
        Team.findById.mockResolvedValue(ekipaMock);
        nastaviClane(claniMock);

        const odgovor = await request(url).get(`/api/teams/${ID_EKIPE}`);

        expect(odgovor.body.clani.map((clan) => clan.username)).toEqual(["Zed", "ana", "Bor"]);
    });

    test("odgovor ne vsebuje e-naslovov in gesel", async () => {
        Team.findById.mockResolvedValue(ekipaMock);
        const select = nastaviClane(claniMock);

        const odgovor = await request(url).get(`/api/teams/${ID_EKIPE}`);

        expect(select).toHaveBeenCalledWith("username");
        for (const oseba of [odgovor.body.kapetan, ...odgovor.body.clani]) {
            expect(oseba).not.toHaveProperty("email");
            expect(oseba).not.toHaveProperty("password");
        }
    });

    test("neveljaven ID vrne 400 in ne poizveduje po bazi", async () => {
        const odgovor = await request(url).get("/api/teams/abc");

        expect(odgovor.status).toBe(400);
        expect(odgovor.body.sporocilo).toEqual(expect.any(String));
        expect(Team.findById).not.toHaveBeenCalled();
    });

    test("neobstojeca ekipa vrne 404", async () => {
        Team.findById.mockResolvedValue(null);

        const odgovor = await request(url).get(`/api/teams/${ID_EKIPE}`);

        expect(odgovor.status).toBe(404);
        expect(odgovor.body).toEqual({sporocilo: "Ekipa ne obstaja"});
    });

    test("napaka baze vrne 500 brez internega sporocila", async () => {
        Team.findById.mockRejectedValue(new Error("interna napaka baze"));

        const odgovor = await request(url).get(`/api/teams/${ID_EKIPE}`);

        expect(odgovor.status).toBe(500);
        expect(odgovor.body).toEqual({sporocilo: "Napaka pri pridobivanju ekipe."});
    });
});
