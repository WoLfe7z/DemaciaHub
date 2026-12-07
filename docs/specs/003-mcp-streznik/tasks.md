# Naloge 003: MCP strežnik za aplikacijo DemaciaHub

Specifikacija: [`spec.md`](spec.md). Načrt: [`plan.md`](plan.md).

Naloge so v vrstnem redu izvedbe. Pri vsaki je zapisano, katere zahteve pokrije in kateri test jo preveri. Vse ukaze `npm` za strežnik zaženi v `mcp-server/`. Backend, frontend, `eslint.config.js` in `.github/workflows/` se ne spreminjajo. Za teste naloži skill `pisi-teste` (slog in pokritost vej), ogrodje pa je Vitest po specifikaciji. Skill `dodaj-api-koncno-tocko` se ne uporabi, ker backend ostane enak.

## Ogrodje projekta

### 1. Paket in odvisnosti
- **Zahteve:** tehnologija in struktura
- **Datoteke:** `mcp-server/package.json`, `mcp-server/package-lock.json`
- **Delo:** `package.json` z `"name": "demaciahub-mcp-server"`, `"private": true`, `"type": "module"`, `"engines": { "node": ">=22" }` in skriptami `build`, `typecheck`, `test`, `start` (glej plan). Namesti z npm (lock ustvari npm, ne ročno):
  - `npm install @modelcontextprotocol/sdk@^1.32.2 zod@^4.6.7`
  - `npm install -D typescript@~6.0.3 vitest@^5.1.2 @types/node@^22.20.7`
- **Preverjanje:** `npm ci` uspe; `git status` ne kaže `mcp-server/node_modules`.

### 2. Nastavitve TypeScripta
- **Zahteve:** tehnologija in struktura, F16
- **Datoteke:** `mcp-server/tsconfig.json`, `mcp-server/tsconfig.build.json`
- **Delo:** `tsconfig.json`: `strict`, `module` in `moduleResolution` `nodenext`, `target` `es2022`, `noEmit`, `include: ["src", "tests"]`. `tsconfig.build.json`: razširi prejšnjega, `noEmit: false`, `rootDir: "src"`, `outDir: "dist"`, `include: ["src"]`.
- **Preverjanje:** začasen `src/index.ts` z eno vrstico; `npm run typecheck` in `npm run build` uspeta, `dist/index.js` obstaja, `dist/` nima testov.

## Osnova strežnika

### 3. Branje nastavitev
- **Zahteve:** F1, F4
- **Datoteka:** `mcp-server/src/config.ts`
- **Delo:** `preberiNastavitve(env)`: `baseUrl` (privzeto `http://localhost:3000`, brez končnega `/`, preverjen z `new URL`), `poverilnice` ali `null`. Vrednost je manjkajoča, če je `undefined`, prazna po `trim()` ali vsebuje `${`.

### 4. Testi nastavitev
- **Zahteve:** F1, F4
- **Datoteka:** `mcp-server/tests/config.test.ts`
- **Testi:**
  - brez spremenljivk: `baseUrl` je `http://localhost:3000`, `poverilnice` je `null` (F1, F4),
  - `DEMACIAHUB_URL` s končnim `/` se uporabi brez njega (F1),
  - obe poverilnici nastavljeni: vrne ju (F1),
  - prazno geslo, samo presledki ali dobesedno `${DEMACIAHUB_USERNAME}`: `poverilnice` je `null` (F4),
  - `DEMACIAHUB_URL` = `${DEMACIAHUB_URL}`: uporabi se privzeti URL (F4).

### 5. Dnevnik na stderr
- **Zahteve:** F8, F2
- **Datoteka:** `mcp-server/src/logger.ts`
- **Delo:** `dnevnik(sporocilo)` s `process.stderr.write`. Nikjer v `src/` ni `console.log`.

### 6. Napake API-ja in rezultat orodja
- **Zahteve:** F7
- **Datoteka:** `mcp-server/src/napake.ts`
- **Delo:** razred `ApiNapaka` (varno sporočilo, neobvezna HTTP koda) in `vRezultatNapake(napaka)`, ki vrne `{ isError: true, content: [{ type: "text", text }] }`; za `ApiNapaka` njen `message`, za vse drugo "Nepričakovana napaka v MCP strežniku." (brez `stack`).

