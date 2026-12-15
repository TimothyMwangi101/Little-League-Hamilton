import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AccountsTable,
  MatchesTable,
  TeamMembersTable,
  TeamsTable,
  UsersTable,
} from "../src/db/schemas.ts";
import db from "./db_test.ts";
import authApp from "../src/routes/auth.ts";
import matchesApp from "../src/routes/matches.ts";

vi.mock("../src/db/db.ts", async () => ({
  default: (await import("./db_test.ts")).default,
}));

vi.hoisted(() => {
  process.env.AUTH_SECRET = "test-auth-secret-that-is-long-enough";
  process.env.SERVER_URL = "http://localhost";
});

beforeAll(() => {
  vi.stubEnv("AUTH_SECRET", "test-auth-secret-that-is-long-enough");
  vi.stubEnv("SERVER_URL", "http://localhost");
});

beforeEach(async () => {
  await db.delete(MatchesTable);
  await db.delete(TeamMembersTable);
  await db.delete(AccountsTable);
  await db.delete(TeamsTable);
  await db.delete(UsersTable);
});

afterAll(() => {
  db.$client.close();
  vi.unstubAllEnvs();
});

const jsonRequest = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

const registerAndLogin = async () => {
  const credentials = { email: "matches@example.com", password: "passphrase" };
  await authApp.request("/register", jsonRequest(credentials));
  const login = await authApp.request("/login", jsonRequest(credentials));
  const cookie = login.headers.get("set-cookie")?.split(";")[0];

  if (!cookie)
    throw new Error("Login did not return a cookie");

  return cookie;
};

describe("match routes", () => {
  it("returns all matches for a signed-in user", async () => {
    const cookie = await registerAndLogin();
    const [challenger] = await db
      .insert(TeamsTable)
      .values({ name: "Challenger", invitePolicy: "Open", sport: "Soccer" })
      .returning();
    const [opponent] = await db
      .insert(TeamsTable)
      .values({ name: "Opponent", invitePolicy: "Open", sport: "Soccer" })
      .returning();
    const [match] = await db
      .insert(MatchesTable)
      .values({
        challengerId: challenger.id,
        opponentId: opponent.id,
        sport: "Soccer",
        status: "Pending",
        matchDate: "2030-01-01T12:00:00.000Z",
        location: "Park",
      })
      .returning();

    const response = await matchesApp.request("/", {
      headers: { Cookie: cookie },
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ data: [match] });
  });

  it("rejects requests without authentication", async () => {
    const response = await matchesApp.request("/");

    expect(response.status).toBe(401);
  });
});
