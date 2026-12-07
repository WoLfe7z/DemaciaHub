# Načrt 002: Pregled profilov ekip in njihovih članov (US-14)

Specifikacija: [`spec.md`](spec.md). Naloge: [`tasks.md`](tasks.md).

## Datoteke, ki se spremenijo

| Datoteka | Sprememba | Zahteve |
| -------- | --------- | ------- |
| `backend/controllers/teamController.js` | `pridobiEkipo`: preverjanje ID-ja, ločeno pridobivanje kapetana in članov samo z `username`, razvrstitev (kapetan prvi, ostali po `username`), novo sporočilo pri 500. | F2–F6 |
| `backend/routes/teamRoutes.js` | Pri `router.get("/:id", ...)` se odstrani `preveriAvtentikacijo`. | F1 |
| `backend/controllers/userController.js` (nova) | Funkcija `pridobiUporabnika` za javni profil. | F7, F8 |
| `backend/routes/userRoutes.js` (nova) | `router.get("/:id", pridobiUporabnika);` (brez prijave). | F7, F9 |
| `backend/server.js` | `require("./routes/userRoutes")` in `app.use("/api/users", userRoutes);`. | F9 |
| `backend/tests/teams.test.js` | Nov blok `describe("GET /api/teams/:id")`. | F1–F6 |
| `backend/tests/users.test.js` (nova, port 4105) | Testi za `GET /api/users/:id`. | F7–F9 |
| `frontend/team.html` (nova) | Stran profila ekipe z enako glavo in navigacijo kot `tournament.html`. | F10, F13 |
| `frontend/js/team.js` (nova) | Nalaganje ekipe, prikaz imena, kapetana, članov z značko "Captain" in povezavami. | F10, F10a, F11, F13, F14 |
| `frontend/user.html` (nova) | Stran javnega profila člana. | F12, F13 |
| `frontend/js/user.js` (nova) | Nalaganje uporabnika, prikaz imena in ekipe (povezava ali "No team."). | F12, F13, F14 |
| `frontend/profile.html` | V `#has-team` povezava `<a id="team-profile-link">` na profil ekipe. | F15 |
| `frontend/js/app.js` | `prikaziEkipo` nastavi `href` povezave na `team.html?id=<teamId>`. | F15 |
| `frontend/css/app.css` | Razred za značko kapetana (npr. `.captain-badge`) in po potrebi seznam članov. Obstoječi razredi (`.content-card`, `.muted`, `.hidden`) se uporabijo, kjer je mogoče. | F10, F10a |
| `frontend/package.json` | V `jest.collectCoverageFrom` se dodajo `js/team.js`, `js/user.js` in `js/app.js`. Ne nova odvisnost, `package-lock.json` ostane nespremenjen. | testi |
| `frontend/tests/team.test.js`, `frontend/tests/user.test.js`, `frontend/tests/profile.test.js` (nove) | Testi strani. | F10–F15 |
| `docs/02-funkcionalnosti-in-obseg.md` | Funkcionalnost 14: "NE" → "DA". | F16 |

Ne spremenijo se: `backend/models/` (spec to izrecno izključuje), `backend/middleware/`, `eslint.config.js`, `.github/workflows/`, `package-lock.json`, `scripts/build.js` (kopira celotno mapo `frontend/`, zato nove strani pridejo v paket same od sebe), `.env`. Nove odvisnosti niso potrebne.

## Pristop za backend

Pri izvedbi se uporabita skilla `dodaj-api-koncno-tocko` (sprememba obstoječe in nova pot) in `pisi-teste`.

### `GET /api/teams/:id` (`pridobiEkipo`)

1. Na začetku: `if (!mongoose.isValidObjectId(id))` vrni `400` s `{ sporocilo: "Neveljaven ID ekipe." }` (F5). Vzorec je isti kot v `tournamentController.js`; v `teamController.js` je treba dodati `require("mongoose")`, če ga še ni.
2. `const ekipa = await Team.findById(id);` Brez `populate`, da `ekipa` ostane enak kot doslej (F2, `profile.html`). Če je ni: `404` s `{ sporocilo: "Ekipa ne obstaja" }` (F5, besedilo nespremenjeno).
3. `const clani = await User.find({teamId: ekipa._id}).select("username");` Izbor samo `username` (in privzeti `_id`) zagotovi, da v odgovoru ni `email`; `password` ima v modelu `select: false` (F3).
4. Razvrstitev v controllerju, ne v bazi (F4):
   - `kapetanId = String(ekipa.captainId._id || ekipa.captainId)`,
   - kapetan = član, katerega `String(_id) === kapetanId`,
   - ostali = preostali člani, urejeni z `a.username.localeCompare(b.username)`,
   - `clani = [kapetan, ...ostali]`.
