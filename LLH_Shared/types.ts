import type z from "zod"
import type { AccountsTable, MatchesTable, TeamMembersTable, TeamRecordsView, TeamsTable } from "../LLH_Server/src/db/schemas.ts"
import type {
  createTeamValidator,
  createUserValidator,
  directionsRequestValidator,
  leaderboardQueryValidator,
  loginValidator,
  matchResultSubmissionValidator,
  resetPasswordValidator,
  scheduleMatchValidator,
} from "./validators.ts"

export const regions = ["Hamilton Mountain", "Lower Hamilton"] as const
export const sports = ["Basketball", "Baseball", "Football", "Soccer", "Bocce", "Tennis"] as const
export const matchStatus = ["Accepted", "Rejected", "Pending", "Completed", "Cancelled"] as const
export const matchOutcomes = ["Win", "Loss", "Draw"] as const
export const invitePolicies = ["Open", "InviteOnly"] as const
export const roles = ["Member", "CoCaptain", "Captain"] as const;

export type Roles = (typeof roles)[number];


export const roleRank = { Member: 0, CoCaptain: 1, Captain: 2 } as const satisfies Record<Roles, number>;
export const hasRole = (role: Roles, atLeast: Roles) => roleRank[role] >= roleRank[atLeast];

export type Region = (typeof regions)[number]
export type Sport = (typeof sports)[number]
export type InvitePolicy = (typeof invitePolicies)[number]
export type MatchStatus = (typeof matchStatus)[number]
export type MatchOutcome = (typeof matchOutcomes)[number]
export type Team = typeof TeamsTable.$inferSelect;
export type Match = typeof MatchesTable.$inferSelect;
export type Account = typeof AccountsTable.$inferSelect;
export type TeamRecord = typeof TeamRecordsView.$inferSelect;
export type TeamMembership = typeof TeamMembersTable.$inferSelect;
export type TeamWithMembership = {
  team: Team;
  role: Roles;
  wins: number;
  losses: number;
  draws: number;
};
export type CreateTeam = z.infer<typeof createTeamValidator>;
export type ScheduleMatch = z.infer<typeof scheduleMatchValidator>;
export type ScheduleMatchInput = z.input<typeof scheduleMatchValidator>;
export type LeaderboardQuery = z.infer<typeof leaderboardQueryValidator>;
export type DirectionsRequest = z.infer<typeof directionsRequestValidator>;
export type MatchResultSubmission = z.infer<typeof matchResultSubmissionValidator>;

export type PaginationMetadata = {
  page: number;
  pageSize: number;
  total: number;
};

export type LeaderboardTeam = {
  teamId: number;
  teamName: string;
  wins: number;
  losses: number;
  goals: number;
  matches: number;
};

export type LeaderboardResponse = {
  data: LeaderboardTeam[];
  pagination: PaginationMetadata;
};

export type DashboardMatch = {
  id: number;
  challengerTeamName: string;
  opponentTeamName: string;
  matchDate: string;
  status: MatchStatus;
  challengerScore: number | null;
  opponentScore: number | null;
  location: string | null;
};

export type DashboardData = {
  upcomingMatches: DashboardMatch[];
  recentMatches: DashboardMatch[];
  leaderboard: LeaderboardTeam[];
};

export type DashboardResponse = {
  data: DashboardData;
  pagination: PaginationMetadata;
};

export type DirectionsResponse = {
  durationSeconds: number;
  distanceMeters: number;
};

export type CreateUser = z.infer<typeof createUserValidator>;
export type LoginCredentials = z.infer<typeof loginValidator>;
export type ResetPassword = z.infer<typeof resetPasswordValidator>;
export type User = LoginCredentials;