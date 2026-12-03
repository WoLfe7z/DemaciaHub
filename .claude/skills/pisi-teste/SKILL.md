---
name: pisi-teste
description: "Napiše Jest teste za DemaciaHub (backend: Supertest z mockanimi Mongoose modeli, frontend: jsdom). Uporabi, ko dodaš ali spremeniš funkcionalnost ali je treba povečati pokritost testov."
---

# Piši teste

Teste piši v slogu obstoječih datotek (`*.test.js`, opisi v slovenščini). Baze ne uporabljaj, modeli so mock.

## Backend (`backend/tests/`)

Vzor: `backend/tests/teams.test.js`.

1. Na vrhu datoteke mockaj bazo in modele, ki jih controller uporablja:
   ```js
   jest.mock("../config/db", () => jest.fn().mockResolvedValue());
   jest.mock("../models/Team", () => require("./mocks/modelMock")());
   ```
2. Iz `./helpers` uporabi `zazeniStrezniku(port)`, `ustaviStrezniku(server)`, `prijavljenAgent(url, User, uporabnik)` in `ID_UPORABNIKA`. Zaženi ga v `beforeAll`, ustavi v `afterAll`.
3. **Vsaka testna datoteka naj ima svoj port.** Zasedeni so 4101 (auth), 4102 (teams), 4103 (tournaments), 4104 (bracket); nova datoteka uporabi naslednjega prostega (4105, 4106, ...). Obstoječe datoteke dopolni z dodatnimi testi, če gre za isti vir.
4. V `beforeEach` pokliči `Model.ponastavi()` za vsak mockan model.
5. Rezultate poizvedb nastavi z `Model.findById.mockResolvedValue(...)` itd. Za prijavljenega uporabnika najprej `prijavljenAgent`, nato nastavi mocke za testirano pot.
6. Za vsako novo pot pokrij: uspeh (kodo in telo odgovora), 401 brez prijave (če pot zahteva prijavo), neveljaven vhod (400) in vsak vejitveni primer v controllerju (403, 404, 409).

## Frontend (`frontend/tests/`)

Vzor: `frontend/tests/tournaments.test.js`.

1. Iz `./helpers` uporabi `naloziStran("stran.html", "skripta.js")` (naloži pravi HTML brez skript in nato pravi JS iz `frontend/js/`), `pocakaj()` (počaka na obljube) in `odgovor(ok, telo)` (lažen odgovor za `fetch`).
2. V `beforeEach` nastavi `global.fetch = jest.fn()`, odgovore pa z `fetch.mockReturnValue(odgovor(...))`.
3. Po `await pocakaj()` preveri stanje DOM (`getElementById`, `textContent`) in klice `fetch`.

## Preverjanje

- `npm test` v `backend/` in/ali `frontend/` (vsi testi morajo uspeti),
- `npm run lint` v korenu,
- ne spreminjaj kode aplikacije samo zato, da bi test prešel; če test razkrije napako, jo omeni uporabniku.
