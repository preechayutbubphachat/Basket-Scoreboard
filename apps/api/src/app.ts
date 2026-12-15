import Fastify from "fastify";
import { healthResponseSchema } from "@basket-scoreboard/api-contracts";
import type { Pool } from "mysql2/promise";
import { registerCors } from "./cors.js";
import { createDatabasePool } from "./db.js";
import { createAuthHandlers } from "./auth/sessionAuth.js";
import { registerGoogleRoutes } from "./auth/googleRoutes.js";
import { fastifyErrorHandler } from "./errors/apiErrors.js";
import { registerSpaFallback } from "./frontend/spaFallback.js";
import { registerUserDashboardRoutes } from "./auth/userDashboard.js";
import { registerAdminAuditLogRoutes } from "./routes/adminAuditLogRoutes.js";
import { registerAthleteRoutes } from "./routes/athleteRoutes.js";
import { registerAuthRoutes } from "./routes/authRoutes.js";
import { registerDeployDiagnosticsRoutes } from "./routes/deployDiagnosticsRoutes.js";
import { registerDisplayScreenRoutes } from "./routes/displayScreenRoutes.js";
import { registerFinanceRoutes } from "./routes/financeRoutes.js";
import { registerMatchOfficialRoutes } from "./routes/matchOfficialRoutes.js";
import { registerMatchRoutes } from "./routes/matchRoutes.js";
import { registerMediaRoutes } from "./routes/mediaRoutes.js";
import { registerOperatorRoutes } from "./routes/operatorRoutes.js";
import { registerRm08RegistrationRoutes } from "./routes/rm08RegistrationRoutes.js";
import { registerRosterRoutes } from "./routes/rosterRoutes.js";
import { registerRuleProfileRoutes } from "./routes/ruleProfileRoutes.js";
import { registerTournamentRoutes } from "./routes/tournamentRoutes.js";
import { registerTournamentTeamAthleteRoutes } from "./routes/tournamentTeamAthleteRoutes.js";
import { registerLocalManualRoutes } from "./routes/localManualRoutes.js";
import { registerUserTeamRoutes } from "./routes/userTeamRoutes.js";
import { registerTeamAccountRoutes } from "./tournaments/teamAccounts.js";
import { registerTournamentTeamManagementRoutes } from "./tournaments/tournamentTeamManagement.js";
import {
  noopProjectionRealtime,
  registerProjectionRealtime,
  type ProjectionRealtime
} from "./realtime/projectionRealtime.js";

export function buildApiApp(options: {
  pool?: Pool;
  frontendDistDir?: string | null;
  realtime?: { enabled?: boolean; service?: ProjectionRealtime };
} = {}) {
  const app = Fastify({
    logger: false,
    bodyLimit: 15 * 1024 * 1024
  });
  const pool = options.pool ?? createDatabasePool();
  const auth = createAuthHandlers(pool);
  const realtime =
    options.realtime?.service ??
    (options.realtime?.enabled || process.env.SOCKET_IO_ENABLED === "true"
      ? registerProjectionRealtime(app, pool)
      : noopProjectionRealtime);

  app.setErrorHandler(fastifyErrorHandler);
  registerCors(app);

  app.get("/api/v1/health", async () => {
    return healthResponseSchema.parse({
      status: "ok",
      service: "basket-scoreboard-api"
    });
  });

  registerDeployDiagnosticsRoutes(app);
  registerAuthRoutes(app, pool, auth);
  registerGoogleRoutes(app, pool);
  registerMatchRoutes(app, pool, auth, realtime);
  registerMatchOfficialRoutes(app, pool, auth);
  registerRosterRoutes(app, pool, auth, realtime);
  registerTournamentRoutes(app, pool, auth);
  registerOperatorRoutes(app, pool, auth);
  registerDisplayScreenRoutes(app, pool, auth);
  registerMediaRoutes(app, auth);
  registerAthleteRoutes(app, pool, auth);
  registerRm08RegistrationRoutes(app, pool, auth);
  registerRuleProfileRoutes(app, pool, auth);
  registerAdminAuditLogRoutes(app, pool, auth);
  registerTournamentTeamManagementRoutes(app, pool, auth);
  registerTeamAccountRoutes(app, pool, auth);
  registerUserDashboardRoutes(app, pool, auth);
  registerFinanceRoutes(app, pool, auth);
  registerTournamentTeamAthleteRoutes(app, pool, auth);
  registerUserTeamRoutes(app, pool, auth);
  registerLocalManualRoutes(app, pool, auth);
  registerSpaFallback(
    app,
    options.frontendDistDir ? { frontendDistDir: options.frontendDistDir } : {}
  );

  if (!options.pool) {
    app.addHook("onClose", async () => {
      await pool.end();
    });
  }

  return app;
}
