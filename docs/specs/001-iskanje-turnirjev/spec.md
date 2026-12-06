# Specifikacija 001: Iskanje turnirjev po imenu (US-13)

Vir zahtev: `docs/05-uporabniske-zgodbe.md`, US-13. Obseg: `docs/02-funkcionalnosti-in-obseg.md` (funkcionalnost 13, MVP).

## Cilj

Obiskovalec lahko na strani s turniri (`frontend/tournaments.html`) poišče turnirje po imenu ali delu imena. Iskanje opravi backend.

## Izhodišče

- `GET /api/tournaments` vrne vse turnirje, urejene po `startDate`. Pot je javna (brez prijave).
- `frontend/tournaments.html` ima iskalno polje (`disabled`) in ni povezano z logiko.
- `frontend/js/tournaments.js` naloži turnirje in jih razporedi v razdelka "Ongoing" (začetek v preteklosti ali zdaj) in "Upcoming".
- Model `Tournament` ostane nespremenjen.

## Funkcionalne zahteve

### Backend

- **F1:** `GET /api/tournaments?search=<besedilo>` vrne samo turnirje, katerih `name` vsebuje `<besedilo>`, ne glede na velike in male črke. Rezultati so urejeni po `startDate` naraščajoče.
- **F2:** Brez parametra `search`, s praznim ali samo presledki sestavljenim `search` pot vrne vse turnirje (obstoječe vedenje).
- **F3:** Presledki na začetku in koncu iskalnega izraza se odstranijo.
- **F4:** Posebni znaki v iskalnem izrazu (npr. `.`, `*`, `(`, `[`) se obravnavajo kot navadno besedilo, ne kot regularni izraz.
- **F5:** Če `search` ni niz, pot vrne `400` z `{ sporocilo: "..." }` v slovenščini.
- **F6:** Pot ostane javna (brez `preveriAvtentikacijo`). Brez zadetkov vrne `200` in prazen seznam `[]`.
- **F7:** Napaka baze vrne `500` z `{ sporocilo: "Napaka pri pridobivanju turnirjev." }` (obstoječe vedenje).

### Frontend

- **F8:** Iskalno polje v `tournaments.html` ni več `disabled`.
- **F9:** Ob vnosu besedila (dogodek `input`) frontend pokliče `GET /api/tournaments?search=...` z URL-kodiranim izrazom in prikaže rezultate v obstoječih razdelkih "Ongoing" in "Upcoming". Klici se zakasnijo (debounce, za približno 300 ms), da ne gredo ob vsaki tipki.
- **F10:** Pri vsakem rezultatu so prikazani ime, datum začetka in status ("Ongoing" ali "Upcoming", izpeljan iz `startDate` enako kot razporeditev v razdelka).
- **F11:** Če ni nobenega zadetka, se namesto razdelkov prikaže sporočilo "No tournaments found.".
- **F12:** Ko uporabnik izprazni iskalno polje, se ponovno prikaže celoten seznam.
- **F13:** Besedilo v DOM se vstavlja s `textContent`, ne z `innerHTML`.

## Odločitve

- Jezik uporabniškega vmesnika je angleški (obstoječe strani, npr. "No ongoing tournaments."), zato je sporočilo ob praznem rezultatu "No tournaments found.". Zgodba US-13 ga navaja kot "Ni najdenih turnirjev". Vsebina je enaka, jezik sledi vmesniku.
- Iskanje deluje na strežniku (zgodba pravi "sistem vrne"), ne s filtriranjem na odjemalcu.
- Status se prikaže kot izpeljan podatek iz `startDate`, ker polje `status` v modelu ni vzdrževano (privzeto `upcoming`).

## Izven obsega

- Spremembe modelov v `backend/models/`.
- Iskanje po drugih poljih (opis, organizator) in po ekipah.
- Paginacija, razvrščanje, filtriranje po statusu.
- Popravki drugih znanih pomanjkljivosti iz `docs/07-pregled-projekta.md` (npr. dvojni klic `naloziTurnirje()`, če ni nujno potreben za to nalogo).

## Testi

Backend (`backend/tests/tournaments.test.js`):
- iskanje z izrazom pokliče poizvedbo in vrne zadetke (F1),
- izraz s presledki in posebnimi znaki je pravilno obdelan (F3, F4),
- brez izraza in s praznim izrazom vrne vse turnirje (F2),
- `search` kot tabela vrne 400 (F5),
- pot deluje brez prijave in brez zadetkov vrne `[]` (F6),
- napaka baze vrne 500 (F7).

Frontend (`frontend/tests/tournaments.test.js`):
- vnos besedila pošlje zahtevek z `search` (F9),
- prikaz imena, datuma in statusa (F10),
- brez zadetkov se prikaže "No tournaments found." (F11),
- izpraznjeno polje ponovno naloži celoten seznam (F12).

## Sprejemni kriteriji (iz US-13)

1. Uporabnik lahko v iskalno polje vnese ime ali del imena turnirja. (F8, F9)
2. Sistem vrne vse turnirje, katerih ime vsebuje vneseno besedilo, ne glede na velike ali male črke. (F1)
3. Pri vsakem rezultatu so prikazani ime, datum začetka in status. (F10)
4. Če noben turnir ne ustreza, se prikaže sporočilo o praznem rezultatu. (F11)
5. Ko uporabnik izprazni iskalno polje, se prikaže celoten seznam. (F12)