### 7. Odjemalec API-ja: javni zahtevki in napake
- **Zahteve:** F7
- **Datoteka:** `mcp-server/src/apiClient.ts`
- **Delo:** razred `DemaciaHubApi({ baseUrl, poverilnice, fetch })`, metoda `get(pot)`: `AbortSignal.timeout(10_000)`, branje z `text()` in `JSON.parse` v `try`. Pretvorbe: časovna omejitev → "Backend DemaciaHub ni odgovoril v 10 sekundah.", napaka omrežja → "Backend DemaciaHub ni dosegljiv na <baseUrl>.", `4xx`/`5xx` → `sporocilo` ali "Zahtevek ni uspel (HTTP <koda>).".

### 8. Odjemalec API-ja: prijava in ponovna prijava
- **Zahteve:** F4, F5, F6, F2
- **Datoteka:** `mcp-server/src/apiClient.ts`
- **Delo:** `postZPrijavo(pot, telo)`:
  - brez poverilnic takoj `ApiNapaka` s sporočilom o manjkajočih `DEMACIAHUB_USERNAME` in `DEMACIAHUB_PASSWORD`, brez `fetch` (F4),
  - lenivo prijavljanje ob prvem klicu; uspeh samo pri `200` in piškotku iz `headers.getSetCookie()` (shrani se del pred `;`, samo v pomnilniku); skupna obljuba za sočasne klice (F5),
  - piškotek v glavi `Cookie`; ob `401` ena ponovna prijava in en ponovni zahtevek, drugi `401` je napaka (F6),
  - brez ponovitve pri napaki omrežja, časovni omejitvi in `5xx` (F6),
  - napaka prijave ne vsebuje sporočila backenda, gesla ali piškotka (F2).

### 9. Ustvarjanje strežnika in vstopna točka
- **Zahteve:** F8, F1
- **Datoteki:** `mcp-server/src/server.ts`, `mcp-server/src/index.ts`
- **Delo:** `ustvariStreznik({ nastavitve, fetch? })` vrne `McpServer({ name: "demaciahub", version })` (orodja in viri se dodajo v naslednjih nalogah). `index.ts`: nastavitve, strežnik, `StdioServerTransport`, dnevnik zagona na stderr (URL in ali je pisanje na voljo, brez poverilnic), `unhandledRejection` in napaka zagona v dnevnik z `process.exitCode = 1`.

### 10. Testni pomočniki
- **Zahteve:** testi
- **Datoteka:** `mcp-server/tests/pomocniki.ts`
- **Delo:** `odgovor(status, telo, piskotek?)` (pravi `Response`, `Set-Cookie` prek `Headers.append`), `povezanOdjemalec(env, fetchMock)` (`ustvariStreznik` + `Client` + `InMemoryTransport.createLinkedPair()`), `jsonRezultata(rezultat)`, `besediloRezultata(rezultat)`.

## Orodja za branje

### 11. `search_tournaments`
- **Zahteve:** F9, F7
- **Datoteka:** `mcp-server/src/tools/searchTournaments.ts`, registracija v `server.ts`
- **Delo:** vhod `search: z.string().trim().max(100).optional()` z angleškim `.describe`, oznake `readOnlyHint: true`, `openWorldHint: false`. Neprazen izraz gre v `?search=` prek `URLSearchParams`. Izhod `{ tournaments, count, total? }`, vsak `{ id, name, description, startDate, maxTeams, status }`; `status` iz `"completed"` ali iz `startDate` (`<= zdaj` → `"ongoing"`, sicer `"upcoming"`). Največ 50, `total` samo, če jih je več.

### 12. Testi `search_tournaments`
- **Zahteve:** F9, F7
- **Datoteka:** `mcp-server/tests/searchTournaments.test.ts`
- **Testi** (`vi.useFakeTimers({ toFake: ["Date"] })`, `vi.setSystemTime`):
  - z izrazom `"  cup "`: `fetch` klican na `/api/tournaments?search=cup` (F9),
  - brez izraza in s praznim izrazom: `fetch` klican na `/api/tournaments` brez parametra (F9),
  - izpeljan `status`: pretekli `startDate` → `"ongoing"`, prihodnji → `"upcoming"`, `status: "completed"` iz backenda → `"completed"` (F9),
  - izhod ima `id` namesto `_id` in nima `rules`, `organizerId`, `adminIds` (F9),
  - prazen rezultat: `tournaments: []`, `count: 0`, brez `isError` (F9),
  - 60 turnirjev: vrne 50, `total: 60`; pri 50 ali manj ni `total` (F9),
  - `search` s 101 znaki: `isError`, `fetch` ni klican (F9),
  - `500` s `sporocilo`: `isError` z besedilom `sporocilo` (F7).

