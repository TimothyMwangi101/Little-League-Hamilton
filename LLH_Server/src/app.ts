import userRoutes from "./routes/users.ts";
import authRoutes from "./routes/auth.ts";
import accountRoutes from "./routes/accounts.ts";
import teamRoutes from "./routes/teams.ts";
import { StatusCodes } from "http-status-codes";
import { Hono } from "hono";
import { and, count, eq, inArray, like, or, sql } from "drizzle-orm";
import { sValidator } from "@hono/standard-validator";
import type { ApplyGlobalResponse } from "hono/client";
import { HTTPException } from "hono/http-exception";
import db from "./db/db.ts";
import {
  AccountsTable,
  MatchesTable,
  TeamMembersTable,
  TeamRecordsView,
  TeamsTable,
} from "./db/schemas.ts";
import {
  dashboardQueryValidator,
  directionsRequestValidator,
  leaderboardQueryValidator,
  teamSearchValidator,
} from "../../LLH_Shared/validators.ts";
import type { z } from "zod";
import type {
  DashboardMatch,
  DashboardResponse,
  DirectionsResponse,
  LeaderboardQuery,
  LeaderboardResponse,
  LeaderboardTeam,
} from "../../LLH_Shared/types.ts";

const teamsPageSize = 6;
const dashboardPageSize = 10;
type TeamSearchParams = z.infer<typeof teamSearchValidator>;

async function searchTeams({
  page,
  search,
  sports,
  invitePolicies,
}: TeamSearchParams) {
  const conditions = [];
  if (search) {
    const searchPattern = `%${search}%`;
    conditions.push(
      or(
        like(TeamsTable.name, searchPattern),
        like(TeamsTable.sport, searchPattern),
        sql`${TeamsTable.id} LIKE ${searchPattern}`,
      ),
    );
  }
  if (invitePolicies.length > 0)
    conditions.push(inArray(TeamsTable.invitePolicy, invitePolicies));
  if (sports.length > 0) conditions.push(inArray(TeamsTable.sport, sports));
  const where = and(...conditions);
  const offset = (page - 1) * teamsPageSize;
  const pageOfTeamIds = db
    .select({ id: TeamsTable.id })
    .from(TeamsTable)
    .where(where)
    .orderBy(TeamsTable.id)
    .limit(teamsPageSize)
    .offset(offset)
    .as("team_page");

  const data = await db
    .select({
      team: {
        id: TeamsTable.id,
        name: TeamsTable.name,
        sport: TeamsTable.sport,
        invitePolicy: TeamsTable.invitePolicy,
      },
      wins: TeamRecordsView.wins,
      losses: TeamRecordsView.losses,
      draws: TeamRecordsView.draws,
      captain: {
        firstName: AccountsTable.firstName,
        lastName: AccountsTable.lastName,
      },
    })
    .from(TeamsTable)
    .innerJoin(pageOfTeamIds, eq(TeamsTable.id, pageOfTeamIds.id))
    .innerJoin(TeamRecordsView, eq(TeamRecordsView.teamId, TeamsTable.id))
    .leftJoin(
      TeamMembersTable,
      and(
        eq(TeamMembersTable.teamId, TeamsTable.id),
        eq(TeamMembersTable.role, "Captain"),
      ),
    )
    .leftJoin(AccountsTable, eq(AccountsTable.userId, TeamMembersTable.userId))
    .orderBy(TeamsTable.id);
  const [result] = await db
    .select({ total: count() })
    .from(TeamsTable)
    .where(where);

  return {
    data,
    pagination: {
      page,
      pageSize: teamsPageSize,
      total: result?.total ?? 0,
    },
  };
}

