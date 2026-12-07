# 0007 – MCP strežnik v TypeScriptu s SDK v1

## Kontekst in problem
Agent (Claude Code) naj bere turnirje, ekipe in igralce ter na izrecno zahtevo ustvari turnir prek MCP strežnika (Model Context Protocol). Strežnik je ločen paket v `mcp-server/`, ki do aplikacije dostopa samo prek REST API-ja backenda, zato backend in frontend ostaneta nespremenjena. Odločiti se moramo za jezik in verzijo SDK-ja. ADR 0002 določa JavaScript za frontend in backend, ne pa za ločena orodja. `@modelcontextprotocol/sdk` 1.x je od izida v2 (julij 2026) vzdrževalna veja s popravki najmanj do konca januarja 2027.

## Obravnavane alternative
- JavaScript (CommonJS ali ESM) po ADR 0002 z `@modelcontextprotocol/sdk` 1.x
- TypeScript z `@modelcontextprotocol/sdk` 1.32.x (v1)
- TypeScript s SDK v2 (`@modelcontextprotocol/server` in `@modelcontextprotocol/client`)

## Sprejeta odločitev
Izbrali smo **TypeScript (`~6.0.3`, ESM, `strict`) z `@modelcontextprotocol/sdk` 1.32.x, `zod` za sheme vhodov orodij in prenosom stdio**, ker SDK in `zod` izpeljeta tipe argumentov iz shem orodij, prevajalnik pa ujame napake v obliki odgovorov backenda in rezultatov orodij, preden jih vidi agent. V1 smo izbrali po odločitvi uporabnika v specifikaciji (`docs/specs/003-mcp-streznik/`); uporabljamo samo osnovni API (`McpServer`, `registerTool`, `registerResource`, `StdioServerTransport`), ki ima v v2 enako obliko.

## Posledice
- **Pozitivno:** Tipi in sheme orodij so na enem mestu (`zod`), vhod se preveri pred klicem API-ja, opisi argumentov pa gredo agentu v `inputSchema`.
- **Pozitivno:** Strežnik je ločen paket z lastnimi odvisnostmi in testi (Vitest), zato ne vpliva na backend, frontend, ESLint konfiguracijo ali CI.
- **Negativno:** Ločen gradbeni korak: `dist/` ni v repozitoriju, zato je treba pred uporabo zagnati `npm ci` in `npm run build` v `mcp-server/`.
- **Negativno:** Projekt ima zdaj dva jezika (JavaScript in TypeScript) in dve testni ogrodji (Jest in Vitest).
- **Negativno:** SDK v1 je vzdrževalna veja brez novih funkcij in podpore za novejše verzije specifikacije MCP; prehod na v2 je ločena naloga, preden se podpora v1 izteče.