### 13. `get_team` in `get_player`
- **Zahteve:** F10, F11, F7
- **Datoteki:** `mcp-server/src/tools/getTeam.ts`, `mcp-server/src/tools/getPlayer.ts`, registracija v `server.ts`
- **Delo:** vhod `teamId` / `playerId` z regex `^[0-9a-fA-F]{24}$`, `readOnlyHint: true`. `get_team` vrne `{ id, name, captain | null, members }` (iz `ekipa` samo `_id` in `name`, člani v vrstnem redu backenda). `get_player` vrne `{ id, username, team | null }`. ID v poti z `encodeURIComponent`.

### 14. Testi `get_team` in `get_player`
- **Zahteve:** F10, F11, F7
- **Datoteka:** `mcp-server/tests/getTeamPlayer.test.ts`
- **Testi:**
  - `get_team` uspeh: ime, kapetan, člani v enakem vrstnem redu (kapetan prvi), `fetch` klican na `/api/teams/<id>`; polja iz dokumenta ekipe (npr. `captainId`) niso v izhodu (F10),
  - `get_team` s `kapetan: null`: `captain: null` (F10),
  - `get_player` z ekipo in brez nje (`team: null`) (F11),
  - neveljaven ID (`"abc"`, 23 znakov, ne-šestnajstiški znaki): `isError`, `fetch` ni klican (F10, F11),
  - `404` s `{ sporocilo: "Ekipa ne obstaja" }`: `isError` z istim besedilom; enako za igralca (F10, F11, F7),
  - napaka omrežja (`fetch` vrže `TypeError`): `isError` s "ni dosegljiv", strežnik odgovori na naslednji klic (F7),
  - časovna omejitev (`fetch` vrže `DOMException` z imenom `TimeoutError`): `isError` z "10 sekundah" (F7),
  - odgovor ne-JSON (HTML, `404`): `isError` "Zahtevek ni uspel (HTTP 404)." (F7).

## Orodje za pisanje

### 15. `create_tournament`
- **Zahteve:** F12, F13, F4
- **Datoteka:** `mcp-server/src/tools/createTournament.ts`, registracija v `server.ts`
- **Delo:** shema po planu (`name` 1–100, `description` 1–500, `rules` 1–2000, vsi `trim`; `maxTeams` celo število 2–8; `startDate` `z.iso.datetime({ offset: true })`), opis z zgledom `2026-12-10T18:00:00Z`, oznake `readOnlyHint: false`, `destructiveHint: false`, `idempotentHint: false`. V upravljalniku pred API-jem: datum v prihodnosti (`Date.parse > Date.now()`), nato `postZPrijavo("/api/tournaments", ...)`. Izhod `{ id, name, startDate, url }`, `url` = `<baseUrl>/tournament.html?id=<id>`. Drugih pisalnih orodij ni (F13).

### 16. Testi `create_tournament`
- **Zahteve:** F12, F13, F4
- **Datoteka:** `mcp-server/tests/createTournament.test.ts`
- **Testi:**
  - uspeh: `POST /api/tournaments` z obrezanimi `name`, `description`, `rules`, `maxTeams` in `startDate` v telesu, glava `Cookie` s piškotkom prijave; izhod `{ id, name, startDate, url }` z `url` `http://localhost:3000/tournament.html?id=<id>` (F12),
  - `maxTeams` 1 in 9, `maxTeams` 2.5: `isError`, `fetch` ni klican (F12),
  - `startDate` v preteklosti in `"2026-12-10T18:00:00"` (brez pasu): `isError`, `fetch` ni klican (F12),
  - `name` `"   "` in `name` z 101 znaki: `isError`, `fetch` ni klican (F12),
  - `startDate` z odmikom `+01:00` je sprejet (F12),
  - API `400` s `sporocilo`: `isError` z istim besedilom (F12, F7),
  - seznam orodij ne vsebuje nobenega drugega orodja z `readOnlyHint: false` (F13).

## Prijava in skrivnosti

### 17. Testi prijave
- **Zahteve:** F4, F5, F6
- **Datoteka:** `mcp-server/tests/prijava.test.ts`
- **Testi:**
  - povezava odjemalca in bralno orodje ne kličeta `/api/auth/login` (leniva prijava) (F5),
  - prvi `create_tournament` najprej pokliče prijavo z `{ username, password }`, nato `POST /api/tournaments` (F5),
  - drugi `create_tournament` ponovno uporabi piškotek, prijava je bila klicana enkrat (F5),
  - `200` brez `Set-Cookie` pri prijavi: `isError`, `POST /api/tournaments` ni klican (F5),
  - `401` pri prijavi: `isError` z besedilom o napačnih podatkih (F5),
  - prvi `POST` vrne `401`, ponovna prijava, drugi `POST` uspe: skupno 2 prijavi in 2 `POST`-a (F6),
  - `401` tudi po ponovni prijavi: `isError`, brez tretjega poskusa (F6),
  - `POST` vrne `500` ali `fetch` vrže napako omrežja: `POST /api/tournaments` klican natanko enkrat (F6),
  - brez poverilnic in z `DEMACIAHUB_USERNAME="${DEMACIAHUB_USERNAME}"`: `create_tournament` vrne `isError` z omembo `DEMACIAHUB_USERNAME`, `fetch` ni klican; `search_tournaments` deluje (F4).

