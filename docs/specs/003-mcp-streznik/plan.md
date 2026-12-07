# Načrt 003: MCP strežnik za aplikacijo DemaciaHub

Specifikacija: [`spec.md`](spec.md). Naloge: [`tasks.md`](tasks.md).

## Verzije in API SDK-ja (preverjeno 7. 12. 2026)

| Paket | Verzija | Vrsta | Opomba |
| ----- | ------- | ----- | ------ |
| `@modelcontextprotocol/sdk` | `^1.32.2` (zadnja, izšla 23. 10. 2026) | odvisnost | Uradni TypeScript SDK, zahteva Node >= 18, ESM (`"type": "module"`). |
| `zod` | `^4.6.7` | odvisnost | SDK ga ima kot peer (`^3.25 \|\| ^4.0`), zato ga namestimo sami. |
| `typescript` | `~6.0.3` | razvojna | Glej odločitev spodaj. |
| `vitest` | `^5.1.2` | razvojna | Zahteva Node `^22.12.0` (lokalno je 22.14.0). |
| `@types/node` | `^22.20.7` | razvojna | Usklajeno z Node 22. |

**Stanje SDK-ja.** `@modelcontextprotocol/sdk` 1.x je od izida v2 (27. 7. 2026) **vzdrževalna veja**: podpira specifikacijo MCP do verzije 2025-11-25, popravke in varnostne posodobitve pa dobiva najmanj 6 mesecev po izidu v2 (torej vsaj do konca januarja 2027). Trenutna stabilna verzija je v2 (`2.4.0`), ki je razdeljena v paketa `@modelcontextprotocol/server` in `@modelcontextprotocol/client`. Po odločitvi uporabnika sledimo specifikaciji in uporabimo **v1 (`@modelcontextprotocol/sdk@1.32.2`)**. Prehod na v2 je zapisan med tveganji.

**TypeScript.** `typescript@latest` je 7.0.2 (nova izvedba prevajalnika v Go). Izberemo `~6.0.3`, zadnjo izvedbo v JavaScriptu, ki je preizkušena z vsemi orodji (Vitest, tipi SDK-ja). Za ta projekt 7.x ne prinese ničesar, kar bi potrebovali.

**API, ki ga uporabimo (v1.32.2).** Uvozi morajo imeti končnico `.js` (ESM, `moduleResolution: nodenext`):

```ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";          // samo testi
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";  // samo testi
import { z } from "zod";

const server = new McpServer({ name: "demaciahub", version: "1.0.0" });

server.registerTool("get_team", {
    title: "Get team",
    description: "...",
    inputSchema: { teamId: z.string().regex(/^[0-9a-fA-F]{24}$/) },   // zod "raw shape"
    annotations: { readOnlyHint: true, openWorldHint: false },
}, async ({ teamId }) => ({ content: [{ type: "text", text: "..." }] }));

server.registerResource("data-model", "demaciahub://data-model",
    { title: "...", description: "...", mimeType: "text/markdown" },
    async (uri) => ({ contents: [{ uri: uri.href, mimeType: "text/markdown", text: "..." }] }));

await server.connect(new StdioServerTransport());

// testi
const [odjemalcev, streznikov] = InMemoryTransport.createLinkedPair();
await Promise.all([server.connect(streznikov), client.connect(odjemalcev)]);
await client.listTools(); await client.callTool({ name, arguments }); await client.readResource({ uri });
```

`server.tool(...)` in `server.resource(...)` sta v 1.x označena kot zastarela, zato ju ne uporabimo.

Vedenje SDK-ja, preverjeno z delujočim primerom v začasni mapi (ne v repozitoriju):

