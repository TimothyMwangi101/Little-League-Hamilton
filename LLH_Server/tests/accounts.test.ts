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
import accountApp from "../src/routes/accounts.ts";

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

describe("account routes", () => {
  it("returns the signed-in user's account", async () => {
    const cookie = await registerAndLogin("account@example.com");

    const response = await accountApp.request("/", {
      headers: { Cookie: cookie },
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      data: {
        AccountsTable: {
          userId: expect.any(Number),
          firstName: null,
          lastName: null,
        },
        email: "account@example.com",
        teams: [],
      },
    });
  });

  it("creates an account for a signed-in user", async () => {
    await authApp.request(
      "/register",
      jsonRequest({
        email: "create-account@example.com",
        password: "passphrase",
      }),
    );
    const [user] = await db
      .select({ id: UsersTable.id })
      .from(UsersTable)
      .where(eq(UsersTable.email, "create-account@example.com"));
    await db.delete(AccountsTable);
    const cookie = await registerAndLogin("create-account@example.com");

    const response = await accountApp.request("/create", {
      method: "POST",
      headers: { Cookie: cookie },
    });

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({ data: null });
    await expect(
      db.select().from(AccountsTable).where(
        eq(AccountsTable.userId, user.id),
      ),
    ).resolves.toHaveLength(1);
  });

  it("joins an open team", async () => {
    const cookie = await registerAndLogin("join@example.com");
    const [team] = await db
      .insert(TeamsTable)
      .values({ name: "Open Team", invitePolicy: "Open", sport: "Soccer" })
      .returning();

    const response = await accountApp.request("/join", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
      },
      body: JSON.stringify({ id: team.id }),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      data: {
        teams: [
          {
            team: { id: team.id, name: "Open Team" },
            role: "Member",
          },
        ],
      },
    });
  });

  it("rejects an invalid team id", async () => {
    const cookie = await registerAndLogin("invalid-join@example.com");

    const response = await accountApp.request("/join", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
      },
      body: JSON.stringify({ id: 0 }),
    });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid request body" });
  });
});
