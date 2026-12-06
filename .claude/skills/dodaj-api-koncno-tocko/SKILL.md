---
name: dodaj-api-koncno-tocko
description: Doda novo REST končno točko v backend DemaciaHub (route, controller, testi) po obstoječem vzorcu. Uporabi, ko je treba dodati ali razširiti API pot v backend/routes in backend/controllers.
---

# Dodaj API končno točko

Sledi vzorcu iz `backend/routes/teamRoutes.js` in `backend/controllers/teamController.js`.

## Postopek

1. Preberi ustrezno uporabniško zgodbo v `docs/05-uporabniske-zgodbe.md` (sprejemni kriteriji) in po potrebi `docs/03-podatkovni-model.md`.
2. Izberi obstoječi controller in route datoteko glede na vir (`auth`, `team`, `tournament`). Nove datoteke dodaj samo za nov vir in le takrat pot registriraj v `backend/server.js`.
3. **Controller** (`backend/controllers/*Controller.js`):
   - `async` funkcija s slovenskim imenom (npr. `pridobiX`, `ustvariX`), parametra `(req, res)`.
   - Celotno telo v `try/catch`; v `catch` vrni `500` z `{ sporocilo: "Napaka pri ..." }`.
   - Vhod preveri na začetku (`typeof x !== "string" || !x.trim()` → `400`), prijavljenega uporabnika vzemi iz `req.session.userId`.
   - Napake vrni kot `{ sporocilo: "..." }` v slovenščini: `400` neveljaven vhod, `403` brez pravic, `404` ne obstaja, `409` konflikt stanja.
   - Uspeh: `201` za ustvarjanje, sicer `res.json(...)`.
   - Funkcijo dodaj v `module.exports` in v destrukturiranje v route datoteki.
4. **Route** (`backend/routes/*Routes.js`): ena vrstica `router.<metoda>("/pot", preveriAvtentikacijo, funkcija);`. Brez poslovne logike. `preveriAvtentikacijo` izpusti samo pri javnih potih (npr. seznam turnirjev). Konkretne poti (`/invites/my`) navedi pred parametričnimi (`/:id`).
5. Modelov v `backend/models/` ne spreminjaj brez potrditve uporabnika.
6. Dodaj teste po skillu `pisi-teste`: vsaj uspešen primer, 401 (če pot zahteva prijavo) in vsak vejitveni primer z napako.
7. Preveri `npm run lint` v korenu in `npm test` v `backend/`.

## Primer vrstice v route datoteki

```js
router.get("/:id/teams", preveriAvtentikacijo, pridobiPrijavljeneEkipe);
```
