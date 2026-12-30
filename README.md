# DemaciaHub

[![CI/CD](https://github.com/WoLfe7z/DemaciaHub/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/WoLfe7z/DemaciaHub/actions/workflows/ci-cd.yml)

**Nameščena aplikacija:** https://demaciahub-b3drfvggdydhbxhe.italynorth-01.azurewebsites.net

DemaciaHub je spletna aplikacija za organizacijo in upravljanje turnirjev v igri League of Legends. Namenjena je igralcem, ekipam in organizatorjem turnirjev.

Aplikacija omogoča registracijo uporabnikov, ustvarjanje ekip, povabila soigralcem, prijavljanje na turnirje, potrjevanje pripravljenosti ekip (lock-in), samodejno generiranje turnirskega drevesa (bracketa) ter beleženje rezultatov tekem.

Cilj projekta je poenostaviti organizacijo turnirjev in omogočiti upravljanje ekip, tekem in rezultatov.

## Uporabljene tehnologije

- **Frontend:** HTML, CSS, JavaScript
- **Backend:** Node.js, Express.js, Socket.io, Mongoose
- **Podatkovna baza:** MongoDB
- **Upravljanje uporabniških sej:** express-session
- **Razvojno orodje:** Nodemon

## Dokumentacija

Projektna dokumentacija je dostopna v mapi [docs](./docs/).

Vključuje zasnovo rešitve, opis funkcionalnosti, podatkovni model, uporabniške zgodbe in wireframe zaslone..

## CI/CD (GitHub Actions)

Cevovod je definiran v [`.github/workflows/ci-cd.yml`](./.github/workflows/ci-cd.yml) in se sproži ob vsakem pull requestu v `main` ter ob vsakem pushu na `main`.

| Faza | Kaj naredi |
| ---- | ---------- |
| **lint** | ESLint preveri slog in kakovost kode frontenda in backenda (`eslint.config.js`). Ob napaki job pade. |
| **build** | `npm run build` zgradi paket aplikacije (backend s produkcijskimi odvisnostmi + frontend), preveri, da se odvisnosti naložijo, in shrani `app.zip` kot artefakt `app-package`. Odvisnosti se predpomnijo (`actions/setup-node` z `cache: npm`). |
| **test** | Jest zažene teste backenda (`backend/tests`, Supertest z mockanimi modeli) in frontenda (`frontend/tests`, jsdom). Poročilo o pokritosti se shrani kot artefakt `coverage-report`. Če test pade, pade cevovod. |
| **e2e** | Playwright zažene 5 E2E testov v Chromiumu proti pravi aplikaciji in MongoDB (servisni kontejner `mongo:7`): prijava, ustvarjanje ekipe, povabilo soigralca, turnir z iskanjem in prijava ekipe na turnir. Ob pull requestu job objavi komentar z rezultatom. Če test pade, pade job, videoposnetki, sledi in HTML poročilo pa se shranijo kot artefakt `e2e-porocilo`, komentar na PR pa vsebuje neuspele teste in povezavo do artefakta. |
| **megalinter** | Samo ob pull requestu. [MegaLinter](https://megalinter.io) (`.mega-linter.yml`) preveri spremenjene datoteke: ESLint (JS), HTMLHint, Stylelint, podvajanje kode (jscpd, prag 3 %), Semgrep (varnostna pravila za Node.js/Express in OWASP Top 10, samo nove najdbe glede na `main`) in Trivy (ranljivosti odvisnosti, HIGH/CRITICAL). Rezultat se objavi kot komentar na PR, poročila so v artefaktu `megalinter-porocila`. Najdba pomeni, da job pade. |
| **deploy** | Samo ob pushu na `main` in samo če so `lint`, `build`, `test` in `e2e` uspešni. Prenese artefakt iz joba `build` (brez ponovne gradnje) in ga namesti na Azure App Service v okolju `production`. |

Pravilo za zaščito veje `main` zahteva uspešne preveritve `lint`, `build`, `test`, `e2e` in `megalinter`, zato pull requesta s padajočim cevovodom ni mogoče združiti.

### Nastavitev namestitve

- **GitHub → Settings → Environments → `production`:**
  - secret `AZURE_WEBAPP_PUBLISH_PROFILE` (vsebina Publish profile iz Azure portala),
  - variable `AZURE_WEBAPP_NAME` (ime App Service aplikacije).
- **Azure App Service (Application settings):** `MONGODB_URI` (MongoDB Atlas), `SESSION_SECRET`, `SCM_DO_BUILD_DURING_DEPLOYMENT=false`. Startup command: `npm start`.

### Lokalno zaganjanje preveritev

```bash
npm ci && npm run lint                       # lint (v korenu)
cd backend && npm ci && npm test             # testi backenda
cd ../frontend && npm ci && npm test        # testi frontenda
cd .. && npm run build                       # gradnja v mapo dist/
```

E2E testi (potrebujejo MongoDB na `127.0.0.1:27017`):

```bash
cd e2e && npm ci && npx playwright install chromium
npm test                                     # zažene strežnik na vratih 3100 in 5 testov
npm run test:report                          # odpre HTML poročilo (videoposnetki padlih testov)
```

### Pravila kakovosti in varnosti (MegaLinter)

| Kaj preverja | Kje je nastavljeno |
| ------------ | ------------------ |
| Prazen `catch`, nedosegljiva koda, neuporabljene spremenljivke, kompleksnost funkcij (meja 25) | `eslint.config.js` |
| Bližnjice agentov: `throw new Error("Not implemented")`, `test.skip`, `test.only`, `describe.only`, `xit`, `fit` | `eslint.config.js` (`no-restricted-syntax`) |
| Podvajanje kode nad 3 % (brez odvisnosti, `dist`, poročil in HTML) | `.jscpd.json` |
| Napake v HTML in CSS | `.htmlhintrc`, `.stylelintrc.json` |
| Varnost kode (Semgrep: `p/javascript`, `p/nodejs`, `p/expressjs`, `p/owasp-top-ten`), izjeme | `.mega-linter.yml`, `.semgrepignore` |
| Ranljivosti v produkcijskih odvisnostih (Trivy, HIGH in CRITICAL; razvojne odvisnosti se ne preverjajo, ker niso v paketu) | `.mega-linter.yml` |

Akcije v jobu `megalinter` so pripete na SHA commita (priporočilo Semgrepa proti napadom na dobavno verigo). ESLint pravila veljajo tudi za lokalni `npm run lint`.

## Zagon aplikacije

### 1. Predpogoji
- Node.js in npm
- MongoDB Community Server
- MongoDB Compass (za pregledovanje podatkov)

### 2. Kloniranje repozitorija
```bash
git clone https://github.com/klemenpuhek/DemaciaHub.git
cd DemaciaHub/backend
```

### 3. Namestitev odvisnosti
```bash
npm install
```

### 4. Konfiguracija okolja

Zaženite lokalni MongoDB strežnik in v mapi `backend` ustvarite datoteko `.env`:

```env
PORT=3000
MONGODB_URI=mongodb://127.0.0.1:27017/demaciahub
SESSION_SECRET=poljuben-dolg-nakljucen-niz-znakov
```

MongoDB bo podatkovno bazo `demaciahub` ustvaril ob prvem zapisovanju podatkov.

### 5. Zagon aplikacije
```bash
npm run dev
```

Aplikacijo odprite na naslovu:

**http://localhost:3000**

Frontend in backend se izvajata na istem strežniku.

## Agentno programiranje

Projekt je pripravljen za delo z agentom [Claude Code](https://claude.com/claude-code). Agent bere navodila iz repozitorija, uporablja skille in orodja ter spoštuje varnostne omejitve.

### Zagon

```bash
cd DemaciaHub
claude
```

Ob prvem zagonu Claude Code vpraša za zaupanje mapi in za odobritev projektnega strežnika MCP (izberite "Use this MCP server"). Stanje strežnika preverite z `/mcp`. Za strežnik Playwright je enkrat potrebna namestitev brskalnika:

```bash
npx playwright install chromium
```

Za preverjanje v brskalniku mora teči MongoDB in aplikacija (`npm run dev` v `backend/`).

### Pregled agentnih datotek

| Datoteka | Namen |
| -------- | ----- |
| [`AGENTS.md`](./AGENTS.md) | Navodila za agente: ukazi, struktura, konvencije, preverjanje pred oddajo, zaščitene datoteke. |
| [`CLAUDE.md`](./CLAUDE.md) | Samo `@AGENTS.md`, da Claude Code prebere ista navodila. |
| [`.claude/skills/`](./.claude/skills/) | Skilli `dodaj-api-koncno-tocko` (nova ali spremenjena API pot) in `pisi-teste` (Jest testi). |
| [`.claude/settings.json`](./.claude/settings.json) | Prepovedano branje in urejanje `.env`, `rm -rf` in `git push --force`; urejanje `.github/workflows/` zahteva potrditev; hook po urejanju požene ESLint. |
| [`.claude/hooks/lint-datoteke.sh`](./.claude/hooks/lint-datoteke.sh) | Skripta hooka: ESLint na spremenjeni `.js` datoteki, napake gredo nazaj agentu. |
| [`.mcp.json`](./.mcp.json) | Strežnika MCP `playwright` (preverjanje strani v brskalniku) in `demaciahub` (lasten strežnik, poverilnice iz okoljskih spremenljivk). Brez skrivnosti. |
| [`mcp-server/`](./mcp-server/) | Lasten MCP strežnik (TypeScript): orodja za branje turnirjev, ekip in igralcev ter ustvarjanje turnirja. Zagon, orodja, viri in primer: [`mcp-server/README.md`](./mcp-server/README.md). |
| [`docs/specs/`](./docs/specs/) | Specifikacije (`spec.md`, `plan.md`, `tasks.md`) za funkcionalnosti, razvite z agentom. |

### Potek razvoja funkcionalnosti

Nova funkcionalnost se razvija po korakih, vsak korak je ločen commit:

1. `spec.md`: zahteve, odločitve in izven obsega, izhajajo iz uporabniške zgodbe v `docs/05-uporabniske-zgodbe.md`.
2. `plan.md` in `tasks.md`: agent pripravi načrt in oštevilčene naloge, razvijalec ju pregleda.
3. Implementacija in testi po nalogah, backend in frontend posebej.
4. Preverjanje: lint, testi in ročno preverjanje v brskalniku.

Prva funkcionalnost, razvita na ta način, je iskanje turnirjev po imenu (US-13): [`docs/specs/001-iskanje-turnirjev/`](./docs/specs/001-iskanje-turnirjev/).