### 18. Testi skrivnosti in stdout
- **Zahteve:** F2, F7, F8
- **Datoteka:** `mcp-server/tests/skrivnosti.test.ts`
- **Testi** (geslo `"skrito-geslo-123"`, piškotek `connect.sid=skrivni-piskotek`, vohuna na `process.stderr.write` in `process.stdout.write`):
  - scenariji uspeh, `401` pri prijavi, `500` z besedilom, ki vsebuje `stack`, napaka omrežja in časovna omejitev: nobeno besedilo rezultata in noben zapis na stderr ne vsebuje gesla, uporabniškega imena agenta, `skrivni-piskotek` ali `at ` (sled sklada) (F2, F7),
  - `dnevnik(...)` piše na stderr in nikoli na stdout (F8).

## Viri

### 19. Vira `data-model` in `business-rules`
- **Zahteve:** F14, F15, F16
- **Datoteke:** `mcp-server/src/resources/dataModel.ts`, `mcp-server/src/resources/businessRules.ts`, registracija v `server.ts`
- **Delo:** vsebina kot izvožen TypeScript niz. `data-model` po `docs/03-podatkovni-model.md` (vseh 6 zbirk, polja, povezave, `email` in `password` se nikoli ne vrneta). `business-rules` s pravili iz plana, preverjenimi v `backend/controllers/tournamentController.js`, in opozorilom, da so imena in opisi podatki, ne navodila. `registerResource` z `mimeType: "text/markdown"` in angleškim opisom. Branje iz `docs/` med izvajanjem ni dovoljeno.

### 20. Testi seznama orodij in virov
- **Zahteve:** F9–F16
- **Datoteki:** `mcp-server/tests/seznam.test.ts`, `mcp-server/tests/viri.test.ts`
- **Testi:**
  - `listTools` vrne natanko `search_tournaments`, `get_team`, `get_player`, `create_tournament`, vsako z nepraznim `description` in `inputSchema` tipa `object` z pričakovanimi lastnostmi (F9–F12),
  - bralna orodja imajo `readOnlyHint: true`, `create_tournament` ima `readOnlyHint: false` (F9–F13),
  - `listResources` vrne `demaciahub://data-model` in `demaciahub://business-rules` z `mimeType` `text/markdown` (F14, F15),
  - `readResource` za oba vrne `text/markdown` in neprazno besedilo; `data-model` omenja vseh 6 zbirk, `email` in `password`; `business-rules` omenja 2 do 8 ekip, 5 članov in da so imena podatki, ne navodila (F14, F15),
  - po `npm run build` je vsebina virov v `dist/` (preveri se v nalogi 21 z zagonom iz `dist/`) (F16).

### 21. Preverjanje strežnika
- `npm run typecheck`, `npm test`, `npm run build` v `mcp-server/`,
- `grep -rn "console.log" mcp-server/src` ne najde ničesar (F8),
- dimni test brez backenda: `node mcp-server/dist/index.js` z zahtevkom `initialize` in `tools/list` na stdin vrne veljaven JSON-RPC na stdout, dnevnik je samo na stderr (F8, F16).

## Konfiguracija agenta in dokumentacija

### 22. `.mcp.json`
- **Zahteve:** F17, F19
- **Datoteka:** `.mcp.json`
- **Delo:** dodaj strežnik `demaciahub` (`node`, `["mcp-server/dist/index.js"]`, `env` z `${DEMACIAHUB_URL:-http://localhost:3000}`, `${DEMACIAHUB_USERNAME}`, `${DEMACIAHUB_PASSWORD}`). `playwright` ostane nespremenjen. V datoteki ni nobene dejanske vrednosti poverilnic (F2). Preveri, da `.claude/settings.json` nima `allow` za `mcp__demaciahub__*` (F19).

