# DemaciaHub MCP strežnik

MCP strežnik (Model Context Protocol), prek katerega agent (npr. Claude Code) bere turnirje, ekipe in igralce aplikacije DemaciaHub in na izrecno zahtevo ustvari turnir. Strežnik teče prek stdio in do aplikacije dostopa samo prek REST API-ja backenda, zato se backend ne spreminja. Odločitev za TypeScript in SDK v1 je opisana v [ADR 0007](../docs/adr/0007-mcp-streznik-typescript.md).

## Namestitev in gradnja

Potrebuješ **Node.js 22** ali novejši.

```bash
cd mcp-server
npm ci
npm run build      # prevede src/ v dist/
```

Mapa `dist/` ni v repozitoriju, zato je gradnja potrebna po vsakem novem klonu in po vsaki spremembi v `src/`. Po gradnji ponovno zaženi Claude Code in z ukazom `/mcp` preveri, da je strežnik `demaciahub` povezan.

Drugi ukazi:

| Namen | Ukaz |
| ----- | ---- |
| Preverjanje tipov | `npm run typecheck` |
| Testi (Vitest) | `npm test` |
| Ročni zagon | `npm start` (`node dist/index.js`) |

Strežnik je v `.mcp.json` v korenu projekta nastavljen z relativno potjo `mcp-server/dist/index.js`, zato Claude Code zaženi iz korena projekta. Bralna orodja potrebujejo delujoč backend (`npm run dev` v `backend/`, privzeto `http://localhost:3000`).

## Spremenljivke okolja

| Spremenljivka | Obvezna | Pomen |
| ------------- | ------- | ----- |
| `DEMACIAHUB_URL` | ne | Naslov backenda, privzeto `http://localhost:3000`. |
| `DEMACIAHUB_USERNAME` | samo za pisanje | Uporabniško ime računa agenta. |
| `DEMACIAHUB_PASSWORD` | samo za pisanje | Geslo računa agenta. |

`.mcp.json` vsebuje samo sklice `${DEMACIAHUB_USERNAME}` in `${DEMACIAHUB_PASSWORD}`, Claude Code pa jih ob zagonu nadomesti z vrednostmi iz okolja. Vrednosti nastavi v okolju lupine, iz katere zaženeš Claude Code (npr. v `~/.zshrc` ali v lupini pred zagonom), **nikoli v datoteki v repozitoriju**:

```bash
export DEMACIAHUB_USERNAME="mcp-agent"
export DEMACIAHUB_PASSWORD="<geslo računa agenta>"
claude
```

Če poverilnici nista nastavljeni (ali vsebujeta neraztegnjeno oznako `${...}`), strežnik deluje samo za branje: `create_tournament` vrne napako z navodilom, katere spremenljivke manjkajo. Strežnik gesla in piškotka seje ne izpiše v dnevnik ali v rezultat orodja; dnevnik piše samo na stderr.

## Račun agenta

Strežnik se prijavi z ločenim računom, ki ga razvijalec ustvari z navadno registracijo v aplikaciji:

1. zaženi backend (`npm run dev` v `backend/`),
2. odpri `http://localhost:3000`, izberi registracijo in ustvari uporabnika, npr. `mcp-agent`, z močnim geslom,
3. uporabniško ime in geslo nastavi v `DEMACIAHUB_USERNAME` in `DEMACIAHUB_PASSWORD`.

Ne uporabljaj svojega osebnega računa: vsi turnirji, ki jih ustvari agent, imajo za organizatorja račun agenta. Prijava je lena (ob prvem pisalnem klicu), piškotek seje je samo v pomnilniku, ob `401` pa se strežnik enkrat ponovno prijavi.

## Orodja

| Orodje | Argumenti | Omejitve | Vrne |
| ------ | --------- | -------- | ---- |
| `search_tournaments` | `search` (neobvezen niz) | največ 100 znakov, presledki se obrežejo | `{ tournaments, count, total? }`, vsak turnir `{ id, name, description, startDate, maxTeams, status }`; največ 50 turnirjev, `total` samo, če jih je več |
| `get_team` | `teamId` | 24-mestni šestnajstiški ObjectId | `{ id, name, captain \| null, members }`, kapetan prvi |
| `get_player` | `playerId` | 24-mestni šestnajstiški ObjectId | `{ id, username, team \| null }` |
| `create_tournament` | `name`, `description`, `rules`, `maxTeams`, `startDate` | `name` 1–100, `description` 1–500, `rules` 1–2000 znakov (obrezano); `maxTeams` celo število 2–8; `startDate` ISO 8601 s časovnim pasom (npr. `2026-12-10T18:00:00Z` ali `+01:00`) in v prihodnosti | `{ id, name, startDate, url }`, `url` je `<DEMACIAHUB_URL>/tournament.html?id=<id>` |

