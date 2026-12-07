# Naloge 002: Pregled profilov ekip in njihovih članov (US-14)

Specifikacija: [`spec.md`](spec.md). Načrt: [`plan.md`](plan.md).

Naloge so v vrstnem redu izvedbe. Pri vsaki je zapisano, katere zahteve pokrije in kateri test jo preveri. Za backend naloge uporabi skilla `dodaj-api-koncno-tocko` in `pisi-teste`, za frontend teste `pisi-teste`. Po vsakem delu (backend, frontend) zaženi lint in teste.

## Backend: ekipa

### 1. Javna pot za ekipo
- **Zahteve:** F1
- **Datoteka:** `backend/routes/teamRoutes.js`
- **Delo:** pri `router.get("/:id", ...)` odstrani `preveriAvtentikacijo`. Ostale poti ostanejo zaščitene, vrstni red ostane.

### 2. Preverjanje ID-ja in sporočilo pri 500
- **Zahteve:** F5, F6
- **Datoteka:** `backend/controllers/teamController.js`
- **Delo:** v `pridobiEkipo` na začetku `mongoose.isValidObjectId(id)` → `400` s `{ sporocilo: "Neveljaven ID ekipe." }`. `404` ostane `{ sporocilo: "Ekipa ne obstaja" }`. V `catch` vrni `500` s `{ sporocilo: "Napaka pri pridobivanju ekipe." }` namesto `error.message`.

### 3. Člani brez e-naslovov in kapetan
- **Zahteve:** F2, F3
- **Datoteka:** `backend/controllers/teamController.js`
- **Delo:** `User.find({teamId: ekipa._id}).select("username")`. Kapetana poišči med člani po `ekipa.captainId`; če ga ni, z `User.findById(...).select("username")`, sicer `null`. Odgovor sestavi eksplicitno: `{ ekipa, kapetan: {_id, username}, clani: [{_id, username}, ...] }`. `ekipa` ostane brez `populate`.

### 4. Vrstni red članov
- **Zahteve:** F4
- **Datoteka:** `backend/controllers/teamController.js`
- **Delo:** kapetan prvi, ostali urejeni po `username` naraščajoče z `localeCompare(..., undefined, {sensitivity: "base"})`.

### 5. Backend testi za ekipo
- **Zahteve:** F1–F6
- **Datoteka:** `backend/tests/teams.test.js`, nov blok `describe("GET /api/teams/:id")`
- **Testi** (zahtevki z `request(url)` brez prijave; mock članov namerno vsebuje `email` in `password`):
  - brez prijave vrne 200 z `ekipa`, `kapetan` in `clani`; `ekipa` je enak objektu iz `Team.findById` (F1, F2),
  - kapetan "Zed" je prvi v `clani`, ostali ("ana", "Bor") sledijo po imenu (F4),
  - `kapetan` in noben element `clani` nimata polj `email` in `password`; `User.find(...).select` je bil poklican z `"username"` (F3),
  - `/api/teams/abc` vrne 400 in `sporocilo`; `Team.findById` ni bil poklican (F5),
  - neobstoječa ekipa vrne 404 in `{ sporocilo: "Ekipa ne obstaja" }` (F5),
  - napaka baze vrne 500 in natanko `{ sporocilo: "Napaka pri pridobivanju ekipe." }`, brez besedila napake (F6),
  - obstoječi testi v `teams.test.js` še vedno uspejo.

## Backend: javni profil člana

### 6. Controller za uporabnika
- **Zahteve:** F7, F8
- **Datoteka:** `backend/controllers/userController.js` (nova)
- **Delo:** `pridobiUporabnika(req, res)`: `isValidObjectId` → 400 (`"Neveljaven ID uporabnika."`), `User.findById(id).select("username teamId")` → 404 (`"Uporabnik ne obstaja."`), ekipa z `Team.findById(teamId).select("name")` ali `null`. Odgovor `{ uporabnik: {_id, username}, ekipa: {_id, name} | null }`. `catch` → 500 (`"Napaka pri pridobivanju uporabnika."`).

### 7. Route in registracija
- **Zahteve:** F7, F9
- **Datoteki:** `backend/routes/userRoutes.js` (nova), `backend/server.js`
- **Delo:** `router.get("/:id", pridobiUporabnika);` brez `preveriAvtentikacijo`. V `server.js` `require` in `app.use("/api/users", userRoutes);` ob ostalih poteh.

### 8. Backend testi za uporabnika
- **Zahteve:** F7–F9
- **Datoteka:** `backend/tests/users.test.js` (nova, port **4105**, mock `config/db`, `User`, `Team`)
- **Testi:**
  - uporabnik z ekipo brez prijave vrne 200 in `{ uporabnik: {_id, username}, ekipa: {_id, name} }` (F7, F9),
  - uporabnik brez ekipe vrne `ekipa: null`; `Team.findById` ni bil poklican (F7),
  - odgovor nima `email`, `password` in `teamId` (mock jih vsebuje) (F7),
  - `/api/users/abc` vrne 400 in `sporocilo` (F8),
  - neobstoječ uporabnik vrne 404 in `{ sporocilo: "Uporabnik ne obstaja." }` (F8),
  - napaka baze vrne 500 in `{ sporocilo: "Napaka pri pridobivanju uporabnika." }` (F8).

