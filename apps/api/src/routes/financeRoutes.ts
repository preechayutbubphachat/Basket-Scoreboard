import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Pool } from "mysql2/promise";
import {
  createDonationSchema,
  createFinanceEntrySchema,
  createSponsorSchema,
  reviewDonationSchema,
  reviewFinanceEntrySchema,
  updateSponsorSchema,
  type AuthenticatedUser
} from "@basket-scoreboard/api-contracts";
import {
  financeService,
  isSuperAdmin,
  sponsorsDonationsService,
  type FinanceActor
} from "../finance/financeService.js";

type AuthMiddleware = {
  requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
  requireCsrf: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
};

function headerString(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function toSessionUser(request: FastifyRequest): FinanceActor {
  const reqUser = request.user as AuthenticatedUser | undefined;
  if (reqUser) {
    return {
      id: reqUser.userId,
      email: reqUser.email,
      role: reqUser.role
    };
  }
  const devRole = headerString(request.headers["x-dev-user-role"]);
  const devId = headerString(request.headers["x-dev-user-id"]) || "anon";
  return {
    id: devId,
    email: `${devRole?.toLowerCase() || "anon"}@dev.local`,
    role: devRole || "VIEWER"
  };
}

export function registerFinanceRoutes(
  app: FastifyInstance,
  _pool: Pool,
  auth: AuthMiddleware
) {
  app.get(
    "/api/v1/finance/summary",
    { preHandler: [auth.requireAuth] },
    async (request, reply) => {
      const user = toSessionUser(request);
      try {
        const query = (request.query ?? {}) as { tournamentId?: string };
        const summary = financeService.getFinanceSummary(user, query.tournamentId);
        return { ok: true, data: { summary } };
      } catch (err) {
        return reply.status(403).send({ ok: false, error: (err as Error).message });
      }
    }
  );

  app.get(
    "/api/v1/finance/entries",
    { preHandler: [auth.requireAuth] },
    async (request, reply) => {
      const user = toSessionUser(request);
      try {
        const query = (request.query ?? {}) as { tournamentId?: string };
        const entries = financeService.listFinanceEntries(user, query.tournamentId);
        return { ok: true, data: { entries } };
      } catch (err) {
        return reply.status(403).send({ ok: false, error: (err as Error).message });
      }
    }
  );

  app.post(
    "/api/v1/finance/entries",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      const user = toSessionUser(request);
      const parseResult = createFinanceEntrySchema.safeParse(request.body);
      if (!parseResult.success) {
        return reply.status(400).send({
          ok: false,
          error: "Invalid request payload",
          details: parseResult.error.flatten()
        });
      }
      try {
        const entry = financeService.createFinanceEntry(user, parseResult.data);
        return reply.status(201).send({ ok: true, data: { entry } });
      } catch (err) {
        return reply.status(403).send({ ok: false, error: (err as Error).message });
      }
    }
  );

  app.post(
    "/api/v1/finance/entries/:id/review",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      const user = toSessionUser(request);
      const params = request.params as { id: string };
      const parseResult = reviewFinanceEntrySchema.safeParse(request.body);
      if (!parseResult.success) {
        return reply.status(400).send({
          ok: false,
          error: "Invalid review payload",
          details: parseResult.error.flatten()
        });
      }
      try {
        const entry = financeService.reviewFinanceEntry(params.id, user, parseResult.data);
        return reply.status(200).send({ ok: true, data: { entry } });
      } catch (err) {
        return reply.status(403).send({ ok: false, error: (err as Error).message });
      }
    }
  );

  app.get("/api/v1/sponsors", async (request) => {
    const user = toSessionUser(request);
    const query = (request.query ?? {}) as { includePending?: string };
    const includePending =
      query.includePending === "true" && (isSuperAdmin(user) || user.role === "ADMIN");
    const sponsors = sponsorsDonationsService.listSponsors(includePending);
    return { ok: true, data: { sponsors } };
  });

  app.post(
    "/api/v1/sponsors",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      const user = toSessionUser(request);
      const parseResult = createSponsorSchema.safeParse(request.body);
      if (!parseResult.success) {
        return reply.status(400).send({
          ok: false,
          error: "Invalid sponsor payload",
          details: parseResult.error.flatten()
        });
      }
      try {
        const sponsor = sponsorsDonationsService.createSponsor(user, parseResult.data);
        return reply.status(201).send({ ok: true, data: { sponsor } });
      } catch (err) {
        return reply.status(403).send({ ok: false, error: (err as Error).message });
      }
    }
  );

  app.put(
    "/api/v1/sponsors/:id",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      const user = toSessionUser(request);
      const params = request.params as { id: string };
      const parseResult = updateSponsorSchema.safeParse(request.body);
      if (!parseResult.success) {
        return reply.status(400).send({
          ok: false,
          error: "Invalid sponsor update payload",
          details: parseResult.error.flatten()
        });
      }
      try {
        const sponsor = sponsorsDonationsService.updateSponsor(params.id, user, parseResult.data);
        return reply.status(200).send({ ok: true, data: { sponsor } });
      } catch (err) {
        return reply.status(403).send({ ok: false, error: (err as Error).message });
      }
    }
  );

  app.get("/api/v1/donations", async (request) => {
    const user = toSessionUser(request);
    const query = (request.query ?? {}) as { includePending?: string };
    const includePending =
      query.includePending === "true" && (isSuperAdmin(user) || user.role === "ADMIN");
    const donations = sponsorsDonationsService.listDonations(includePending);
    return { ok: true, data: { donations } };
  });

  app.post("/api/v1/donations", async (request, reply) => {
    const user = toSessionUser(request);
    const parseResult = createDonationSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        ok: false,
        error: "Invalid donation payload",
        details: parseResult.error.flatten()
      });
    }
    try {
      const donation = sponsorsDonationsService.createDonation(user, parseResult.data);
      return reply.status(201).send({ ok: true, data: { donation } });
    } catch (err) {
      return reply.status(400).send({ ok: false, error: (err as Error).message });
    }
  });

  app.post(
    "/api/v1/donations/:id/review",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      const user = toSessionUser(request);
      const params = request.params as { id: string };
      const parseResult = reviewDonationSchema.safeParse(request.body);
      if (!parseResult.success) {
        return reply.status(400).send({
          ok: false,
          error: "Invalid review donation payload",
          details: parseResult.error.flatten()
        });
      }
      try {
        const donation = sponsorsDonationsService.reviewDonation(params.id, user, parseResult.data);
        return reply.status(200).send({ ok: true, data: { donation } });
      } catch (err) {
        return reply.status(403).send({ ok: false, error: (err as Error).message });
      }
    }
  );
}
