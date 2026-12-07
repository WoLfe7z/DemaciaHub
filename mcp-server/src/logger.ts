// Dnevnik strežnika (F8, F2). Piše samo na stderr, ker je stdout rezerviran za protokol MCP.
// V dnevnik ne zapisuj gesla, uporabniškega imena agenta, piškotka ali telesa prijave.

export function dnevnik(sporocilo: string): void {
    process.stderr.write(`[demaciahub-mcp] ${sporocilo}\n`);
}
