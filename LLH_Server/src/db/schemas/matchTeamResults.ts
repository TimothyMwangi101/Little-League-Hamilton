import { sql } from "drizzle-orm";
import { integer, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";
import { type MatchOutcome } from "../../../../LLH_Shared/types.ts";
import { MatchesTable } from "./matches.ts";
import { TeamsTable } from "./teams.ts";
import { UsersTable } from "./users.ts";

export const MatchTeamResultsTable = sqliteTable("match_team_results", {
  matchId: integer().notNull()
    .references(() => MatchesTable.id, { onDelete: "cascade" }),
  teamId: integer().notNull()
    .references(() => TeamsTable.id, { onDelete: "cascade" }),
  outcome: text().$type<MatchOutcome>().notNull(),
  mvpUserId: integer()
    .references(() => UsersTable.id, { onDelete: "set null" }),
  submittedBy: integer().notNull()
    .references(() => UsersTable.id, { onDelete: "cascade" }),
  submittedAt: text().default(sql`(CURRENT_TIMESTAMP)`).notNull(),
}, (table) => [
  unique("match_team_results_match_team_unique")
    .on(table.matchId, table.teamId),
]);
