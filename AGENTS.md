# AGENTS.md

Navodila za agente. DemaciaHub je spletna aplikacija za organizacijo turnirjev v igri League of Legends (ekipe, prijave, bracket, rezultati). Backend je Node.js/Express z MongoDB (Mongoose), frontend so statične HTML/JS strani, ki jih streže isti Express strežnik.

## Ukazi

| Namen | Ukaz | Mapa |
| ----- | ---- | ---- |
| Namestitev odvisnosti | `npm ci` | koren, `backend/`, `frontend/` |
| Zagon (backend streže tudi frontend) | `npm run dev` | `backend/` (http://localhost:3000) |
| Lint (frontend + backend) | `npm run lint` | koren |
| Testi backenda | `npm test` | `backend/` |
| Testi frontenda | `npm test` | `frontend/` |
| Gradnja paketa za namestitev | `npm run build` | koren |

Zagon potrebuje lokalno MongoDB in datoteko `backend/.env` (`PORT`, `MONGODB_URI`, `SESSION_SECRET`). Testi baze ne potrebujejo, ker so modeli mockani.

## Struktura projekta

```
backend/
  server.js          vstopna točka (povezava z bazo, express, seja, statika)
  routes/            definicije poti (tanke, brez logike)
  controllers/       poslovna logika za posamezno pot
  middleware/        npr. preveriAvtentikacijo (seja)
  models/            Mongoose modeli (User, Team, TeamInvite, Tournament, Registration, Match)
  tests/             Jest + Supertest (helpers.js, mocks/modelMock.js)
frontend/
  *.html, js/, css/  statične strani in skripte (vanilla JS)
  tests/             Jest + jsdom
docs/                dokumentacija (glej spodaj)
scripts/build.js     gradnja paketa v dist/
.github/workflows/   CI/CD (ci-cd.yml)
```

## Obstoječa dokumentacija in kdaj jo prebrati

- `docs/05-uporabniske-zgodbe.md`: pred implementacijo ali spremembo funkcionalnosti (sprejemni kriteriji).
- `docs/02-funkcionalnosti-in-obseg.md`: za obseg MVP.
- `docs/03-podatkovni-model.md`: pred spremembo modelov ali zbirk.
- `docs/04-arhitektura-in-tehnoloski-sklad.md` in `docs/adr/`: pred predlogom tehnološke ali arhitekturne spremembe. Nove odločitve zapiši kot nov ADR (predloga `docs/adr/adr-template.md`), obstoječih ADR ne spreminjaj.
- `docs/06-wireframes.md`, `docs/wireframes/`: pri spremembah uporabniškega vmesnika.
- `docs/07-pregled-projekta.md`: stanje implementacije in znane pomanjkljivosti. Teh ne popravljaj, razen če je to naloga.

## Konvencije kodiranja in poimenovanja

- Backend je CommonJS (`require`), Express 5, Mongoose.
- Odmik 4 presledki, dvojni narekovaji, podpičja.
- Imena funkcij v controllerjih so slovenska (`ustvariTurnir`, `pridobiBracket`), imena polj v modelih angleška (`name`, `startDate`, `maxTeams`).
- Odgovori z napako so JSON `{ sporocilo: "..." }` v slovenščini z ustrezno kodo (400, 401, 403, 404, 409). Poti, ki zahtevajo prijavo, uporabijo `preveriAvtentikacijo`.
- Frontend: vanilla JS, `fetch` s `credentials: "include"`, DOM gradi z `createElement` in `textContent` (brez `innerHTML` z uporabniškimi podatki).
- Teste piši v isti slogu kot obstoječe (poimenovanje `*.test.js`, opisi v slovenščini).

## Skilli

V `.claude/skills/` so navodila za ponavljajoča se opravila. Preden začneš delo, ki ustreza opisu skilla, ga naloži in sledi njegovim korakom. Pisanje po zgledu obstoječe kode skillu ne zadošča. V sporočilu ob koncu navedi, katere skille si uporabil.

- `dodaj-api-koncno-tocko`: nova ali razširjena API pot (route, controller, testi) v backendu. Velja tudi za spremembo obstoječe poti.
- `pisi-teste`: pisanje Jest testov (backend Supertest z mock, frontend jsdom).

## Varnostne omejitve in hook

Nastavitve so v `.claude/settings.json` in veljejo za vse člane projekta:

- **Prepovedano (deny)**: branje in urejanje `.env` in `.env.*` (v korenu in v `backend/`), `rm -rf`, `git push --force` / `-f`.
- **Vprašaj (ask)**: urejanje `.github/workflows/**` (agent mora počakati na potrditev).
- **Hook (PostToolUse po Edit/Write)**: `.claude/hooks/lint-datoteke.sh` požene ESLint na spremenjeni `.js` datoteki. Če najde napake, jih izpiše agentu, da jih takoj popravi.

Če te omejitve ovirajo nalogo, jih ne obidi z drugim ukazom, ampak vprašaj uporabnika.

## MCP strežnik

V `.mcp.json` je nastavljen strežnik **playwright** (`@playwright/mcp`, brskalnik brez prikaza). Uporabi ga, ko moraš preveriti, da spremenjena stran v brskalniku res deluje: odpri `http://localhost:3000`, preglej strani, vnesi besedilo v polja in preveri rezultat.

- Pred uporabo preveri ali aplikacija teče na `http://localhost:3000`, če ne jo zaženi z `npm run dev` v `backend/` (potrebuje MongoDB).
- V `.mcp.json` ne zapisuj žetonov ali gesel; če jih strežnik kdaj potrebuje, jih beri iz spremenljivk okolja (`${IME}`).

## Preden oddaš spremembo

1. Zaženi `npm run lint` v korenu. Napak ne sme biti, novih opozoril ne dodajaj.
2. Zaženi `npm test` v `backend/` in v `frontend/`. Vsi testi morajo uspeti.
3. Za novo ali spremenjeno funkcionalnost dodaj teste.

Če lint ali testi padejo, spremembe ne oddaj, ampak jih najprej popravi.

## Brez potrditve uporabnika ne spreminjaj

- `.github/workflows/` (CI/CD cevovod),
- `.env` in drugih `.env.*` datotek (tudi ne beri jih in ne izpisuj njihove vsebine),
- konfiguracije namestitve (Azure, GitHub okolja, skrivnosti),
- `eslint.config.js` (pravil ne omiljaj, da bi lint prešel),
- `package-lock.json` (ne urejaj ročno, spremenijo se samo z npm),
- `backend/models/` (spremembe sheme vplivajo na podatke v bazi) in obstoječih ADR-jev.
