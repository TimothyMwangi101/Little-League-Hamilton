import { sql } from "drizzle-orm";
import { integer, text, sqliteTable, sqliteView, } from "drizzle-orm/sqlite-core";
import { type Sport, type InvitePolicy } from "../../../../llh_shared/types.ts"

export const TeamsTable = sqliteTable("teams", {
  id: integer().primaryKey({ autoIncrement: true }),
  name: text().notNull().unique(),
  invitePolicy: text().$type<InvitePolicy>().notNull(),
  sport: text().$type<Sport>().notNull(),
  createdAt: text().default(sql`(CURRENT_DATE)`).notNull(),
});

export const TeamRecordsView = sqliteView('team_records', {
  teamId: integer().notNull(),
  wins: integer().notNull(),
  losses: integer().notNull(),
  draws: integer().notNull(),
}).as(sql`
  SELECT
    t.id AS teamId,
    COALESCE(SUM(r.outcome = 'Win'), 0) AS wins,
    COALESCE(SUM(r.outcome = 'Loss'), 0) AS losses,
    COALESCE(SUM(r.outcome = 'Draw'), 0) AS draws
  FROM teams t
  LEFT JOIN match_team_results r ON r.teamId = t.id
  GROUP BY t.id;`
);