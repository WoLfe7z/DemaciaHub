# Načrt 001: Iskanje turnirjev po imenu (US-13)

Specifikacija: [`spec.md`](spec.md). Naloge: [`tasks.md`](tasks.md).

## Datoteke, ki se spremenijo

| Datoteka | Sprememba | Zahteve |
| -------- | --------- | ------- |
| `backend/controllers/tournamentController.js` | `pridobiTurnirje` prebere `req.query.search` in po potrebi filtrira po imenu. Doda se pomožna funkcija za ubežanje posebnih znakov. | F1–F7 |
| `backend/tests/tournaments.test.js` | Novi testi v obstoječem bloku `describe("GET /api/tournaments")`. | F1–F7 |
| `frontend/tournaments.html` | Iskalno polje izgubi `disabled` in dobi `id`. Doda se skrit element za sporočilo "No tournaments found.". Razdelka dobita `id`, da ju lahko skrijemo. | F8, F11 |
| `frontend/js/tournaments.js` | `naloziTurnirje` sprejme iskalni izraz. Doda se poslušalec `input` z zakasnitvijo, prikaz statusa in sporočilo ob praznem rezultatu. | F9–F13 |
| `frontend/tests/tournaments.test.js` | Novi testi za iskanje. | F9–F12 |

Ne spremenijo se: `backend/routes/tournamentRoutes.js` (pot `GET /` je že javna), `backend/server.js`, `backend/models/`, `eslint.config.js`, `.github/workflows/`, `package-lock.json`. Nove odvisnosti niso potrebne.

## Pristop za backend

Vse spremembe so v funkciji `pridobiTurnirje`.

1. Preberi `const {search} = req.query;`.
2. Če `search` obstaja, a ni niz, vrni `400` s `{ sporocilo: "Iskalni izraz mora biti besedilo." }` (F5). Express 5 iz `?search=a&search=b` naredi tabelo, zato je to primer, ki ga test preveri.
3. Izraz obreži s `trim()` (F3).
4. Sestavi filter:
   - prazen izraz ali brez izraza: `{}`, torej vsi turnirji (F2),
   - sicer: `{ name: { $regex: ubeziRegex(izraz), $options: "i" } }` (F1, F4).
5. `Tournament.find(filter).sort({startDate: 1})` ostane kot zdaj (F1, urejenost).
6. Blok `catch` ostane nespremenjen (F7).

Pomožna funkcija v isti datoteki:

```js
function ubeziRegex(besedilo) {
    return besedilo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
```

Ubežanje je nujno: brez njega bi izraz `(` povzročil napako baze (500), izraz `.*` pa bi vrnil vse turnirje.

Pot ostane javna (F6). Prazen rezultat je `[]` s kodo 200, kar se zgodi samo od sebe.

## Pristop za frontend

**HTML (`tournaments.html`):**
- iskalno polje: odstrani `disabled`, dodaj `id="tournament-search"` (F8),
- razdelkoma "Ongoing" in "Upcoming" dodaj `id` (npr. `ongoing-section`, `upcoming-section`),
- pod naslov dodaj `<p id="no-results" class="hidden">No tournaments found.</p>` (F11). Razred `.hidden` že obstaja v `css/app.css`.

**JS (`tournaments.js`):**
1. `naloziTurnirje(izraz = "")` sestavi URL: `/api/tournaments`, z izrazom pa `/api/tournaments?search=` + `encodeURIComponent(izraz)` (F9).
2. Na kartico doda nov element `p` s statusom "Ongoing" ali "Upcoming". Status izračuna z istim pogojem kot razporeditev v razdelka (`startDate <= zdaj`). Pogoj se premakne v eno pomožno funkcijo, da se ne podvoji (F10).
3. Če je izraz neprazen in ni zadetkov: skrij oba razdelka in prikaži `#no-results` (F11). Sicer prikaži razdelka in skrij sporočilo.
4. Poslušalec `input` na iskalnem polju: ob vsakem vnosu prekliče prejšnji časovnik in nastavi novega za 300 ms, ki pokliče `naloziTurnirje(polje.value.trim())` (F9). Prazno polje pokliče nalaganje brez izraza, kar prikaže celoten seznam (F12).
5. Zaščita pred zastarelimi odgovori: vsak klic dobi zaporedno številko. Odgovor, ki ni od zadnjega klica, se zavrže.
6. Vse besedilo gre v DOM s `textContent` in `createElement` (F13), kot zdaj.

## Testi

**Backend:** isti način kot obstoječi test. `Tournament.find` vrne objekt z `sort`, test pa preveri, s katerim filtrom je bil `find` poklican.

**Frontend:** `pocakaj()` uporablja `setTimeout`, zato ne deluje z lažnimi časovniki Jesta. V testih iskanja zato uporabim `jest.useFakeTimers()` in `await jest.advanceTimersByTimeAsync(300)`, ki premakne čas in počaka na obljube. Vnos sprožim z nastavitvijo `value` in `dispatchEvent(new Event("input"))`.

## Tveganja

| Tveganje | Posledica | Ukrep |
| -------- | --------- | ----- |
| Posebni znaki niso ubežani | `(` vrne 500, `.*` vrne vse turnirje. | Funkcija `ubeziRegex` in test za F4. |
| Odgovori pridejo v napačnem vrstnem redu | Na zaslonu ostanejo rezultati starejšega iskanja. | Zaporedna številka klica (točka 5 zgoraj). |
| Podvojen klic `naloziTurnirje()` na koncu `tournaments.js` (znana pomanjkljivost v `docs/07`) | Ob nalaganju strani gresta dva enaka zahtevka. Iskanja ne pokvari. | Po specifikaciji je izven obsega, zato ostane. Testi štejejo samo klice po vnosu. Odstranim ga le, če se strinjaš. |
| Ne-niz `search` | Brez preverjanja bi `trim()` na tabeli vrgel napako in vrnil 500. | Preverjanje tipa in test za F5. |
| Kdaj prikazati "No tournaments found." | Obstoječi test pričakuje, da prazen celoten seznam prikaže "No ongoing tournaments." in "No upcoming tournaments.". | Sporočilo F11 se prikaže samo, ko je iskalni izraz neprazen. Obstoječi test ostane veljaven. |
| Iskanje po regexu brez indeksa | Pri zelo veliko turnirjih bi bilo iskanje počasno. | Za MVP sprejemljivo. Indeksa ne dodajamo, ker bi to spremenilo model. |
| Lažni časovniki v frontend testih | `pocakaj()` se z lažnimi časovniki ne konča in test obvisi. | V testih iskanja uporabim `advanceTimersByTimeAsync`. `helpers.js` ostane nespremenjen. |
| Status v bazi ni posodobljen | Polje `status` je vedno `upcoming`. | Status se izračuna iz `startDate`, kot določa specifikacija. |

## Preverjanje pred oddajo (AGENTS.md)

1. `npm run lint` v korenu: brez napak in brez novih opozoril.
2. `npm test` v `backend/` in v `frontend/`: vsi testi uspejo.
3. Ročni preizkus z `npm run dev` v `backend/`: iskanje, prazen rezultat, izpraznjeno polje.
