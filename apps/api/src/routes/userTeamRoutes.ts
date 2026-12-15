import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Pool, RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { reasonCodes } from "@basket-scoreboard/api-contracts";
import type { AuthenticatedUser } from "../auth/sessionAuth.js";
import { apiError } from "../errors/apiErrors.js";
import { sponsorsDonationsService } from "../finance/financeService.js";
import { getSwrCached } from "../lib/swrCache.js";

const profileImageSchema = z
  .string()
  .min(20)
  .max(3_000_000)
  .refine(
    (value) => /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value),
    "Profile image must be a PNG, JPEG, or WebP data URL"
  );

const updateUserProfileSchema = z
  .object({
    displayName: z.string().trim().min(1).max(160)
  })
  .strict();

const updateTeamProfileSchema = z
  .object({
    name: z.string().trim().min(1).max(160).optional(),
    shortName: z.string().trim().max(40).nullable().optional(),
    primaryColor: z.string().trim().max(32).nullable().optional(),
    secondaryColor: z.string().trim().max(32).nullable().optional(),
    logoUrl: z.string().trim().max(500).nullable().optional()
  })
  .strict();

const DEFAULT_DONOR_GOAL_AMOUNT = 100_000;

export function registerUserTeamRoutes(
  app: FastifyInstance,
  pool: Pool,
  auth: {
    requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
    requireCsrf: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
  }
) {
  // Public sanitized Sponsors read (no auth required, never exposes private fields)
  app.get(
    "/api/v1/public/sponsors",
    {
      config: { authRequired: false, csrfRequired: false, publicRoute: true }
    },
    async (_request, reply) => {
      const sponsors = await getSwrCached(
        "public:sponsors",
        async () =>
          sponsorsDonationsService.listSponsors(false).map((s) => ({
            id: s.id,
            code: s.code,
            shortNameTh: s.shortNameTh,
            shortNameEn: s.shortNameEn,
            fullNameTh: s.fullNameTh,
            fullNameEn: s.fullNameEn,
            categoryTh: s.categoryTh,
            categoryEn: s.categoryEn,
            descTh: s.descTh,
            descEn: s.descEn,
            perkTh: s.perkTh ?? null,
            perkEn: s.perkEn ?? null,
            tier: s.tier,
            icon: s.icon,
            logoUrl: s.logoUrl ?? null,
            websiteUrl: s.websiteUrl ?? null,
            emblemTheme: s.emblemTheme,
            displayOrder: s.displayOrder
          })),
        { ttlMs: 15_000, staleMaxMs: 60_000, scope: pool }
      );
      reply.header("Cache-Control", "public, max-age=15, stale-while-revalidate=60");
      return {
        ok: true,
        data: { sponsors }
      };
    }
  );

  // Public sanitized Donors read (no auth required, strips slipUrl/createdByUserId/reviewNote)
  app.get(
    "/api/v1/public/donors",
    {
      config: { authRequired: false, csrfRequired: false, publicRoute: true }
    },
    async (_request, reply) => {
      const payload = await getSwrCached(
        "public:donors",
        async () => {
          const approved = sponsorsDonationsService.listDonations(false);
          const donors = approved.map((d) => ({
            id: d.id,
            tournamentId: d.tournamentId ?? null,
            donorNameTh: d.donorNameTh,
            donorNameEn: d.donorNameEn ?? null,
            amount: d.amount,
            purposeTh: d.purposeTh,
            purposeEn: d.purposeEn ?? null,
            messageTh: d.messageTh ?? null,
            messageEn: d.messageEn ?? null,
            createdAt: d.createdAt
          }));
          const totalAmount = donors.reduce((sum, item) => sum + Number(item.amount || 0), 0);
          return {
            donors,
            totalAmount,
            goalAmount: DEFAULT_DONOR_GOAL_AMOUNT
          };
        },
        { ttlMs: 15_000, staleMaxMs: 60_000, scope: pool }
      );
      reply.header("Cache-Control", "public, max-age=15, stale-while-revalidate=60");
      return {
        ok: true,
        data: payload
      };
    }
  );

  // Authenticated User Profile read (companion to userDashboard.ts GET /user/dashboard & PUT /user/profile)
  app.get(
    "/api/v1/user/profile",
    { preHandler: [auth.requireAuth] },
    async (request, reply) => {
      const user = request.user as AuthenticatedUser;
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT user_id, email, display_name, role, status, profile_image, created_at FROM users WHERE user_id = ? LIMIT 1",
        [user.userId]
      );
      const row = rows[0];
      if (!row) {
        return reply.status(404).send(apiError(reasonCodes.VALIDATION_ERROR, "Registered account not found"));
      }
      return {
        ok: true,
        data: {
          profile: {
            userId: String(row.user_id),
            email: row.email ? String(row.email) : null,
            displayName: String(row.display_name ?? ""),
            role: String(row.role),
            status: String(row.status),
            profileImage: row.profile_image ? String(row.profile_image) : null,
            createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? "")
          }
        }
      };
    }
  );

  // Authenticated User Profile PATCH (companion to userDashboard.ts PUT /user/profile)
  app.patch(
    "/api/v1/user/profile",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      const input = updateUserProfileSchema.safeParse(request.body);
      if (!input.success) {
        return reply.status(400).send(apiError(reasonCodes.VALIDATION_ERROR, "Invalid profile name"));
      }
      const user = request.user as AuthenticatedUser;
      const [users] = await pool.query<RowDataPacket[]>(
        "SELECT user_id FROM users WHERE user_id = ? AND status = 'ACTIVE'",
        [user.userId]
      );
      if (!users.length) {
        return reply.status(404).send(apiError(reasonCodes.VALIDATION_ERROR, "Registered account not found"));
      }
      await pool.query("UPDATE users SET display_name = ? WHERE user_id = ?", [
        input.data.displayName,
        user.userId
      ]);
      return { ok: true, data: { displayName: input.data.displayName } };
    }
  );

  // Authenticated User Profile Image POST (companion to userDashboard.ts PUT /user/profile-image)
  app.post(
    "/api/v1/user/profile-image",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      const input = z.object({ image: profileImageSchema.nullable() }).strict().safeParse(request.body);
      if (!input.success) {
        return reply
          .status(400)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "Choose a PNG, JPEG or WebP image up to 2 MB"));
      }
      const user = request.user as AuthenticatedUser;
      const [users] = await pool.query<RowDataPacket[]>(
        "SELECT user_id FROM users WHERE user_id = ? AND status = 'ACTIVE'",
        [user.userId]
      );
      if (!users.length) {
        return reply.status(404).send(apiError(reasonCodes.VALIDATION_ERROR, "Registered account not found"));
      }
      await pool.query("UPDATE users SET profile_image = ? WHERE user_id = ?", [
        input.data.image,
        user.userId
      ]);
      return { ok: true, data: { profileImage: input.data.image } };
    }
  );

  // Team Profile read
  app.get<{ Params: { teamId: string } }>(
    "/api/v1/teams/:teamId/profile",
    { preHandler: [auth.requireAuth] },
    async (request, reply) => {
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT team_id, name, short_name, primary_color, secondary_color, logo_url FROM teams WHERE team_id = ? LIMIT 1",
        [request.params.teamId]
      );
      const row = rows[0];
      if (!row) {
        return reply.status(404).send(apiError(reasonCodes.MATCH_NOT_FOUND, "Team profile not found"));
      }
      return {
        ok: true,
        data: {
          profile: {
            teamId: String(row.team_id),
            name: String(row.name ?? ""),
            shortName: row.short_name ? String(row.short_name) : null,
            primaryColor: row.primary_color ? String(row.primary_color) : null,
            secondaryColor: row.secondary_color ? String(row.secondary_color) : null,
            logoUrl: row.logo_url ? String(row.logo_url) : null
          }
        }
      };
    }
  );

  // Team Profile update (ADMIN / SUPER_ADMIN / COACH)
  app.put<{ Params: { teamId: string } }>(
    "/api/v1/teams/:teamId/profile",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      const user = request.user as AuthenticatedUser;
      if (user.role !== "SUPER_ADMIN" && user.role !== "ADMIN" && user.role !== "COACH") {
        return reply
          .status(403)
          .send(apiError(reasonCodes.FORBIDDEN, "Admin or Coach role is required to update team profile"));
      }
      const parsed = updateTeamProfileSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send(apiError(reasonCodes.VALIDATION_ERROR, "Invalid team profile payload"));
      }
      const [existingRows] = await pool.query<RowDataPacket[]>(
        "SELECT team_id, name, short_name, primary_color, secondary_color, logo_url FROM teams WHERE team_id = ? LIMIT 1",
        [request.params.teamId]
      );
      const existing = existingRows[0];
      if (!existing) {
        return reply.status(404).send(apiError(reasonCodes.MATCH_NOT_FOUND, "Team profile not found"));
      }

      const nextName = parsed.data.name ?? String(existing.name);
      const nextShort = parsed.data.shortName !== undefined ? parsed.data.shortName : (existing.short_name ?? null);
      const nextPrimary = parsed.data.primaryColor !== undefined ? parsed.data.primaryColor : (existing.primary_color ?? null);
      const nextSecondary = parsed.data.secondaryColor !== undefined ? parsed.data.secondaryColor : (existing.secondary_color ?? null);
      const nextLogo = parsed.data.logoUrl !== undefined ? parsed.data.logoUrl : (existing.logo_url ?? null);

      await pool.query(
        "UPDATE teams SET name = ?, short_name = ?, primary_color = ?, secondary_color = ?, logo_url = ? WHERE team_id = ?",
        [nextName, nextShort, nextPrimary, nextSecondary, nextLogo, request.params.teamId]
      );

      return {
        ok: true,
        data: {
          profile: {
            teamId: request.params.teamId,
            name: nextName,
            shortName: nextShort,
            primaryColor: nextPrimary,
            secondaryColor: nextSecondary,
            logoUrl: nextLogo
          }
        }
      };
    }
  );
}
