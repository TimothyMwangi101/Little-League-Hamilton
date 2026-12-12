import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { StatusCodes } from "http-status-codes";
import type { InferResponseType } from "hono/client";
import client from "./client";
import { leaderboardQueryValidator } from "@shared/validators";
import type { LeaderboardQuery } from "@shared/types";

type DashboardResponse = InferResponseType<
  typeof client.dashboard.$get,
  StatusCodes.OK
>;
type LeaderboardResponse = InferResponseType<
  typeof client.leaderboard.$get,
  StatusCodes.OK
>;
type DashboardData = DashboardResponse["data"];
type LeaderboardTeam = LeaderboardResponse["data"][number];
const leaderboardColumns = [
  "teamName",
  "record",
  "goals",
  "matches",
] as const;

function readUrl(searchParams: URLSearchParams): LeaderboardQuery {
  const parsed = leaderboardQueryValidator.safeParse(
    Object.fromEntries(searchParams.entries()),
  );
  return parsed.success
    ? parsed.data
    : leaderboardQueryValidator.parse({});
}

function toSearchString(params: LeaderboardQuery) {
  const searchParams = new URLSearchParams();
  if (params.page > 1) searchParams.set("page", String(params.page));
  if (params.search) searchParams.set("search", params.search);
  if (params.sortBy !== "goals")
    searchParams.set("sortBy", params.sortBy);
  if (params.sortDirection !== "desc")
    searchParams.set("sortDirection", params.sortDirection);
  return searchParams.toString();
}

function formatDate(
  value: string,
  options: Intl.DateTimeFormatOptions,
) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat(undefined, options).format(date);
}

function defaultDirection(
  sortBy: LeaderboardQuery["sortBy"],
): LeaderboardQuery["sortDirection"] {
  return sortBy === "teamName" ? "asc" : "desc";
}

