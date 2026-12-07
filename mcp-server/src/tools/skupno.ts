// Skupni pomočniki za orodja: uspešen rezultat in varno branje odgovorov backenda.
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { ApiNapaka } from "../napake.js";

export const SPOROCILO_NEVELJAVEN_ODGOVOR = "Backend DemaciaHub je vrnil odgovor v nepričakovani obliki.";

// Regex za MongoDB ObjectId (24 šestnajstiških znakov), enak za vse ID-je v vhodih orodij.
export const VZOREC_OBJECT_ID = /^[0-9a-fA-F]{24}$/;

export type Objekt = Record<string, unknown>;

export function jeObjekt(vrednost: unknown): vrednost is Objekt {
    return typeof vrednost === "object" && vrednost !== null && !Array.isArray(vrednost);
}

// Vrne objekt ali vrže ApiNapaka, če backend vrne kaj drugega.
export function zahtevajObjekt(vrednost: unknown): Objekt {
    if (!jeObjekt(vrednost)) {
        throw new ApiNapaka(SPOROCILO_NEVELJAVEN_ODGOVOR);
    }
    return vrednost;
}

export function besediloPolja(objekt: Objekt, polje: string): string {
    const vrednost = objekt[polje];
    return vrednost === undefined || vrednost === null ? "" : String(vrednost);
}

// Prevede { _id, username } iz backenda v { id, username } ali null.
export function osebaIz(vrednost: unknown): { id: string; username: string } | null {
    if (!jeObjekt(vrednost)) {
        return null;
    }
    return { id: besediloPolja(vrednost, "_id"), username: besediloPolja(vrednost, "username") };
}

// Prevede { _id, name } iz backenda v { id, name } ali null (brez ostalih polj dokumenta).
export function ekipaIz(vrednost: unknown): { id: string; name: string } | null {
    if (!jeObjekt(vrednost)) {
        return null;
    }
    return { id: besediloPolja(vrednost, "_id"), name: besediloPolja(vrednost, "name") };
}

export function uspesenRezultat(rezultat: unknown): CallToolResult {
    return { content: [{ type: "text", text: JSON.stringify(rezultat, null, 2) }] };
}