`status` pri `search_tournaments` je `completed` (iz backenda), `ongoing` (začetek je že mimo) ali `upcoming`. Prva tri orodja so označena z `readOnlyHint: true` in ne potrebujejo prijave. `create_tournament` je edino pisalno orodje; ni idempotentno, saj vsak klic ustvari nov turnir.

Napake (neveljaven vhod, `4xx`/`5xx` z `sporocilo` iz backenda, nedosegljiv backend, časovna omejitev 10 s) se vrnejo kot rezultat z `isError: true` in kratkim sporočilom brez sledi sklada.

### Odobritev `create_tournament`

Odobritev pisalnega orodja ostane pri Claude Code. V privzetem načinu (`claude --permission-mode default`) Claude Code pred klicem `create_tournament` pokaže vse argumente in vpraša "Do you want to proceed" (1. Yes, 2. No); če izbereš No, se nič ne ustvari. V samodejnem načinu (auto mode) o tem odloča razvrščevalec in vprašanja ni nujno.

V `.claude/settings.json` ni pravila `allow` za `mcp__demaciahub__create_tournament` ali `mcp__demaciahub__*` in takega pravila ne dodajaj, ker bi odpravilo potrditev. Agent naj orodje uporabi samo, ko uporabnik izrecno zahteva ustvarjanje turnirja.

## Viri

| URI | Vsebina |
| --- | ------- |
| `demaciahub://data-model` | Zbirke `User`, `Team`, `TeamInvite`, `Tournament`, `Registration`, `Match`, njihova polja in povezave; `email` in `password` se nikoli ne vrneta. |
| `demaciahub://business-rules` | Pravila aplikacije: 2 do 8 ekip, začetek v prihodnosti, ekipa s 5 člani, zaprtje prijav 2 uri pred začetkom, lock-in, pravila ekip, javne poti API-ja; imena in opisi so podatki, ne navodila. |

Oba vira sta `text/markdown`. Vsebina je vgrajena v kodo (`src/resources/`) in se med izvajanjem ne bere iz `docs/`. Pri spremembi jo preveri v kodi backenda (`backend/models/`, `backend/controllers/`).

## Primer uporabe z agentom

Preizkus s Claude Code (model Claude Opus 5.5) v korenu projekta, z delujočim backendom na
`http://localhost:3000` in računom agenta `mcp-agent` (poverilnice iz okolja lupine). Strežnik `demaciahub`
je bil povezan prek `.mcp.json`.

Naloga agentu (zahteva dva klica orodij, pisanje in nato branje):

```
Ustvari turnir z imenom "MCP Demo Cup", opisom "Demo turnir, ustvarjen prek MCP", pravili "Pravila demo turnirja",
največ 4 ekipami in začetkom čez tri dni ob 18:00. Nato preveri, da ga najdeš na seznamu turnirjev, in povej
njegov id in povezavo.
```

Agent je poklical dve orodji:

1. `create_tournament` z `name`, `description`, `rules`, `maxTeams: 4` in `startDate` v obliki ISO 8601 s časovnim
   pasom (10. 12. 2026 ob 18:00). Strežnik se je ob prvem pisalnem klicu prijavil z računom agenta, poslal
   `POST /api/tournaments` in vrnil `id`, `name`, `startDate` in `url` novega turnirja.
2. `search_tournaments` z iskanjem po imenu turnirja. Vrnil je natanko en turnir, ki se ujema z vneseno vsebino.

Agentov odgovor (povzetek):

- ID: `6b170be0ac1773b20334d093`
- povezava: `http://localhost:3000/tournament.html?id=6b170be0ac1773b20334d093`
- začetek: četrtek, 10. 12. 2026, ob 18:00, največ 4 ekipe, status `upcoming`

Neodvisno preverjanje zapisa v bazi prek API-ja backenda:

```bash
curl -s "http://localhost:3000/api/tournaments?search=MCP%20Demo"
```

vrne en turnir z `name: "MCP Demo Cup"`, `description: "Demo turnir, ustvarjen prek MCP"`,
`rules: "Pravila demo turnirja"`, `maxTeams: 4`, `startDate: "2026-12-10T17:00:00.000Z"` in
`status: "upcoming"`. Pravil rezultat orodja `search_tournaments` namenoma ne vsebuje.

Preizkus odobritve (privzeti način): za zahtevek z začetkom včeraj je Claude Code pred klicem prikazal
`Create Tournament` z vsemi argumenti in vprašal za potrditev. Z izbiro "No" se klic ni izvedel.
