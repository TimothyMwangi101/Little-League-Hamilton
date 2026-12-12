import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import {
  AccountsTable,
  TeamMembersTable,
  TeamsTable,
  UsersTable,
} from "../src/db/schemas.ts";
import db from "./db_test.ts";
import authApp from "../src/routes/auth.ts";
import teamsApp from "../src/routes/teams.ts";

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
  await db.delete(TeamMembersTable);
  await db.delete(AccountsTable);
  await db.delete(TeamsTable);
  await db.delete(UsersTable);
});

afterAll(() => {
  db.$client.close();
  vi.unstubAllEnvs();
});

const jsonRequest = (body: unknown, method = "POST"): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

const registerAndLogin = async (email: string) => {
  const credentials = { email, password: "passphrase" };
  await authApp.request("/register", jsonRequest(credentials));
  const login = await authApp.request("/login", jsonRequest(credentials));
  const cookie = login.headers.get("set-cookie")?.split(";")[0];

  if (!cookie)
    throw new Error("Login did not return a cookie");

  return cookie;
};

describe("team routes", () => {
  it("creates a team and makes the signed-in user its captain", async () => {
    const cookie = await registerAndLogin("captain@example.com");

    const response = await teamsApp.request("/create", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
      },
      body: JSON.stringify({
        name: "Hamilton Hawks",
        invitePolicy: "Open",
        sport: "Soccer",
      }),
    });

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toMatchObject({
      data: {
        team: { name: "Hamilton Hawks", sport: "Soccer" },
        role: "Captain",
      },
    });
    await expect(db.select().from(TeamMembersTable)).resolves.toMatchObject([
      { role: "Captain" },
    ]);
  });

  it("rejects a duplicate team name", async () => {
    const cookie = await registerAndLogin("duplicate@example.com");
    await teamsApp.request("/create", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
      },
      body: JSON.stringify({
        name: "Duplicate Team",
        invitePolicy: "Open",
        sport: "Baseball",
      }),
    });

    const response = await teamsApp.request("/create", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
      },
      body: JSON.stringify({
        name: "Duplicate Team",
        invitePolicy: "Open",
        sport: "Baseball",
      }),
    });

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: "Team already exists, please use another name",
    });
  });

  it("returns teams the signed-in user belongs to", async () => {
    const cookie = await registerAndLogin("member@example.com");
    const [user] = await db
      .select({ id: UsersTable.id })
      .from(UsersTable)
      .where(eq(UsersTable.email, "member@example.com"));
    const [team] = await db
      .insert(TeamsTable)
      .values({ name: "Member Team", invitePolicy: "Open", sport: "Tennis" })
      .returning();
    await db.insert(TeamMembersTable).values({
      teamId: team.id,
      userId: user.id,
      role: "Member",
    });

    const response = await teamsApp.request("/", {
      headers: { Cookie: cookie },
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      data: [
        {
          team: { id: team.id, name: "Member Team" },
          role: "Member",
          wins: 0,
          losses: 0,
          draws: 0,
        },
      ],
    });
  });

  it("requires team membership to read team members", async () => {
    const cookie = await registerAndLogin("outsider@example.com");
    const [team] = await db
      .insert(TeamsTable)
      .values({ name: "Private Team", invitePolicy: "Open", sport: "Bocce" })
      .returning();

    const response = await teamsApp.request(`/${team.id}/members`, {
      headers: { Cookie: cookie },
    });

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Team membership required",
    });
  });
});