5. Če kapetana ni med člani (nekonsistentni podatki), ga poišči z `User.findById(kapetanId).select("username")`. Če ga tudi tako ni, je `kapetan` `null` in seznam vsebuje samo ostale člane. Glej tveganja.
6. Odgovor sestavi eksplicitno, da so polja zagotovo samo `_id` in `username`: `{ ekipa, kapetan: {_id, username}, clani: clani.map(({_id, username}) => ({_id, username})) }` (F2, F3).
7. `catch`: `500` s `{ sporocilo: "Napaka pri pridobivanju ekipe." }`, brez `error.message` (F6).
8. V `teamRoutes.js` pri `GET /:id` odstrani `preveriAvtentikacijo` (F1). Vrstni red poti ostane (`/invites/my` je pred `/:id`).

### `GET /api/users/:id` (nov `userController.js`)

1. Nov controller `pridobiUporabnika(req, res)` s celotnim telesom v `try/catch`.
2. `!mongoose.isValidObjectId(id)` → `400` s `{ sporocilo: "Neveljaven ID uporabnika." }` (F8).
3. `const uporabnik = await User.findById(id).select("username teamId");` Ni → `404` s `{ sporocilo: "Uporabnik ne obstaja." }` (F8).
4. Če ima `teamId`: `const ekipa = await Team.findById(uporabnik.teamId).select("name");` → `{ _id, name }`; sicer ali če ekipa ne obstaja več: `null` (F7).
5. Odgovor: `{ uporabnik: { _id, username }, ekipa }`, sestavljen eksplicitno (brez `email`, `password`, `teamId`) (F7).
6. `catch`: `500` s `{ sporocilo: "Napaka pri pridobivanju uporabnika." }` (F8).
7. `userRoutes.js`: `router.get("/:id", pridobiUporabnika);` brez `preveriAvtentikacijo`. Registracija v `server.js` pod `/api/users` (F9).

## Pristop za frontend

Vse strani so v angleščini, sporočila API-ja ostanejo v slovenščini. Vsebina gre v DOM s `createElement` in `textContent`, brez `innerHTML` (F14).

### `team.html` + `js/team.js`

- HTML: glava in navigacija skopirana iz `tournament.html` (enak videz, F10), v `<main>` en `.content-card` z `<h1 id="team-name">`, `<p id="team-captain">`, `<ul id="team-members">` in `<p id="team-message" role="status">`. Skripta `./js/team.js` z `defer`.
- JS:
  1. `const teamId = new URLSearchParams(window.location.search).get("id");` Če ga ni, prikaži "Team not found." brez zahtevka (F13).
  2. `fetch("/api/teams/" + encodeURIComponent(teamId), {credentials: "include"})`. Pri `404` ali `400` prikaži "Team not found.", pri drugih napakah (500, napaka omrežja) "Failed to load team." (F13).
  3. Uspeh: ime ekipe v `#team-name`, `kapetan.username` v `#team-captain` (F10).
  4. Za vsakega člana v vrstnem redu odgovora (F10) `li` z `<a href="user.html?id=<_id>">` in `textContent = username` (F11). Če se `_id` člana ujema s `kapetan._id`, se doda `<span class="captain-badge">Captain</span>` (F10a).
- Stran ne kliče `/api/auth/me` in ne preusmerja na prijavo (F1, F10).

### `user.html` + `js/user.js`

- HTML: enaka glava, `.content-card` z `<h1 id="user-name">`, `<p id="user-team">` in `<p id="user-message" role="status">`.
- JS: enak potek kot `team.js` (manjkajoč ID, 400/404 → "User not found.", drugo → "Failed to load user.") (F13). Ob uspehu `username` v `#user-name`; v `#user-team` povezava `<a href="team.html?id=<ekipa._id>">` z `textContent = ekipa.name` ali besedilo "No team." (F12).

