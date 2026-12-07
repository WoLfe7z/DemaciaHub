// Vir demaciahub://data-model (F14). Vsebina je povzeta po docs/03-podatkovni-model.md in modelih v
// backend/models/. Je TypeScript niz, zato je po gradnji v dist/ in se ne bere iz docs/ (F16).
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

export const URI_DATA_MODEL = "demaciahub://data-model";

export const DATA_MODEL = `# DemaciaHub data model

DemaciaHub stores its data in MongoDB (accessed through Mongoose). There are six collections.
All references between collections are MongoDB \`ObjectId\` values (24-character hexadecimal strings).
The MCP tools return \`id\` instead of \`_id\`.

## User

Registered user (player, team captain, tournament organizer or admin).

| Field | Type | Notes |
| ----- | ---- | ----- |
| \`_id\` | ObjectId | primary key |
| \`username\` | string | unique, 3 to 30 characters |
| \`email\` | string | unique, returned only by \`GET /api/auth/me\` to the logged-in user; never by public endpoints or this MCP server |
| \`password\` | string | **never returned by the API** |
| \`teamId\` | ObjectId → Team, or null | a user belongs to at most one team |

## Team

| Field | Type | Notes |
| ----- | ---- | ----- |
| \`_id\` | ObjectId | primary key |
| \`name\` | string | team name |
| \`captainId\` | ObjectId → User | the team captain |

Team members are the users whose \`teamId\` points to the team.

## TeamInvite

Invitation of a user into a team.

| Field | Type | Notes |
| ----- | ---- | ----- |
| \`_id\` | ObjectId | primary key |
| \`teamId\` | ObjectId → Team | inviting team |
| \`userId\` | ObjectId → User | invited user |
| \`status\` | string | \`pending\`, \`accepted\` or \`rejected\` |

## Tournament

| Field | Type | Notes |
| ----- | ---- | ----- |
| \`_id\` | ObjectId | primary key |
| \`name\` | string | tournament name |
| \`description\` | string | tournament description |
| \`rules\` | string | tournament rules |
| \`organizerId\` | ObjectId → User | the user who created the tournament |
| \`adminIds\` | ObjectId[] → User | admins (the organizer is added automatically) |
| \`maxTeams\` | integer | maximum number of registered teams |
| \`startDate\` | date | start of the tournament |
| \`status\` | string | \`upcoming\` by default, \`completed\` after the final match |

## Registration

Registration of a team for a tournament (unique per tournament and team).

| Field | Type | Notes |
| ----- | ---- | ----- |
| \`_id\` | ObjectId | primary key |
| \`tournamentId\` | ObjectId → Tournament | |
| \`teamId\` | ObjectId → Team | |
| \`status\` | string | \`pending\` after registration, \`confirmed\` after lock-in |
| \`registeredAt\` | date | time of registration |
| \`confirmedAt\` | date or null | time of lock-in confirmation |

## Match

One match of the single-elimination bracket.

| Field | Type | Notes |
| ----- | ---- | ----- |
| \`_id\` | ObjectId | primary key |
| \`tournamentId\` | ObjectId → Tournament | |
| \`team1Id\`, \`team2Id\` | ObjectId → Team, or null | null while the slot is empty |
| \`round\` | integer | round number (1 = first round) |
| \`matchNumber\` | integer | match number within the round |
| \`winnerId\` | ObjectId → Team, or null | set when the result is entered or for a first-round bye |
| \`status\` | string | \`pending\` or \`completed\` |
| \`nextMatchId\` | ObjectId → Match, or null | match the winner advances to (null for the final) |
| \`nextMatchSlot\` | 1, 2 or null | slot (\`team1Id\` or \`team2Id\`) in the next match |

## Relationships

- User 0..1 → Team (\`User.teamId\`); Team 1 → User captain (\`Team.captainId\`).
- User and Team are linked by TeamInvite records.
- User 1 → many Tournament as organizer (\`organizerId\`); many-to-many as admin (\`adminIds\`).
- Tournament 1 → many Registration ← many 1 Team.
- Tournament 1 → many Match; Match → next Match (\`nextMatchId\`, \`nextMatchSlot\`) so winners advance automatically.

## Fields not returned

\`password\` is never returned by the API. \`email\` is returned only by \`GET /api/auth/me\` to the
logged-in user. Neither field is returned by the public endpoints or by this MCP server.
`;

export function registrirajDataModel(server: McpServer): void {
    server.registerResource(
        "data-model",
        URI_DATA_MODEL,
        {
            title: "DemaciaHub data model",
            description:
                "Collections of the DemaciaHub application (User, Team, TeamInvite, Tournament, Registration, "
                + "Match), their fields and relationships.",
            mimeType: "text/markdown",
        },
        async (uri) => ({
            contents: [{ uri: uri.href, mimeType: "text/markdown", text: DATA_MODEL }],
        }),
    );
}