function App() {
  const [searchParams, setSearchParams] = useSearchParams();
  const params = readUrl(searchParams);
  const {
    page,
    pageSize,
    search = "",
    sortBy,
    sortDirection,
  } = params;

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardTeam[]>([]);
  const [pagination, setPagination] = useState({
    page,
    pageSize,
    total: 0,
  });
  const [reloadCount, setReloadCount] = useState(0);
  const requestKey = [
    page,
    pageSize,
    search,
    sortBy,
    sortDirection,
    reloadCount,
  ].join("|");
  const [loadedKey, setLoadedKey] = useState("");
  const isLoading = loadedKey !== requestKey;
  const [dashboardError, setDashboardError] = useState("");
  const [leaderboardError, setLeaderboardError] = useState("");

  useEffect(() => {
    let isCurrent = true;

    async function loadDashboard() {
      try {
        const response = await client.dashboard.$get({
          query: { page: String(page) },
        });
        const result = await response.json();
        if (!response.ok || "error" in result)
          throw new Error("Unable to load dashboard matches.");

        if (isCurrent) {
          setDashboard(result.data);
          setDashboardError("");
        }
      } catch (error) {
        console.error("Unable to load dashboard", error);
        if (isCurrent)
          setDashboardError("Unable to load dashboard matches. Please try again.");
      }
    }

    async function loadLeaderboard() {
      try {
        const response = await client.leaderboard.$get({
          query: {
            page: String(page),
            pageSize: String(pageSize),
            sortBy,
            sortDirection,
            ...(search.trim() ? { search: search.trim() } : {}),
          },
        });
        const result = await response.json();
        if (!response.ok || "error" in result)
          throw new Error("Unable to load leaderboard.");

        if (isCurrent) {
          setLeaderboard(result.data);
          setPagination(result.pagination);
          setLeaderboardError("");
        }
      } catch (error) {
        console.error("Unable to load leaderboard", error);
        if (isCurrent)
          setLeaderboardError("Unable to load the leaderboard. Please try again.");
      }
    }

    void Promise.all([loadDashboard(), loadLeaderboard()]).then(() => {
      if (isCurrent) setLoadedKey(requestKey);
    });

    return () => {
      isCurrent = false;
    };
  }, [page, pageSize, reloadCount, requestKey, search, sortBy, sortDirection]);

  function updateParams(
    patch: Partial<LeaderboardQuery>,
    replace = false,
  ) {
    const next = { ...params, page: 1, ...patch };
    setSearchParams(toSearchString(next), { replace });
  }

  function changeSort(field: LeaderboardQuery["sortBy"]) {
    const direction =
      field === sortBy
        ? sortDirection === "asc"
          ? "desc"
          : "asc"
        : defaultDirection(field);
    updateParams({ sortBy: field, sortDirection: direction });
  }

  function sortIndicator(field: LeaderboardQuery["sortBy"]) {
    if (field !== sortBy) return "swap_vert";
    return sortDirection === "asc" ? "arrow_upward" : "arrow_downward";
  }

  function sortLabel(field: LeaderboardQuery["sortBy"]) {
    const currentDirection =
      field === sortBy
        ? sortDirection === "asc"
          ? "desc"
          : "asc"
        : defaultDirection(field);
    return `Sort ${field === "teamName" ? "team name" : field} ${currentDirection}ending`;
  }

  const totalPages = Math.ceil(pagination.total / pagination.pageSize);
  const rangeStart =
    pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
  const rangeEnd = Math.min(
    pagination.page * pagination.pageSize,
    pagination.total,
  );

  return (
    <main className="mx-auto w-full max-w-[1600px] flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8" id="main-content">
      <h1 className="sr-only">Hamilton Little League dashboard</h1>

      <div className="grid gap-8 lg:grid-cols-[minmax(320px,500px)_minmax(0,1fr)]">
        <div className="flex flex-col gap-8">
          <section aria-labelledby="upcoming-heading">
            <h2
              className="mb-6 border-b-4 border-text-main pb-2 text-2xl font-bold uppercase tracking-tight sm:text-[32px]"
              id="upcoming-heading"
            >
              Upcoming Matches
            </h2>
            {isLoading ? (
              <p aria-live="polite" className="border-2 border-text-main bg-surface p-6">
                Loading upcoming matches...
              </p>
            ) : dashboardError ? (
              <DashboardError
                message={dashboardError}
                onRetry={() => setReloadCount((count) => count + 1)}
              />
            ) : dashboard?.upcomingMatches.length ? (
              <div className="flex flex-col gap-4">
                {dashboard.upcomingMatches.slice(0, 2).map((match) => (
                  <article
                    className="border-2 border-text-main bg-surface p-5 shadow-hard"
                    key={match.id}
                  >
                    <div className="flex items-start gap-4">
                      <span
                        aria-hidden="true"
                        className="material-symbols-outlined flex size-14 shrink-0 items-center justify-center border-2 border-text-main bg-background-light text-[28px]"
                      >
                        calendar_month
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-xl font-bold leading-tight sm:text-2xl">
                          {formatDate(match.matchDate, {
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </h3>
                        <p className="mt-1 text-lg font-medium">
                          {match.challengerTeamName} vs. {match.opponentTeamName}
                        </p>
                        <p className="mt-2 flex items-center gap-2 text-muted">
                          <span aria-hidden="true" className="material-symbols-outlined text-lg">
                            location_on
                          </span>
                          {match.location ?? "Location TBD"}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 flex justify-end border-t-2 border-text-main pt-3">
                      <Link
                        className="flex items-center gap-1 font-bold uppercase tracking-wide text-primary hover:underline"
                        to="/map"
                      >
                        View map
                        <span aria-hidden="true" className="material-symbols-outlined">
                          arrow_forward
                        </span>
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState message="No upcoming matches scheduled." />
            )}
          </section>

          <section aria-labelledby="recent-heading">
            <h2
              className="mb-6 border-b-4 border-text-main pb-2 text-2xl font-bold uppercase tracking-tight sm:text-[32px]"
              id="recent-heading"
            >
              Recent Results
            </h2>
            {isLoading ? (
              <p aria-live="polite" className="border-2 border-text-main bg-surface p-6">
                Loading recent results...
              </p>
            ) : dashboardError ? null : dashboard?.recentMatches.length ? (
              <div className="flex flex-col gap-4">
                {dashboard.recentMatches.slice(0, 2).map((match) => (
                  <article
                    className="flex items-center justify-between gap-4 border-2 border-text-main bg-surface p-4"
                    key={match.id}
                  >
                    <div className="min-w-0">
                      <p className="mb-1 text-sm font-bold uppercase text-muted">
                        {formatDate(match.matchDate, {
                          month: "short",
                          day: "numeric",
                        })}
                      </p>
                      <p className="text-lg font-bold">
                        {match.challengerTeamName} vs. {match.opponentTeamName}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-2xl font-bold">
                        {match.challengerScore ?? "-"} - {match.opponentScore ?? "-"}
                      </p>
                      <p className="text-xs font-bold uppercase text-muted">
                        {match.status}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState message="No recent results available." />
            )}
          </section>
        </div>

        <section
          aria-labelledby="leaderboard-heading"
          className="flex min-w-0 flex-col border-2 border-text-main bg-surface shadow-hard"
        >
          <div className="border-b-2 border-text-main bg-background-light p-6">
            <h2
              className="mb-4 text-2xl font-bold uppercase tracking-tight sm:text-[32px]"
              id="leaderboard-heading"
            >
              Leaderboard
            </h2>
            <form
              onSubmit={(event) => event.preventDefault()}
              role="search"
            >
              <label className="sr-only" htmlFor="leaderboard-search">
                Search team names
              </label>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined absolute inset-y-0 left-4 flex items-center"
                >
                  search
                </span>
                <input
                  className="w-full border-2 border-text-main bg-surface py-4 pl-12 pr-4 text-lg font-medium placeholder:text-muted"
                  id="leaderboard-search"
                  onChange={(event) =>
                    updateParams({ search: event.target.value }, true)
                  }
                  placeholder="Search team name..."
                  type="search"
                  value={search}
                />
              </div>
            </form>
          </div>

          <p aria-live="polite" className="sr-only">
            Sorted by {sortBy === "teamName" ? "team name" : sortBy}, {sortDirection}ending.
          </p>

          {isLoading ? (
            <p aria-live="polite" className="p-8 text-center">
              Loading leaderboard...
            </p>
          ) : leaderboardError ? (
            <DashboardError
              message={leaderboardError}
              onRetry={() => setReloadCount((count) => count + 1)}
            />
          ) : leaderboard.length ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b-2 border-text-main">
                    <th className="w-16 px-4 py-4 font-bold uppercase" scope="col">
                      #
                    </th>
                    {leaderboardColumns.map((column) =>
                      column === "record" ? (
                        <th
                          aria-sort={
                            sortBy === "wins" || sortBy === "losses"
                              ? sortDirection === "asc"
                                ? "ascending"
                                : "descending"
                              : "none"
                          }
                          className="px-4 py-4 text-center font-bold uppercase"
                          key={column}
                          scope="col"
                        >
                          <span className="inline-flex items-center gap-2">
                            W/L
                            {(["wins", "losses"] as const).map((field) => (
                              <button
                                aria-label={sortLabel(field)}
                                className="inline-flex items-center hover:text-primary"
                                key={field}
                                onClick={() => changeSort(field)}
                                type="button"
                              >
                                <span aria-hidden="true" className="text-xs">
                                  {field === "wins" ? "W" : "L"}
                                </span>
                                <span
                                  aria-hidden="true"
                                  className="material-symbols-outlined text-lg"
                                >
                                  {sortIndicator(field)}
                                </span>
                              </button>
                            ))}
                          </span>
                        </th>
                      ) : (
                        <th
                          aria-sort={
                            column === sortBy
                              ? sortDirection === "asc"
                                ? "ascending"
                                : "descending"
                              : "none"
                          }
                          className="px-4 py-4 text-center font-bold uppercase"
                          key={column}
                          scope="col"
                        >
                          <button
                            aria-label={sortLabel(column)}
                            className="inline-flex items-center gap-1 hover:text-primary"
                            onClick={() => changeSort(column)}
                            type="button"
                          >
                            {column === "teamName"
                              ? "Team"
                              : column === "goals"
                                ? "Goals"
                                : "Matches"}
                            <span
                              aria-hidden="true"
                              className="material-symbols-outlined text-lg"
                            >
                              {sortIndicator(column)}
                            </span>
                          </button>
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((team, index) => (
                    <tr
                      className="border-b border-text-main hover:bg-background-light"
                      key={team.teamId}
                    >
                      <td className="px-4 py-4 font-bold text-primary">
                        {rangeStart + index}
                      </td>
                      <td className="px-4 py-4 font-bold">{team.teamName}</td>
                      <td className="px-4 py-4 text-center">
                        {team.wins} - {team.losses}
                      </td>
                      <td className="px-4 py-4 text-center">{team.goals}</td>
                      <td className="px-4 py-4 text-center">{team.matches}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState message="No teams match this search." />
          )}

          {!isLoading && !leaderboardError && pagination.total > 0 && (
            <nav
              aria-label="Leaderboard pagination"
              className="mt-auto flex flex-wrap items-center justify-between gap-4 border-t-2 border-text-main bg-background-light p-6"
            >
              <span aria-live="polite" className="font-bold uppercase text-muted">
                Showing {rangeStart}-{rangeEnd} of {pagination.total}
              </span>
              <div className="flex gap-3">
                <button
                  className="flex items-center gap-1 border-2 border-text-main bg-surface px-4 py-2 font-bold uppercase disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={page <= 1}
                  onClick={() => updateParams({ page: page - 1 })}
                  type="button"
                >
                  <span aria-hidden="true" className="material-symbols-outlined">
                    chevron_left
                  </span>
                  Prev
                </button>
                <button
                  className="flex items-center gap-1 border-2 border-text-main bg-surface px-4 py-2 font-bold uppercase disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={page >= totalPages}
                  onClick={() => updateParams({ page: page + 1 })}
                  type="button"
                >
                  Next
                  <span aria-hidden="true" className="material-symbols-outlined">
                    chevron_right
                  </span>
                </button>
              </div>
            </nav>
          )}
        </section>
      </div>
    </main>
  );
}

function DashboardError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="border-2 border-text-main bg-surface p-6 text-center">
      <p className="font-bold" role="alert">
        {message}
      </p>
      <button
        className="mt-4 border-2 border-text-main bg-primary px-5 py-2 font-bold uppercase text-white shadow-hard"
        onClick={onRetry}
        type="button"
      >
        Retry
      </button>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="border-2 border-text-main bg-surface p-6 text-center text-muted">
      {message}
    </div>
  );
}

export default App;