### `profile.html` + `js/app.js`

- V `#has-team > .team-details` dodaj `<a id="team-profile-link" href="#">View team profile</a>`.
- V `prikaziEkipo` nastavi `href` na `"team.html?id=" + encodeURIComponent(teamId)` (F15). Ostala logika (`ekipa.name`, `ekipa.captainId`) ostane, ker se `ekipa` ne spremeni.

## Testi

**Backend** (skill `pisi-teste`): `teams.test.js` že mocka `User` in `Team`. `User.find` vrača verigo, zato v testih `User.find.mockReturnValue({select: jest.fn().mockResolvedValue([...])})`; enako za `findById(...).select(...)`. Javne poti se kličejo z `request(url)` brez `prijavljenAgent`. `users.test.js` uporabi port **4105**.

**Frontend:** `naloziStran("team.html", "team.js")` in podobno. Ker skripta bere `window.location.search`, test pred nalaganjem nastavi URL z `window.history.pushState({}, "", "/team.html?id=...")`. Za `profile.html` je `fetch` mock z `mockImplementation` glede na URL (`/api/auth/me`, `/api/teams/<id>`, `/api/teams/invites/my`), `document.body.dataset.page` pa pride iz pravega HTML-ja.

## Tveganja

| Tveganje | Posledica | Ukrep |
| -------- | --------- | ----- |
| Pot postane javna, v odgovoru ostanejo e-naslovi | Razkritje osebnih podatkov brez prijave. | `select("username")`, eksplicitna sestava odgovora z `map`, test, ki preveri odsotnost `email` in `password` v `kapetan` in v vsakem članu (F3). |
| Mock vrne celoten objekt z `email` | Test bi uspel samo zaradi `select` v mocku, ne zaradi kode. | Mock namerno vrne člane **z** `email` in `password`; eksplicitni `map` v controllerju jih mora odstraniti. |
| Sprememba odgovora pokvari `profile.html` | Stran profila ne prikaže ekipe. | `ekipa` ostane enak (brez `populate`). Test na `profile.html` preveri ime ekipe in povezavo. |
| Kapetana ni med člani (`teamId` kapetana ni nastavljen) | `kapetan` bi bil `undefined`, frontend bi padel. | Dodatna poizvedba `User.findById`; če ga ni, `kapetan: null`, frontend pa prikaže "Unknown" in ne pade. Testi pokrijejo osnovni primer, ta rob se omeni. |
| `localeCompare` in velike/male črke | Vrstni red se lahko razlikuje od pričakovanega (npr. "zed" pred "Ana"). | `localeCompare` brez občutljivosti na velikost (`{sensitivity: "base"}`); test z imeni, kjer je kapetan po abecedi zadnji (F4). |
| Neveljaven ID v frontendu (400) | Spec ločuje le "neobstoječ" in "druge napake". | 400 se obravnava kot neobstoječ ID ("... not found."), ker uporabnik vidi isto. Odločitev je zapisana tukaj. |
| Neveljaven ID je doslej vrnil 500 (`CastError`) | Sprememba vedenja obstoječe poti. | Želeno po F5; test za 400. |
| Profilna stran nima testov | Test za F15 mora zagnati celoten `zagon()` v `app.js`. | `fetch` mock po URL-ju; test preveri samo povezavo in ime ekipe. |
| Navigacija "Teams" je `span` brez povezave | Profil ekipe ni dosegljiv iz glavnega menija. | Izven obsega (spec: povezave z drugih strani). Ostane nespremenjeno. |
| ID v URL-ju | Vstavitev posebnih znakov v pot API-ja. | `encodeURIComponent` pri sestavi URL-ja; backend ID itak preveri z `isValidObjectId`. |

## Preverjanje pred oddajo (AGENTS.md)

1. `npm run lint` v korenu: brez napak in brez novih opozoril.
2. `npm test` v `backend/` in v `frontend/`: vsi testi uspejo.
3. Ročni preizkus z `npm run dev` v `backend/` (po potrebi MCP playwright): `team.html?id=<ID>` brez prijave, klik na člana, povezava nazaj na ekipo, `user.html` za uporabnika brez ekipe, neobstoječ ID, povezava na strani profila.