async function getLeaderboard({
  search,
  page,
  pageSize,
  sortBy,
  sortDirection,
}: LeaderboardQuery): Promise<LeaderboardResponse> {
  const teams = await db
    .select({
      teamId: TeamsTable.id,
      teamName: TeamsTable.name,
      wins: TeamRecordsView.wins,
      losses: TeamRecordsView.losses,
    })
    .from(TeamsTable)
    .innerJoin(TeamRecordsView, eq(TeamRecordsView.teamId, TeamsTable.id));

  const completedMatches = await db
    .select({
      challengerId: MatchesTable.challengerId,
      opponentId: MatchesTable.opponentId,
      challengerScore: MatchesTable.challengerScore,
      opponentScore: MatchesTable.opponentScore,
    })
    .from(MatchesTable)
    .where(eq(MatchesTable.status, "Completed"));

  const matchStats = new Map<
    number,
    { goals: number; matches: number }
  >();

  for (const match of completedMatches) {
    const challengerStats = matchStats.get(match.challengerId) ?? {
      goals: 0,
      matches: 0,
    };
    challengerStats.goals += match.challengerScore ?? 0;
    challengerStats.matches++;
    matchStats.set(match.challengerId, challengerStats);

    const opponentStats = matchStats.get(match.opponentId) ?? {
      goals: 0,
      matches: 0,
    };
    opponentStats.goals += match.opponentScore ?? 0;
    opponentStats.matches++;
    matchStats.set(match.opponentId, opponentStats);
  }

  const normalizedSearch = search?.toLowerCase();
  const filteredTeams = teams
    .filter((team) =>
      normalizedSearch
        ? team.teamName.toLowerCase().includes(normalizedSearch)
        : true
    )
    .map<LeaderboardTeam>((team) => {
      const stats = matchStats.get(team.teamId) ?? {
        goals: 0,
        matches: 0,
      };

      return {
        teamId: team.teamId,
        teamName: team.teamName,
        wins: team.wins,
        losses: team.losses,
        goals: stats.goals,
        matches: stats.matches,
      };
    });

  const direction = sortDirection === "asc" ? 1 : -1;
  filteredTeams.sort((left, right) => {
    if (sortBy === "teamName")
      return left.teamName.localeCompare(right.teamName) * direction;

    return (left[sortBy] - right[sortBy]) * direction;
  });

  const offset = (page - 1) * pageSize;

  return {
    data: filteredTeams.slice(offset, offset + pageSize),
    pagination: {
      page,
      pageSize,
      total: filteredTeams.length,
    },
  };
}

async function getDashboard(
  page: number,
): Promise<DashboardResponse> {
  const [matches, teams, leaderboard] = await Promise.all([
    db.select().from(MatchesTable),
    db.select({
      id: TeamsTable.id,
      name: TeamsTable.name,
    }).from(TeamsTable),
    getLeaderboard({
      page,
      pageSize: dashboardPageSize,
      sortBy: "goals",
      sortDirection: "desc",
    }),
  ]);

  const teamNames = new Map(teams.map((team) => [team.id, team.name]));
  const dashboardMatches = matches
    .map<DashboardMatch>((match) => ({
      id: match.id,
      challengerTeamName:
        teamNames.get(match.challengerId) ?? "Unknown team",
      opponentTeamName:
        teamNames.get(match.opponentId) ?? "Unknown team",
      matchDate: match.matchDate,
      status: match.status,
      challengerScore: match.challengerScore,
      opponentScore: match.opponentScore,
      location: match.location,
    }))
    .sort((left, right) =>
      left.matchDate.localeCompare(right.matchDate)
    );

  const now = Date.now();
  const upcomingMatches = dashboardMatches
    .filter((match) =>
      (match.status === "Accepted" || match.status === "Pending") &&
      Date.parse(match.matchDate) >= now
    )
    .slice(0, dashboardPageSize);
  const recentMatches = dashboardMatches
    .filter((match) => match.status === "Completed")
    .reverse()
    .slice(0, dashboardPageSize);

  return {
    data: {
      upcomingMatches,
      recentMatches,
      leaderboard: leaderboard.data,
    },
    pagination: leaderboard.pagination,
  };
}

function parseGoogleDuration(duration: string): number | null {
  const match = /^([0-9]+(?:\.[0-9]+)?)s$/.exec(duration);
  if (!match)
    return null;

  return Number(match[1]);
}

