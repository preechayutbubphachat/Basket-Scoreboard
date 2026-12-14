import { randomUUID } from "node:crypto";
import type {
  AuthenticatedUser,
  PermissionRequest,
  PermissionRequestStatus,
  RestrictedModuleCode
} from "@basket-scoreboard/api-contracts";

const permissionRequestsStore = new Map<string, PermissionRequest>();

export function clearPermissionRequestsForTest() {
  permissionRequestsStore.clear();
}

export async function createPermissionRequest(input: {
  requesterUserId: string;
  requesterName?: string | null;
  requesterEmail?: string | null;
  moduleCode: RestrictedModuleCode;
  reason: string;
  durationHours?: number;
}): Promise<PermissionRequest> {
  const duration = input.durationHours && input.durationHours > 0 ? input.durationHours : 24;
  const requestId = randomUUID();
  const now = new Date().toISOString();

  const record: PermissionRequest = {
    requestId,
    requesterUserId: input.requesterUserId,
    requesterName: input.requesterName ?? null,
    requesterEmail: input.requesterEmail ?? null,
    moduleCode: input.moduleCode,
    reason: input.reason.trim(),
    durationHours: duration,
    status: "PENDING",
    createdAt: now,
    reviewedByUserId: null,
    reviewedByName: null,
    reviewedAt: null,
    reviewNote: null,
    grantedAt: null,
    expiresAt: null
  };

  permissionRequestsStore.set(requestId, record);
  return record;
}

export async function listPermissionRequests(filter?: {
  status?: PermissionRequestStatus | string;
  requesterUserId?: string;
  moduleCode?: RestrictedModuleCode | string;
}): Promise<PermissionRequest[]> {
  const all = Array.from(permissionRequestsStore.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return all.filter((r) => {
    if (filter?.status && r.status !== filter.status) return false;
    if (filter?.requesterUserId && r.requesterUserId !== filter.requesterUserId) return false;
    if (filter?.moduleCode && r.moduleCode !== filter.moduleCode) return false;
    return true;
  });
}

export async function reviewPermissionRequest(input: {
  requestId: string;
  reviewerUser: AuthenticatedUser;
  status: "APPROVED" | "REJECTED";
  durationHours?: number | undefined;
  note?: string | undefined;
}): Promise<PermissionRequest> {
  if (input.reviewerUser.role !== "SUPER_ADMIN") {
    throw new Error("Only Super Admin can review permission requests");
  }

  const existing = permissionRequestsStore.get(input.requestId);
  if (!existing) {
    throw new Error("Permission request not found");
  }

  const now = new Date();
  const reviewedAt = now.toISOString();
  const duration = input.durationHours ?? existing.durationHours;
  let expiresAt: string | null = null;
  let grantedAt: string | null = null;

  if (input.status === "APPROVED") {
    grantedAt = reviewedAt;
    expiresAt = new Date(now.getTime() + duration * 3600 * 1000).toISOString();
  }

  const updated: PermissionRequest = {
    ...existing,
    status: input.status,
    reviewedByUserId: input.reviewerUser.userId,
    reviewedByName: input.reviewerUser.displayName ?? "Super Admin",
    reviewedAt,
    reviewNote: input.note ? input.note.trim() : null,
    grantedAt,
    expiresAt
  };

  permissionRequestsStore.set(input.requestId, updated);
  return updated;
}

export function hasActiveModuleGrant(
  userId: string,
  moduleCode: RestrictedModuleCode,
  atDate: Date = new Date()
): boolean {
  for (const req of permissionRequestsStore.values()) {
    if (
      req.requesterUserId === userId &&
      req.moduleCode === moduleCode &&
      req.status === "APPROVED" &&
      req.expiresAt
    ) {
      const expiresTime = new Date(req.expiresAt).getTime();
      if (atDate.getTime() < expiresTime) {
        return true;
      }
    }
  }
  return false;
}

export function resetPermissionRequestsStoreForTesting() {
  permissionRequestsStore.clear();
}

export const permissionRequestService = {
  createPermissionRequest,
  listPermissionRequests,
  reviewPermissionRequest,
  hasActiveModuleGrant,
  _resetForTesting: resetPermissionRequestsStoreForTesting
};