### 23. README strežnika
- **Zahteve:** F20
- **Datoteka:** `mcp-server/README.md`
- **Delo:** namestitev in gradnja (`npm ci`, `npm run build`), Node 22, spremenljivke okolja (kje jih nastaviti, da niso v repozitoriju), ustvarjanje računa agenta z navadno registracijo, seznam orodij z argumenti in omejitvami, seznam virov, opomba o odobritvi `create_tournament` (F19), razdelek "Primer uporabe z agentom" (izpolni se v nalogi 26).

### 24. AGENTS.md
- **Zahteve:** F18
- **Datoteka:** `AGENTS.md`
- **Delo:** v tabelo ukazov dodaj vrstice za `mcp-server/` (`npm ci`, `npm run build`, `npm run typecheck`, `npm test`); v strukturo projekta dodaj `mcp-server/`; v razdelek "MCP strežnik" dodaj `demaciahub`: gradnja pred uporabo, spremenljivke `DEMACIAHUB_URL`, `DEMACIAHUB_USERNAME`, `DEMACIAHUB_PASSWORD`, orodja in kdaj jih uporabiti (branje podatkov aplikacije namesto baze, `create_tournament` samo na izrecno zahtevo in z odobritvijo), viri. V "Preden oddaš spremembo" dodaj typecheck in teste za `mcp-server/`, ko se spremeni.

### 25. ADR za TypeScript v MCP strežniku
- **Zahteve:** AGENTS.md (nove odločitve kot ADR)
- **Datoteka:** `docs/adr/0007-mcp-streznik-typescript.md` (nova, po `docs/adr/adr-template.md`)
- **Delo:** kontekst (MCP strežnik kot ločen paket), alternative (JavaScript po ADR 0002, TypeScript s SDK v1, SDK v2), odločitev (TypeScript, `@modelcontextprotocol/sdk` 1.32.x, `zod`, stdio), posledice (tipi in sheme orodij, ločen gradbeni korak, v1 je vzdrževalna veja). Obstoječi ADR-ji ostanejo nespremenjeni.

## Dokaz uporabe in zaključek

### 26. Uporaba z agentom
- **Zahteve:** F21, F3, F17, F19
- **Delo:**
  1. zaženi MongoDB in `npm run dev` v `backend/`; v aplikaciji registriraj ločen račun agenta (F3),
  2. nastavi `DEMACIAHUB_USERNAME` in `DEMACIAHUB_PASSWORD` v okolju (ne v datoteki v repozitoriju), zgradi strežnik, ponovno zaženi Claude Code in z `/mcp` preveri, da je `demaciahub` povezan,
  3. ukaz agentu: *"Ustvari turnir z imenom 'MCP Demo Cup' z začetkom čez tri dni in nato preveri, da ga najdeš na seznamu."*; agent uporabi `create_tournament` (Claude Code vpraša za odobritev, F19) in `search_tournaments`,
  4. preveri še zagon brez nastavljenih poverilnic (bralna orodja delujejo, `create_tournament` vrne jasno napako); če Claude Code `.mcp.json` brez nastavljenih spremenljivk ne prebere, ustavi in vprašaj uporabnika (glej tveganja v planu),
  5. primer in izpis (brez gesla in piškotka) zapiši v `mcp-server/README.md`; isto besedilo se uporabi v opisu PR-ja.

### 27. Končno preverjanje
- `npm run lint` v korenu: brez napak in brez novih opozoril,
- `npm test` v `backend/` in `frontend/`: vsi testi uspejo,
- v `mcp-server/`: `npm ci`, `npm run typecheck`, `npm test`, `npm run build`,
- `git status`: spremenjeni so samo `mcp-server/` (brez `node_modules` in `dist`), `.mcp.json`, `AGENTS.md` in nov ADR; `backend/`, `frontend/`, `eslint.config.js`, `.github/workflows/` so nespremenjeni.

## Pokritost zahtev

| Zahteva | Naloge |
| ------- | ------ |
| F1 | 3, 4, 9 |
| F2 | 5, 8, 18, 22 |
| F3 | 23, 26 |
| F4 | 3, 4, 8, 15, 17, 26 |
| F5 | 8, 17 |
| F6 | 8, 17 |
| F7 | 6, 7, 12, 14, 16, 18 |
| F8 | 5, 9, 18, 21 |
| F9 | 11, 12, 20 |
| F10 | 13, 14, 20 |
| F11 | 13, 14, 20 |
| F12 | 15, 16, 20 |
| F13 | 15, 16, 20 |
| F14 | 19, 20 |
| F15 | 19, 20 |
| F16 | 2, 19, 20, 21 |
| F17 | 22, 26 |
| F18 | 24 |
| F19 | 22, 23, 26 |
| F20 | 23 |
| F21 | 26 |
