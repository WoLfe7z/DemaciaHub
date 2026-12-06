# Naloge 001: Iskanje turnirjev po imenu (US-13)

Specifikacija: [`spec.md`](spec.md). Načrt: [`plan.md`](plan.md).

Naloge so v vrstnem redu izvedbe. Pri vsaki je zapisano, katere zahteve pokrije in kateri test jo preveri. Po vsakem delu (backend, frontend) zaženi lint in teste.

## Backend

### 1. Filtriranje po imenu
- **Zahteve:** F1, F2, F3, F6
- **Datoteka:** `backend/controllers/tournamentController.js`
- **Delo:** v `pridobiTurnirje` preberi `req.query.search`, ga obreži in sestavi filter. Brez izraza ali s praznim izrazom ostane filter `{}`. Urejanje `sort({startDate: 1})` ostane. Pot v `tournamentRoutes.js` ostane brez `preveriAvtentikacijo`.

### 2. Ubežanje posebnih znakov
- **Zahteve:** F4
- **Datoteka:** `backend/controllers/tournamentController.js`
- **Delo:** dodaj pomožno funkcijo `ubeziRegex` in jo uporabi pri sestavljanju filtra.

### 3. Preverjanje tipa `search`
- **Zahteve:** F5
- **Datoteka:** `backend/controllers/tournamentController.js`
- **Delo:** če `search` obstaja, a ni niz, vrni `400` s `{ sporocilo: "Iskalni izraz mora biti besedilo." }`. Preverjanje naj bo pred `trim()`.

### 4. Backend testi
- **Zahteve:** F1–F7
- **Datoteka:** `backend/tests/tournaments.test.js`, blok `describe("GET /api/tournaments")`
- **Testi:**
  - `?search=pomlad` pokliče `find` s filtrom `{name: {$regex: "pomlad", $options: "i"}}`, uredi po `startDate` in vrne zadetke (F1),
  - `?search=%20%20pomlad%20%20` pokliče `find` z obrezanim izrazom `"pomlad"` (F3),
  - `?search=a.(b` pokliče `find` z ubežanim izrazom `"a\\.\\(b"` (F4),
  - brez `search` in s `?search=%20%20` pokliče `find` s `{}` (F2),
  - `?search=a&search=b` vrne 400 in `sporocilo` (F5),
  - zahtevek brez prijave, ki nima zadetkov, vrne 200 in `[]` (F6),
  - napaka baze vrne 500 in `{ sporocilo: "Napaka pri pridobivanju turnirjev." }` (F7).

### 5. Preverjanje backenda
- `npm run lint` v korenu,
- `npm test` v `backend/`.

## Frontend

### 6. Omogoči iskalno polje in pripravi HTML
- **Zahteve:** F8, F11
- **Datoteka:** `frontend/tournaments.html`
- **Delo:** iskalnemu polju odstrani `disabled` in dodaj `id="tournament-search"`. Razdelkoma "Ongoing" in "Upcoming" dodaj `id`. Dodaj `<p id="no-results" class="hidden">No tournaments found.</p>`.

### 7. Nalaganje z iskalnim izrazom
- **Zahteve:** F9, F12
- **Datoteka:** `frontend/js/tournaments.js`
- **Delo:** `naloziTurnirje(izraz = "")` doda `?search=` + `encodeURIComponent(izraz)`, kadar izraz ni prazen. Brez izraza kliče `/api/tournaments` kot zdaj.

### 8. Prikaz statusa na kartici
- **Zahteve:** F10, F13
- **Datoteka:** `frontend/js/tournaments.js`
- **Delo:** pogoj `startDate <= zdaj` premakni v pomožno funkcijo. Uporabi jo za razporeditev v razdelka in za nov element s statusom "Ongoing" ali "Upcoming". Besedilo nastavi s `textContent`.

### 9. Sporočilo ob praznem rezultatu
- **Zahteve:** F11, F13
- **Datoteka:** `frontend/js/tournaments.js`
- **Delo:** če je izraz neprazen in ni zadetkov, skrij oba razdelka in prikaži `#no-results`. Sicer razdelka prikaži in sporočilo skrij. Prazen celoten seznam še naprej prikaže "No ongoing tournaments." in "No upcoming tournaments.".

### 10. Poslušalec `input` z zakasnitvijo
- **Zahteve:** F9, F12
- **Datoteka:** `frontend/js/tournaments.js`
- **Delo:** na `#tournament-search` dodaj poslušalec `input`, ki ob vsakem vnosu prekliče prejšnji časovnik in po 300 ms pokliče `naloziTurnirje(polje.value.trim())`.

### 11. Zaščita pred zastarelimi odgovori
- **Zahteve:** F9
- **Datoteka:** `frontend/js/tournaments.js`
- **Delo:** vsak klic `naloziTurnirje` dobi zaporedno številko. Odgovor, ki ni od zadnjega klica, se ne prikaže.

### 12. Frontend testi
- **Zahteve:** F8–F12
- **Datoteka:** `frontend/tests/tournaments.test.js`
- **Testi** (z `jest.useFakeTimers()` in `await jest.advanceTimersByTimeAsync(300)`):
  - iskalno polje ni `disabled` (F8),
  - vnos "a b&c" po 300 ms pošlje en zahtevek na `/api/tournaments?search=a%20b%26c`; pred 300 ms zahtevka ni (F9),
  - kartica prikaže ime, datum začetka in status "Ongoing" oziroma "Upcoming" (F10),
  - iskanje brez zadetkov prikaže "No tournaments found." in skrije razdelka (F11),
  - izpraznjeno polje pošlje zahtevek na `/api/tournaments` brez `search` in znova prikaže razdelka (F12),
  - ime turnirja z `<b>` se prikaže kot besedilo, ne kot element (F13),
  - obstoječi štirje testi še vedno uspejo.

### 13. Končno preverjanje
- `npm run lint` v korenu: brez napak in brez novih opozoril,
- `npm test` v `backend/` in v `frontend/`: vsi testi uspejo,
- ročni preizkus z `npm run dev` v `backend/` (http://localhost:3000/tournaments.html): iskanje dela imena z velikimi črkami, iskanje brez zadetkov, izpraznjeno polje.

## Pokritost zahtev

| Zahteva | Naloge |
| ------- | ------ |
| F1 | 1, 4 |
| F2 | 1, 4 |
| F3 | 1, 4 |
| F4 | 2, 4 |
| F5 | 3, 4 |
| F6 | 1, 4 |
| F7 | 4 |
| F8 | 6, 12 |
| F9 | 7, 10, 11, 12 |
| F10 | 8, 12 |
| F11 | 6, 9, 12 |
| F12 | 7, 10, 12 |
| F13 | 8, 9, 12 |