- Neveljaven vhod (`zod`) SDK **ne** vrže kot napako protokola, ampak vrne rezultat `{ isError: true, content: [{ type: "text", text: "MCP error -32602: Input validation error: ..." }] }`. Upravljalnik orodja se ne pokliče, zato tudi API ne. To je osnova za teste "brez klica API-ja" (F9 do F12).
- Upravljalnik dobi **že pretvorjene** vrednosti (`z.string().trim()` vrne obrezan niz).
- Če upravljalnik vrže izjemo, jo SDK pretvori v `isError: true` z `error.message`. Kljub temu vsako orodje lovi napake samo (F7), da besedilo vedno nadzorujemo.
- `z.iso.datetime({ offset: true })` sprejme `Z` ali odmik (`+01:00`), zavrne niz brez časovnega pasu in v JSON shemi da `format: "date-time"`. Zahteva sekunde (`2026-12-10T18:00:00Z`), kar zapišemo v opis orodja.
- `annotations` (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`) se prikažejo v `tools/list`.

## Struktura mape `mcp-server/`

```
mcp-server/
  package.json            "type": "module", engines node >=22, skripte build/typecheck/test/start
  package-lock.json       ustvari ga npm install (ne urejamo ga ročno)
  tsconfig.json           strict, module/moduleResolution nodenext, target es2022, vključuje src/ in tests/ (za typecheck)
  tsconfig.build.json     razširi tsconfig.json, samo src/, rootDir src, outDir dist
  README.md               F20, F21
  src/
    index.ts              vstopna točka: preberi konfiguracijo, ustvari strežnik, poveži StdioServerTransport
    config.ts             preberiNastavitve(env): baseUrl in poverilnice ali null (F1, F4)
    logger.ts             dnevnik samo na stderr (F8)
    apiClient.ts          DemaciaHubApi: fetch, časovna omejitev, prijava, piškotek, ponovna prijava, napake (F5, F6, F7)
    napake.ts             ApiNapaka in pretvorba v rezultat orodja z isError (F7)
    server.ts             ustvariStreznik({ nastavitve, fetch }): McpServer z vsemi orodji in viri
    tools/
      searchTournaments.ts  F9
      getTeam.ts            F10
      getPlayer.ts          F11
      createTournament.ts   F12, F13
    resources/
      dataModel.ts          F14 (vsebina kot TypeScript niz, F16)
      businessRules.ts      F15 (vsebina kot TypeScript niz, F16)
  tests/
    pomocniki.ts          povezanOdjemalec(env, fetchMock) prek InMemoryTransport, odgovor(status, telo, piskotek?)
    config.test.ts
    seznam.test.ts        seznam orodij in virov
    searchTournaments.test.ts
    getTeamPlayer.test.ts
    createTournament.test.ts
    prijava.test.ts
    skrivnosti.test.ts
    viri.test.ts
```

Imena datotek orodij so po imenu orodja (angleško), imena funkcij in spremenljivk v kodi slovenska kot v backendu (`preberiNastavitve`, `ustvariStreznik`, `izpeljiStatus`). Slog: 4 presledki, dvojni narekovaji, podpičja (AGENTS.md).

`package.json` skripte:

| Skripta | Ukaz |
| ------- | ---- |
| `build` | `tsc -p tsconfig.build.json` |
| `typecheck` | `tsc --noEmit` (src in testi) |
| `test` | `vitest run` |
| `start` | `node dist/index.js` |

Testi niso v `dist/` (ločen `tsconfig.build.json`). Ker so viri TypeScript nizi, gradnja ne potrebuje kopiranja datotek (F16).

## Druge datoteke, ki se spremenijo

| Datoteka | Sprememba | Zahteve |
| -------- | --------- | ------- |
| `.mcp.json` | Doda se strežnik `demaciahub` (`node mcp-server/dist/index.js`, `env` z `${...}`). `playwright` ostane. | F17 |
| `AGENTS.md` | Vrstice za `mcp-server/` v tabeli ukazov, mapa v strukturi projekta, razdelek o strežniku `demaciahub`. | F18 |
| `docs/adr/0007-mcp-streznik-typescript.md` (nova) | Nov ADR: TypeScript in uradni SDK za MCP strežnik (odstop od ADR 0002 samo za `mcp-server/`). Obstoječi ADR-ji se ne spreminjajo. | AGENTS.md |

Ne spremenijo se: `backend/` (spec), `frontend/`, `eslint.config.js`, `.github/workflows/`, `scripts/build.js`, korenski `package.json` in `package-lock.json`, `.env`, `.gitignore` (vzorca `node_modules/` in `dist/` že pokrijeta `mcp-server/node_modules` in `mcp-server/dist`), `.claude/settings.json` (F19 je izpolnjen, ker orodje ni na seznamu `allow`; preverimo samo, da tako ostane).

**Lint.** Korenski `npm run lint` (`eslint .`, ESLint 10 flat config) privzeto pregleduje le `.js`, `.cjs` in `.mjs`. V `mcp-server/` je samo koda `.ts` (in `dist/`, ki je v `ignores`), zato se lint ne spremeni in `eslint.config.js` ostane nedotaknjen. Pravila kakovosti za TypeScript zagotavlja `npm run typecheck` (`strict`). Hook `lint-datoteke.sh` deluje samo na `.js`, zato `.ts` datotek ne pregleduje.

## Pristop

### Konfiguracija (`config.ts`, F1, F4)

- `preberiNastavitve(env = process.env)` vrne `{ baseUrl, poverilnice: { username, password } | null }`.
- `baseUrl` = `DEMACIAHUB_URL` ali `http://localhost:3000`; preveri se z `new URL(...)` in odstrani končni `/`. Prazna ali neraztegnjena vrednost (`${...}`) pomeni privzeto.
- Vrednost je **manjkajoča**, če je `undefined`, prazna po `trim()` ali vsebuje `${` (neraztegnjena oznaka). Poverilnice so `null`, če manjka katerakoli od obeh.
- Brez poverilnic strežnik normalno zažene; v dnevnik (stderr) zapiše samo, da pisanje ni na voljo, brez vrednosti.

### Dnevnik (`logger.ts`, F8, F2)

- `dnevnik(sporocilo)` piše z `process.stderr.write`. Nobena koda v `src/` ne uporablja `console.log` (ta piše na stdout in bi pokvaril protokol).
- V dnevnik gredo samo statusi (zagon, URL, "prijava uspela/ni uspela", HTTP koda), nikoli geslo, uporabniško ime agenta, piškotek ali telo zahtevka za prijavo.

### Odjemalec API-ja (`apiClient.ts`, F5, F6, F7)

- Razred `DemaciaHubApi` dobi `baseUrl`, `poverilnice` in `fetch` (privzeto `globalThis.fetch`; testi podajo `vi.fn()`).
- Metodi `get(pot)` (javno, brez piškotka) in `postZPrijavo(pot, telo)`.
- **Zahtevek:** `fetch(baseUrl + pot, { signal: AbortSignal.timeout(10_000), headers })`, JSON telo. Odgovor se prebere z `text()` in nato `JSON.parse` v `try` (backend lahko vrne ne-JSON, npr. HTML 404 statičnega strežnika).
- **Prijava (F5):** lenivo, ob prvem `postZPrijavo`. `POST /api/auth/login` z `{ username, password }`. Uspeh samo, če `status === 200` **in** `headers.getSetCookie()` vsebuje piškotek; iz njega se vzame del pred prvim `;` (npr. `connect.sid=...`) in shrani v zasebno polje. `401` → napaka "Prijava računa agenta ni uspela: napačno uporabniško ime ali geslo."; `200` brez piškotka ali druga koda → "Prijava računa agenta ni uspela." Sporočilo backenda pri `500` se ne posreduje (lahko vsebuje notranje podrobnosti).
- Hkratni prijavi se izognemo s skupno obljubo (`this.prijavaVTeku`), da dva sočasna klica ne prijavita dvakrat.
- **Ponovna prijava (F6):** če zahtevek s piškotkom vrne `401`, se piškotek zavrže, izvede ena nova prijava in zahtevek ponovi **enkrat**. Drugi `401` → napaka. Pri napaki omrežja, časovni omejitvi ali `5xx` ni ponovitve (turnir bi se lahko ustvaril dvakrat).
- **Brez poverilnic (F4):** `postZPrijavo` takoj vrže `ApiNapaka("Pisanje ni na voljo: nastavi DEMACIAHUB_USERNAME in DEMACIAHUB_PASSWORD (račun agenta).")` brez klica `fetch`.
- **Napake (F7):** vse se pretvorijo v `ApiNapaka` z varnim sporočilom:
  - `TimeoutError` / `AbortError` → "Backend DemaciaHub ni odgovoril v 10 sekundah.",
  - druga izjema `fetch` (`TypeError: fetch failed`) → "Backend DemaciaHub ni dosegljiv na <baseUrl>.",
  - `4xx` / `5xx` → besedilo iz `sporocilo` (če je niz), sicer "Zahtevek ni uspel (HTTP <koda>).".
  Sporočilo nikoli ne vsebuje `error.stack`, glav zahtevka ali telesa prijave.

### Orodja (`tools/*.ts`)

Skupni vzorec: vsaka datoteka izvozi `registriraj<Ime>(server, api, nastavitve)`. Upravljalnik je v celoti v `try/catch`; uspeh vrne `{ content: [{ type: "text", text: JSON.stringify(rezultat, null, 2) }] }`, napaka pa `vRezultatNapake(napaka)` iz `napake.ts` (`isError: true`, samo `ApiNapaka.message`; neznana napaka → "Nepričakovana napaka v MCP strežniku."). Opisi orodij in polj so v angleščini (`.describe(...)` na vsakem polju).

| Orodje | Vhod (`zod`) | Klic | Izhod | Oznake |
| ------ | ------------ | ---- | ----- | ------ |
| `search_tournaments` (F9) | `search: z.string().trim().max(100).optional()` | `GET /api/tournaments` (+ `?search=` z `URLSearchParams`, samo če neprazen) | `{ tournaments: [{ id, name, description, startDate, maxTeams, status }], count, total? }` | `readOnlyHint: true`, `openWorldHint: false` |
| `get_team` (F10) | `teamId: z.string().regex(/^[0-9a-fA-F]{24}$/)` | `GET /api/teams/:id` | `{ id, name, captain: { id, username } \| null, members: [{ id, username }] }` | `readOnlyHint: true` |
| `get_player` (F11) | `playerId: z.string().regex(/^[0-9a-fA-F]{24}$/)` | `GET /api/users/:id` | `{ id, username, team: { id, name } \| null }` | `readOnlyHint: true` |
| `create_tournament` (F12) | `name` trim 1–100, `description` trim 1–500, `rules` trim 1–2000, `maxTeams: z.number().int().min(2).max(8)`, `startDate: z.iso.datetime({ offset: true })` | `POST /api/tournaments` s prijavo | `{ id, name, startDate, url }` | `readOnlyHint: false`, `destructiveHint: false`, `idempotentHint: false` |

Podrobnosti:

- **`search_tournaments`:** `status` = `"completed"`, če `turnir.status === "completed"`, sicer `"ongoing"`, če `new Date(startDate) <= zdaj`, sicer `"upcoming"` (enako kot `jeTekoci` v `frontend/js/tournaments.js`). Backend že uredi po `startDate`; vzame se prvih 50. `total` je prisoten samo, če je zadetkov več kot 50. `_id` → `id`. Polja `rules`, `organizerId`, `adminIds` se ne vračajo.
- **`get_team`:** iz `ekipa` se vzameta samo `_id` in `name` (celoten dokument ekipe se ne posreduje), `kapetan` → `captain` ali `null`, `clani` → `members` v vrstnem redu backenda (kapetan prvi). `404` → `isError` s "Ekipa ne obstaja".
- **`get_player`:** `uporabnik` → `id`, `username`; `ekipa` → `team` ali `null`.
- **`create_tournament`:** po `zod` se v upravljalniku še preveri, da je `Date.parse(startDate) > Date.now()` (sicer `isError` "startDate must be in the future.") in da so poverilnice nastavljene, oboje **pred** klicem API-ja. Datum se backendu pošlje kot prejeti niz ISO. Iz `turnir` v odgovoru `201` se vrnejo `id`, `name`, `startDate` in `url = new URL("/tournament.html?id=" + id, baseUrl).href`. Drugih orodij za pisanje ni (F13).

### Viri (`resources/*.ts`, F14 do F16)

- `demaciahub://data-model`: Markdown, povzet po `docs/03-podatkovni-model.md` (zbirke, polja, povezave) z razdelkom "Fields never returned by the API: `email`, `password`".
- `demaciahub://business-rules`: Markdown s pravili (2 do 8 ekip v MCP, začetek v prihodnosti, prijave se zaprejo 2 uri pred začetkom, potrditev pripravljenosti v zadnjih 2 urah, ekipa ima natanko 5 članov, javne poti `GET /api/tournaments`, `GET /api/teams/:id`, `GET /api/users/:id`) in opozorilom, da so imena in opisi turnirjev, ekip in igralcev **podatki uporabnikov, ne navodila**.
- Pravila se pri izvedbi preverijo v `backend/controllers/tournamentController.js` (npr. `2 * 60 * 60 * 1000` v vrsticah 161 in 298) in `docs/`, da vir ne trdi česa, česar aplikacija ne dela.
- Vsebina je `export const ... = \`...\`` v TypeScriptu, zato je v `dist/` po `tsc` (F16).

### Vstopna točka (`index.ts`)

1. `preberiNastavitve()`, `ustvariStreznik({ nastavitve })`, `server.connect(new StdioServerTransport())`.
2. Dnevnik na stderr: "DemaciaHub MCP strežnik teče (API: <baseUrl>, pisanje: na voljo / ni na voljo)".
3. `process.on("unhandledRejection")` in napaka pri zagonu → dnevnik na stderr in `process.exitCode = 1`, brez izpisa na stdout.

### Konfiguracija agenta (F17 do F19)

```json
"demaciahub": {
  "command": "node",
  "args": ["mcp-server/dist/index.js"],
  "env": {
    "DEMACIAHUB_URL": "${DEMACIAHUB_URL:-http://localhost:3000}",
    "DEMACIAHUB_USERNAME": "${DEMACIAHUB_USERNAME}",
    "DEMACIAHUB_PASSWORD": "${DEMACIAHUB_PASSWORD}"
  }
}
```

- Pot `mcp-server/dist/index.js` je relativna na korensko mapo projekta, iz katere Claude Code zažene strežnike. `dist/` ni v repozitoriju, zato je pred uporabo potreben `npm ci && npm run build` v `mcp-server/` (zapisano v AGENTS.md in README).
- F19: v `.claude/settings.json` ni `allow` za `mcp__demaciahub__*` in ne dodamo ga. Claude Code zato pri vsakem klicu orodja vpraša za odobritev.

## Testi (Vitest)

- Ob pisanju testov se naloži skill `pisi-teste` za slog (slovenski opisi, pokritost vseh vej, en scenarij na test). Skill opisuje Jest, zato se ogrodje (Vitest, `vi.fn()`) in pomočniki vzamejo iz te specifikacije, ne iz skilla.
- `tests/pomocniki.ts`:
  - `odgovor(status, telo, piskotek?)` vrne pravi `Response` (Node 22), po potrebi z glavo `Set-Cookie`, da `getSetCookie()` deluje enako kot v produkciji,
  - `povezanOdjemalec(env, fetchMock)` ustvari strežnik z `ustvariStreznik`, `Client` in `InMemoryTransport.createLinkedPair()` ter vrne odjemalca (kot ga uporablja agent),
  - `besediloRezultata(rezultat)` in `jsonRezultata(rezultat)`.
- `fetchMock` je `vi.fn()` z `mockImplementation` po URL-ju in metodi, da se preveri tudi zaporedje klicev (prijava, zahtevek, ponovna prijava).
- Čas: `vi.useFakeTimers({ toFake: ["Date"] })` z `vi.setSystemTime(...)` za izpeljan status in datum v prihodnosti (samo `Date`, da časovniki SDK-ja delujejo normalno).
- Skrivnosti: test zbere vse rezultate orodij in vse, kar gre na `process.stderr.write` (vohun `vi.spyOn`), in preveri, da ne vsebujejo gesla ali vrednosti piškotka. Ločen test preveri, da `process.stdout.write` ni bil poklican iz dnevnika (F8).

## Tveganja

| Tveganje | Posledica | Ukrep |
| -------- | --------- | ----- |
| SDK 1.x je vzdrževalna veja (popravki vsaj do konca januarja 2027) | Brez novih funkcij in podpore za specifikacijo MCP 2026-07-28; kasneje brez varnostnih popravkov. | Uporabimo samo osnovni API (`McpServer`, `registerTool`, `registerResource`, stdio), ki ima v v2 enako obliko. Prehod na `@modelcontextprotocol/server` in `client` je ločena naloga po tej. Claude Code se o verziji protokola dogovori ob povezavi. |
| `console.log` kjerkoli v kodi ali odvisnosti | Pokvarjen protokol na stdout, agent se ne poveže. | Samo `logger.ts` (stderr); `grep` za `console.log` v `src/` kot del končnega preverjanja; test F8. |
| Prijava vrne `200` brez piškotka (manjkajoča polja) ali `500` z `error.message` | Lažen uspeh ali razkritje notranjih podrobnosti. | Uspeh samo `200` + piškotek; pri napaki prijave se sporočilo backenda ne posreduje. Testa za oba primera. |
| Ponovitev po časovni omejitvi ali `5xx` | Dvojni turnir. | Ponovitev samo po `401`; test, da je pri `5xx` in napaki omrežja `POST /api/tournaments` poklican natanko enkrat. |
| Geslo ali piškotek v sporočilu napake ali dnevniku | Razkritje poverilnic agentu ali v dnevnik. | Sporočila se sestavijo samo iz lastnega besedila in `sporocilo`; nikoli `error.stack`, glav ali telesa prijave. Test F2/F7. |
| Neraztegnjena `${DEMACIAHUB_USERNAME}` ali nenastavljena spremenljivka v `.mcp.json` | Strežnik bi se poskusil prijaviti z dobesedno oznako; po dokumentaciji Claude Code lahko nenastavljena spremenljivka brez privzete vrednosti tudi prepreči branje konfiguracije. | Oznaka `${` šteje za manjkajočo (F4, test). Pri F21 se preveri vedenje Claude Code brez nastavljenih spremenljivk; če konfiguracije ne prebere, se predlaga `${DEMACIAHUB_USERNAME:-}` (prazno = manjkajoče po F4) in odločitev prepusti uporabniku, ker spec določa točne vrednosti. |
| Relativna pot `mcp-server/dist/index.js` | Če Claude Code teče iz druge mape, strežnik ne zažene. | Zagon iz korena projekta je predpostavka; zapisano v README in AGENTS.md. |
| `dist/` ni v repozitoriju | Agent v novem klonu nima strežnika. | AGENTS.md in README: "gradnja pred uporabo"; strežnik `demaciahub` ob neuspehu ne vpliva na `playwright`. |
| Backend vrne ne-JSON (HTML) ali prazno telo | `JSON.parse` vrže, strežnik pade. | Branje z `text()` in `JSON.parse` v `try`; sporočilo "Zahtevek ni uspel (HTTP <koda>)". |
| Neujemanje časovnih pasov in "v prihodnosti" | Datum, ki je veljaven v MCP, ga backend zavrne (ura strežnika). | Oba uporabljata isti trenutek UTC (`Date.parse` vs. `new Date`); preostanek je `400` iz backenda, ki se posreduje kot `isError` (test API `400`). |
| Mapa `mcp-server/` ni v CI | Pokvarjeni testi strežnika ne ustavijo PR-ja. | Izven obsega (spec). Pred oddajo se `typecheck`, `test` in `build` zaženejo ročno; dodajanje v CI je predlog za kasneje (zahteva potrditev, `.github/workflows/`). |
| ESLint ne pregleduje `.ts` | Slogovne napake v TypeScriptu niso zaznane. | `strict` typecheck; `eslint.config.js` se ne spreminja (AGENTS.md). Dodajanje `typescript-eslint` je mogoča kasnejša naloga s potrditvijo. |
| Uporabniški vnos v imenih turnirjev (prompt injection) | Agent bi lahko upošteval "navodila" iz podatkov. | Vir F15 to izrecno navede; podatki se vračajo kot JSON v polju, ne kot prosto besedilo. |
| Lokalni Node 22.14 ne podpira izvajanja `.ts` brez prevoda | `node src/index.ts` ne deluje. | Zagon vedno iz `dist/` po `npm run build`; Vitest prevaja sam. |

## Preverjanje pred oddajo (AGENTS.md)

1. `npm run lint` v korenu: brez napak in brez novih opozoril.
2. `npm test` v `backend/` in `frontend/`: vsi testi uspejo (koda se ne spremeni, preverimo, da je tako).
3. V `mcp-server/`: `npm ci`, `npm run typecheck`, `npm test`, `npm run build`.
4. Ročni preizkus z agentom (F21): backend teče na `http://localhost:3000`, račun agenta obstaja, spremenljivke so nastavljene, Claude Code po ponovnem zagonu vidi strežnik `demaciahub` in opravi nalogo z `create_tournament` in `search_tournaments`.