const app = new Hono()
  .route("/user", userRoutes)
  .route("/auth", authRoutes)
  .route("/account", accountRoutes)
  .route("/team", teamRoutes)
  .onError((error, ctx) => {
    if (error instanceof HTTPException) {
      if (error.status == 401)
        return ctx.json({ error: error.message }, error.status);
    }

    console.error(error);
    throw error;
  })
  .notFound((ctx) => {
    return ctx.json({ error: "Not found" }, StatusCodes.NOT_FOUND);
  })
  .get("/", (ctx) => {
    return ctx.json({ data: "Hello Hono!" }, StatusCodes.OK);
  })
  .query(
    "/teams",
    sValidator("json", teamSearchValidator, (result, ctx) => {
      if (!result.success) {
        console.error(result.error);
        return ctx.json(
          { error: "Invalid search parameters" },
          StatusCodes.BAD_REQUEST,
        );
      }
    }),
    async (ctx) => {
      const params = ctx.req.valid("json");
      const result = await searchTeams(params);
      return ctx.json(result, StatusCodes.OK);
    },
  )
  .query(
    "/dashboard",
    sValidator("json", dashboardQueryValidator, (result, ctx) => {
      if (!result.success) {
        return ctx.json(
          { error: "Invalid dashboard parameters" },
          StatusCodes.BAD_REQUEST,
        );
      }
    }),
    async (ctx) => {
      const { page } = ctx.req.valid("json");
      const result = await getDashboard(page);
      return ctx.json(result, StatusCodes.OK);
    },
  )
  .query(
    "/leaderboard",
    sValidator("json", leaderboardQueryValidator, (result, ctx) => {
      if (!result.success) {
        return ctx.json(
          { error: "Invalid leaderboard parameters" },
          StatusCodes.BAD_REQUEST,
        );
      }
    }),
    async (ctx) => {
      const params = ctx.req.valid("json");
      const result = await getLeaderboard(params);
      return ctx.json(result, StatusCodes.OK);
    },
  )
  .post(
    "/directions",
    sValidator("json", directionsRequestValidator, (result, ctx) => {
      if (!result.success) {
        return ctx.json(
          { error: "Invalid directions request" },
          StatusCodes.BAD_REQUEST,
        );
      }
    }),
    async (ctx) => {
      const apiKey = process.env.GOOGLE_MAPS_API_KEY;
      if (!apiKey) {
        return ctx.json(
          { error: "Directions service is unavailable" },
          StatusCodes.INTERNAL_SERVER_ERROR,
        );
      }

      const { origin, destination } = ctx.req.valid("json");
      const response = await fetch(
        "https://routes.googleapis.com/directions/v2:computeRoutes",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": apiKey,
            "X-Goog-FieldMask": "routes.duration,routes.distanceMeters",
          },
          body: JSON.stringify({
            origin: {
              location: {
                latLng: {
                  latitude: origin.lat,
                  longitude: origin.lng,
                },
              },
            },
            destination: {
              location: {
                latLng: {
                  latitude: destination.lat,
                  longitude: destination.lng,
                },
              },
            },
            travelMode: "DRIVE",
            routingPreference: "TRAFFIC_AWARE",
          }),
        },
      );

      if (!response.ok) {
        return ctx.json(
          { error: "Directions service failed" },
          StatusCodes.BAD_GATEWAY,
        );
      }

      const payload = await response.json() as {
        routes?: Array<{
          duration?: string;
          distanceMeters?: number;
        }>;
      };
      const route = payload.routes?.[0];
      const durationSeconds = route?.duration
        ? parseGoogleDuration(route.duration)
        : null;

      if (
        durationSeconds === null ||
        !Number.isFinite(route?.distanceMeters)
      ) {
        return ctx.json(
          { error: "Directions service returned invalid data" },
          StatusCodes.BAD_GATEWAY,
        );
      }

      const directions: DirectionsResponse = {
        durationSeconds,
        distanceMeters: route!.distanceMeters!,
      };
      return ctx.json(directions, StatusCodes.OK);
    },
  )
  .get("/matches", async (ctx) => {
    const matches = await db.select().from(MatchesTable);
    return ctx.json({ data: matches }, StatusCodes.OK);
  });

export type AppType = ApplyGlobalResponse<
  typeof app,
  {
    500: { json: { error: string } };
  }
>;
export default app;
