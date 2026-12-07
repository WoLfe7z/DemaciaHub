# Specifikacija 002: Pregled profilov ekip in njihovih članov (US-14)

Vir zahtev: `docs/05-uporabniske-zgodbe.md`, US-14. Funkcionalnost 14 v `docs/02-funkcionalnosti-in-obseg.md` še ni označena kot implementirana.

## Cilj

Obiskovalec lahko brez prijave odpre profil ekipe (ime, kapetan, člani) in iz njega javni profil posameznega člana.

## Izhodišče (stanje pred spremembo)

- `GET /api/teams/:id` zahteva prijavo (`preveriAvtentikacijo`) in vrne `{ ekipa, clani }`. Člani imajo poleg uporabniškega imena tudi **e-naslov** (`select("username email")`). Napaka baze vrne 500 z internim sporočilom (`error.message`).
- Javnega profila uporabnika ni (ni poti `/api/users`, ni `userRoutes.js`).
- Stran profila (`profile.html`, `js/app.js`) uporablja odgovor poti `GET /api/teams/:id` samo za `ekipa.name` in `ekipa.captainId` (`_id` ali kar ID).
- Strani za ogled ekipe in člana ne obstajajo.
- Modeli `User` in `Team` ostanejo nespremenjeni.

## Funkcionalne zahteve

### Backend: ekipa

- **F1:** `GET /api/teams/:id` je javna pot (brez prijave).
- **F2:** Odgovor je `{ ekipa, kapetan, clani }`. `ekipa` ostane enak kot doslej (zaradi `profile.html`), `kapetan` je `{ _id, username }`, `clani` je seznam `{ _id, username }`.
- **F3:** Odgovor nikoli ne vsebuje e-naslovov ali gesel.
- **F4:** `clani` vsebuje vse trenutne člane ekipe, tudi kapetana. Kapetan je prvi v seznamu, ostali člani sledijo, urejeni po `username` naraščajoče.
- **F5:** Neveljaven ID vrne `400` z `{ sporocilo: "..." }` v slovenščini, neobstoječa ekipa `404` z `{ sporocilo: "Ekipa ne obstaja" }` (kot doslej).
- **F6:** Napaka baze vrne `500` z `{ sporocilo: "Napaka pri pridobivanju ekipe." }`, brez internega sporočila napake.

### Backend: javni profil člana

- **F7:** `GET /api/users/:id` je javna pot. Odgovor je `{ uporabnik: { _id, username }, ekipa }`, kjer je `ekipa` `{ _id, name }` ali `null`, če uporabnik ni v ekipi. Odgovor ne vsebuje e-naslova ali gesla.
- **F8:** Neveljaven ID vrne `400`, neobstoječ uporabnik `404` z `{ sporocilo: "Uporabnik ne obstaja." }`, napaka baze `500` z `{ sporocilo: "Napaka pri pridobivanju uporabnika." }`.
- **F9:** Pot je nova datoteka `backend/routes/userRoutes.js` z novim controllerjem, registrirana v `backend/server.js` pod `/api/users`.

### Frontend

- **F10:** Stran `team.html?id=<ID>` (z `js/team.js`) prikaže ime ekipe, uporabniško ime kapetana in seznam članov v vrstnem redu iz odgovora. Deluje brez prijave in ima enak videz in navigacijo kot druge strani.
- **F10a:** Pri kapetanu v seznamu članov je prikazana značka "Captain", da je kapetan takoj viden. Kapetana frontend prepozna po ujemanju `_id` člana z `kapetan._id`.
- **F11:** Uporabniško ime vsakega člana je povezava na `user.html?id=<ID>`.
- **F12:** Stran `user.html?id=<ID>` (z `js/user.js`) prikaže uporabniško ime in ime ekipe kot povezavo na profil ekipe. Če uporabnik nima ekipe, prikaže "No team.".
- **F13:** Pri neobstoječem ali manjkajočem ID-ju prikažeta strani "Team not found." oziroma "User not found.", pri drugih napakah sporočilo o napaki.
- **F14:** Besedilo se v DOM vstavlja s `textContent`, ne z `innerHTML`.
- **F15:** Na strani `profile.html` je v razdelku "My Team" povezava na profil ekipe (`team.html?id=<ID>`).

### Dokumentacija

- **F16:** V `docs/02-funkcionalnosti-in-obseg.md` se funkcionalnost 14 označi z "DA".

## Odločitve

- Javna sta samo ime in uporabniško ime. E-naslovi ostanejo skriti, ker je pot odslej dostopna brez prijave.
- Uporabniški vmesnik je v angleščini (kot ostale strani), sporočila API-ja so v slovenščini.
- Obstoječi odgovor poti `GET /api/teams/:id` se razširi (dodan `kapetan`) in zmanjša (brez e-naslovov v `clani`), a `ekipa` ostane enak, zato `profile.html` deluje brez spremembe logike.

## Izven obsega

- Seznam vseh ekip, iskanje ekip.
- Povezave na profil ekipe z drugih strani (npr. s strani turnirja).
- Urejanje profilov, slike, statistika, zgodovina tekem.
- Spremembe modelov v `backend/models/` in popravki znanih pomanjkljivosti iz `docs/07-pregled-projekta.md`.

## Testi

Backend (`backend/tests/teams.test.js`, novi `backend/tests/users.test.js`):
- ekipa je dostopna brez prijave in vrne `ekipa`, `kapetan` in `clani` (F1, F2),
- kapetan je prvi v `clani`, ostali člani so urejeni po imenu, tudi kadar je kapetanovo ime po abecedi zadnje (F4),
- v odgovoru ni polja `email` in `password` (F3),
- neveljaven ID vrne 400, neobstoječa ekipa 404, napaka baze 500 brez internega sporočila (F5, F6),
- profil uporabnika z ekipo in brez, brez e-naslova (F7),
- profil uporabnika: neveljaven ID, 404, 500 (F8).

Frontend (novi `frontend/tests/team.test.js` in `frontend/tests/user.test.js`, dopolnitev profilne strani):
- prikaz imena ekipe, kapetana in članov s povezavami (F10, F11),
- značka "Captain" je samo pri kapetanu, ne pri drugih članih (F10a),
- profil člana z ekipo in brez (F12),
- sporočila za neobstoječ ID in napako (F13),
- ime v DOM kot besedilo, ne kot element (F14),
- povezava na profil ekipe na strani profila (F15).

## Sprejemni kriteriji (iz US-14)

1. Uporabnik lahko odpre profil posamezne ekipe brez prijave. (F1, F10)
2. Sistem prikaže ime ekipe in uporabniško ime kapetana. (F2, F10)
3. Sistem prikaže seznam vseh trenutnih članov ekipe z njihovimi uporabniškimi imeni, kapetan je prvi in označen. (F2, F4, F10, F10a)
4. Ob izbiri člana lahko uporabnik odpre njegov javni profil. (F7, F11, F12)
