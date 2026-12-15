import { defineRailway, github, preserve, project, service } from "railway/iac";
// This repository manages only its own resources in the environment. Other
// repositories export their own partial name.
// See https://docs.railway.com/infrastructure-as-code#multi-repo-projects
export const partial = "grand-happiness";
export default defineRailway(() => {
  const grandHappiness = service("grand-happiness", {
    source: github("TimothyMwangi101/Little-League-Hamilton", { branch: "main", checkSuites: false, rootDirectory: "/" }),
    build: { buildCommand: "npm run build", buildEnvironment: "V3", builder: "RAILPACK" },
    start: "npm run start",
    healthcheck: "/api",
    replicas: { "us-east4-eqdc4a": 1 },
    domains: ["littleleaguehamilton.com"],
    env: { AUTH_SECRET: preserve(), DB_NAME: preserve(), GOOGLE_MAPS_API_KEY: preserve(), GOOGLE_MAPS_MAP_ID: preserve(), RESEND_API_KEY: preserve() },
  });

  return project("lively-compassion", {
    variables: { managed: true },
    resources: [grandHappiness],
  });
});