### 9. Preverjanje backenda
- `npm run lint` v korenu,
- `npm test` v `backend/`.

## Frontend

### 10. Stran profila ekipe (HTML in CSS)
- **Zahteve:** F10, F10a
- **Datoteki:** `frontend/team.html` (nova), `frontend/css/app.css`
- **Delo:** glava in navigacija kot v `tournament.html`, `.content-card` z `#team-name`, `#team-captain`, `#team-members` (`ul`) in `#team-message`. Skripta `./js/team.js` z `defer`. V CSS dodaj razred `.captain-badge`.

### 11. Skripta profila ekipe
- **Zahteve:** F10, F10a, F11, F13, F14
- **Datoteka:** `frontend/js/team.js` (nova)
- **Delo:** ID iz `URLSearchParams`; brez ID-ja "Team not found." brez zahtevka. `fetch` z `credentials: "include"`. 400/404 → "Team not found.", druge napake → "Failed to load team.". Ob uspehu ime, kapetan in člani v vrstnem redu odgovora; vsak član je `<a href="user.html?id=<_id>">`, kapetan dobi `<span class="captain-badge">Captain</span>` (ujemanje z `kapetan._id`). Samo `createElement` in `textContent`.

### 12. Stran javnega profila člana
- **Zahteve:** F12, F13, F14
- **Datoteki:** `frontend/user.html` (nova), `frontend/js/user.js` (nova)
- **Delo:** enaka glava, `#user-name`, `#user-team`, `#user-message`. Brez ID-ja ali pri 400/404 "User not found.", druge napake "Failed to load user.". Ob uspehu uporabniško ime in povezava `team.html?id=<ekipa._id>` z imenom ekipe ali besedilo "No team.".

### 13. Povezava na profil ekipe na strani profila
- **Zahteve:** F15
- **Datoteki:** `frontend/profile.html`, `frontend/js/app.js`
- **Delo:** v `#has-team .team-details` dodaj `<a id="team-profile-link">View team profile</a>`. V `prikaziEkipo` nastavi `href = "team.html?id=" + encodeURIComponent(teamId)`. Ostala logika ostane.

### 14. Pokritost frontend testov
- **Zahteve:** testi
- **Datoteka:** `frontend/package.json`
- **Delo:** v `jest.collectCoverageFrom` dodaj `js/team.js`, `js/user.js`, `js/app.js`. Brez novih odvisnosti, `package-lock.json` se ne spremeni.

### 15. Frontend testi
- **Zahteve:** F10–F15
- **Datoteke:** `frontend/tests/team.test.js`, `frontend/tests/user.test.js`, `frontend/tests/profile.test.js` (nove)
- **Testi** (URL nastavi z `window.history.pushState` pred `naloziStran`):
  - `team.html?id=...`: prikaz imena ekipe, kapetana in članov v vrstnem redu odgovora; `fetch` klican na `/api/teams/<id>` (F10),
  - vsak član je povezava z `href` `user.html?id=<_id>` (F11),
  - značka "Captain" je natanko ena in samo pri kapetanu (F10a),
  - `team.html` brez `id` prikaže "Team not found." in ne kliče `fetch`; odgovor 404 prikaže "Team not found."; odgovor 500 prikaže sporočilo o napaki (F13),
  - ime ekipe in člana z `<b>` se prikaže kot besedilo, ne kot element (F14),
  - `user.html` z ekipo: uporabniško ime in povezava `team.html?id=<ekipa._id>` z imenom ekipe (F12),
  - `user.html` brez ekipe prikaže "No team." (F12),
  - `user.html` z 404 ali brez `id` prikaže "User not found.", z 500 sporočilo o napaki (F13),
  - `profile.html` (z `app.js`, `fetch` mock po URL-ju) prikaže ime ekipe in povezavo `team.html?id=<teamId>` (F15),
  - obstoječi frontend testi še vedno uspejo.

## Dokumentacija in zaključek

### 16. Označi funkcionalnost kot implementirano
- **Zahteve:** F16
- **Datoteka:** `docs/02-funkcionalnosti-in-obseg.md`
- **Delo:** v vrstici 14 ("Pregled profilov ekip in njihovih članov") zamenjaj "NE" z "DA".

### 17. Končno preverjanje
- `npm run lint` v korenu: brez napak in brez novih opozoril,
- `npm test` v `backend/` in v `frontend/`: vsi testi uspejo,
- ročni preizkus z `npm run dev` v `backend/` (ali MCP playwright): `team.html?id=<ID>` brez prijave, klik na člana in nazaj na ekipo, uporabnik brez ekipe, neobstoječ ID, povezava na `profile.html`.

## Pokritost zahtev

| Zahteva | Naloge |
| ------- | ------ |
| F1 | 1, 5 |
| F2 | 3, 5 |
| F3 | 3, 5 |
| F4 | 4, 5 |
| F5 | 2, 5 |
| F6 | 2, 5 |
| F7 | 6, 7, 8 |
| F8 | 6, 8 |
| F9 | 7, 8 |
| F10 | 10, 11, 15 |
| F10a | 10, 11, 15 |
| F11 | 11, 15 |
| F12 | 12, 15 |
| F13 | 11, 12, 15 |
| F14 | 11, 12, 15 |
| F15 | 13, 15 |
| F16 | 16 |
