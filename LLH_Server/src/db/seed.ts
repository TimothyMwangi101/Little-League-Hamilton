import { randomUUID } from "node:crypto";
import {
  invitePolicies,
  matchStatus,
  regions,
  sports,
  type Sport,
} from "../../../LLH_Shared/types.ts";
import db from "./db.ts";
import * as schemas from "./schemas.ts";

const teamCount = 10;
const userCount = teamCount * 10;
const matchCount = 16;
const DAY = 86_400_000;
const locations = [
  "Bernie Morelli Recreation Centre",
  "Eastwood Arena",
  "Mountain Drive Park",
  "Scott Park",
];

const randomInt = (maximum: number) => Math.floor(Math.random() * maximum);
const randomItem = <T>(items: readonly T[]) => items[randomInt(items.length)];
const randomDate = (daysFromNow: number) =>
  new Date(Date.now() + daysFromNow * DAY).toISOString();

const shuffledSports = Array.from(
  { length: teamCount },
  (_, index) => sports[index % sports.length],
);

for (let index = shuffledSports.length - 1; index > 0; index--) {
  const otherIndex = randomInt(index + 1);
  [shuffledSports[index], shuffledSports[otherIndex]] =
    [shuffledSports[otherIndex], shuffledSports[index]];
}

db.transaction((transaction) => {
  const users = transaction.insert(schemas.UsersTable).values(
    Array.from({ length: userCount }, () => ({
      email: `seed-${randomUUID()}@example.com`,
      password: randomUUID(),
      salt: randomUUID(),
    })),
  ).returning().all();

  transaction.insert(schemas.AccountsTable).values(
    users.map((user) => ({
      userId: user.id,
      firstName: randomItem(["Alex", "Jordan", "Taylor", "Morgan"]),
      lastName: randomItem(["Smith", "Johnson", "Brown", "Wilson"]),
      mvp: randomInt(10),
      region: randomItem(regions),
      prefers: [randomItem(sports)] as Sport[],
    })),
  ).run();

  const teams = transaction.insert(schemas.TeamsTable).values(
    Array.from({ length: teamCount }, (_, index) => ({
      name: `Seed Team ${index + 1}-${randomUUID().slice(0, 8)}`,
      invitePolicy: randomItem(invitePolicies),
      sport: shuffledSports[index],
    })),
  ).returning().all();

  const memberships = users.flatMap((user, index) => {
    const rows: (typeof schemas.TeamMembersTable.$inferInsert)[] = [{
      teamId: teams[index % teamCount].id,
      userId: user.id,
      role: index < teamCount
        ? "Captain"
        : index < teamCount * 2
          ? "CoCaptain"
          : "Member",
    }];

    if (index >= teamCount && index % 4 === 0) {
      rows.push({
        teamId: teams[(index + 3) % teamCount].id,
        userId: user.id,
        role: "Member",
      });
    }

    return rows;
  });

  transaction.insert(schemas.TeamMembersTable).values(memberships).run();

  const pairableSports = sports.filter(
    (sport) => teams.filter((team) => team.sport === sport).length >= 2,
  );

  const matches = transaction.insert(schemas.MatchesTable).values(
    Array.from({ length: matchCount }, (_, index) => {
      const sport = pairableSports[index % pairableSports.length];
      const candidates = teams.filter((team) => team.sport === sport);
      const challenger = candidates[index % candidates.length];
      const opponent = candidates[(index + 1) % candidates.length];
      const status = matchStatus[index % matchStatus.length];
      const completed = status === "Completed";

      return {
        challengerId: challenger.id,
        opponentId: opponent.id,
        sport,
        status,
        matchDate: randomDate(completed ? -(1 + randomInt(60)) : 1 + randomInt(60)),
        location: randomItem(locations),
        challengerScore: completed ? randomInt(6) : null,
        opponentScore: completed ? randomInt(6) : null,
      };
    }),
  ).returning().all();

  const matchPlayers = matches
    .filter((match) => match.status === "Completed")
    .flatMap((match) => {
      const teamScores = [
        { teamId: match.challengerId, score: match.challengerScore ?? 0 },
        { teamId: match.opponentId, score: match.opponentScore ?? 0 },
      ];

      return teamScores.flatMap(({ teamId, score }) => {
        const roster = memberships.filter((member) => member.teamId === teamId);
        const stats = new Map(
          roster.map((member) => [
            member.userId,
            { goals: 0, assists: 0 },
          ]),
        );

        for (let goal = 0; goal < score; goal++) {
          const scorer = randomItem(roster).userId;
          const scorerStats = stats.get(scorer);
          if (!scorerStats)
            throw new Error(`No stats found for seeded user ${scorer}`);

          scorerStats.goals++;

          const helpers = roster.filter((member) => member.userId !== scorer);
          if (helpers.length && Math.random() < 0.6) {
            const helper = randomItem(helpers).userId;
            const helperStats = stats.get(helper);
            if (!helperStats)
              throw new Error(`No stats found for seeded user ${helper}`);

            helperStats.assists++;
          }
        }

        return roster.map((member) => ({
          matchId: match.id,
          userId: member.userId,
          teamId,
          ...stats.get(member.userId)!,
        }));
      });
    });

  const uniqueMatchPlayers = [
    ...new Map(
      matchPlayers.map((player) => [
        `${player.matchId}:${player.userId}`,
        player,
      ]),
    ).values(),
  ];

  transaction.insert(schemas.MatchPlayersTable)
    .values(uniqueMatchPlayers)
    .run();
});
