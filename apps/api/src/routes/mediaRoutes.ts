import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { reasonCodes } from "@basket-scoreboard/api-contracts";
import { apiError } from "../errors/apiErrors.js";

export const MEDIA_SCOPES = ["team-logo", "tournament-logo", "profile"] as const;
export const MEDIA_PRESETS = ["xs", "sm", "md", "lg"] as const;
export const MEDIA_URL_REGEX =
  /^\/api\/v1\/media\/(team-logo|tournament-logo|profile)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/(xs|sm|md|lg)\.(webp|png|jpg)$/i;

const DATA_URI_REGEX = /^data:image\/(webp|png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/;
const MAX_VARIANT_BYTES = 8 * 1024 * 1024;

const variantDataUriSchema = z.string().max(11_184_900).refine((value) => {
  const match = DATA_URI_REGEX.exec(value);
  return Boolean(match && Buffer.byteLength(match[2]!, "base64") <= MAX_VARIANT_BYTES);
}, "Variant must be a valid WebP, PNG, or JPEG data URI");

export const mediaUploadInputSchema = z.object({
  scope: z.enum(MEDIA_SCOPES),
  variants: z.object({
    xs: variantDataUriSchema.optional(),
    sm: variantDataUriSchema.optional(),
    md: variantDataUriSchema.optional(),
    lg: variantDataUriSchema.optional()
  }).refine((v) => Boolean(v.lg || v.md || v.sm || v.xs), "At least one image variant is required")
}).strict();

const FILENAME_REGEX = /^(xs|sm|md|lg)\.(webp|png|jpg)$/;
const CONTENT_TYPES: Record<string, string> = {
  webp: "image/webp",
  png: "image/png",
  jpg: "image/jpeg"
};

export function resolveMediaStorageDir() {
  return path.resolve(process.env.MEDIA_STORAGE_DIR || path.join(process.cwd(), "data", "media"));
}

export function registerMediaRoutes(
  app: FastifyInstance,
  auth: {
    requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
    requireCsrf: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
  }
) {
  const mediaRootDir = resolveMediaStorageDir();

  app.post(
    "/api/v1/media/upload",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      const parsed = mediaUploadInputSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send(apiError(reasonCodes.VALIDATION_ERROR, "Invalid media upload payload"));
      }
      const { scope, variants } = parsed.data;
      const mediaId = randomUUID();
      const targetDir = path.join(mediaRootDir, scope, mediaId);
      await mkdir(targetDir, { recursive: true });

      const storedVariants: Partial<Record<(typeof MEDIA_PRESETS)[number], string>> = {};
      for (const preset of MEDIA_PRESETS) {
        const dataUri = variants[preset];
        if (!dataUri) continue;
        const match = DATA_URI_REGEX.exec(dataUri);
        if (!match) continue;
        const ext = match[1] === "jpeg" ? "jpg" : match[1]!;
        const fileName = `${preset}.${ext}`;
        const buffer = Buffer.from(match[2]!, "base64");
        await writeFile(path.join(targetDir, fileName), buffer);
        storedVariants[preset] = `/api/v1/media/${scope}/${mediaId}/${fileName}`;
      }

      const primaryUrl = storedVariants.lg ?? storedVariants.md ?? storedVariants.sm ?? storedVariants.xs ?? "";
      return reply.status(201).send({
        ok: true,
        data: {
          mediaId,
          url: primaryUrl,
          variants: storedVariants
        }
      });
    }
  );

  app.get<{ Params: { scope: string; mediaId: string; filename: string } }>(
    "/api/v1/media/:scope/:mediaId/:filename",
    { config: { publicRoute: true, authRequired: false, csrfRequired: false } },
    async (request, reply) => {
      const scope = z.enum(MEDIA_SCOPES).safeParse(request.params.scope);
      const mediaId = z.string().uuid().safeParse(request.params.mediaId);
      const filename = z.string().regex(FILENAME_REGEX).safeParse(request.params.filename);
      if (!scope.success || !mediaId.success || !filename.success) {
        return reply.status(400).send(apiError(reasonCodes.VALIDATION_ERROR, "Invalid media path"));
      }
      const filePath = path.join(mediaRootDir, scope.data, mediaId.data, filename.data);
      try {
        const content = await readFile(filePath);
        const ext = filename.data.split(".").pop() ?? "webp";
        return reply
          .header("Content-Type", CONTENT_TYPES[ext] ?? "application/octet-stream")
          .header("Cache-Control", "public, max-age=31536000, immutable")
          .send(content);
      } catch {
        return reply.status(404).send(apiError(reasonCodes.VALIDATION_ERROR, "Media file not found"));
      }
    }
  );
}
