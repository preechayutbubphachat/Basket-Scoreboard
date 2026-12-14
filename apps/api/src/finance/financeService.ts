import { randomUUID } from "node:crypto";
import type {
  CreateDonationInput,
  CreateFinanceEntryInput,
  CreateSponsorInput,
  DonationStatus,
  FinanceCategory,
  FinanceEntryStatus,
  FinanceEntryType,
  ReviewDonationInput,
  ReviewFinanceEntryInput,
  SponsorEmblemTheme,
  SponsorStatus,
  SponsorTier,
  UpdateSponsorInput
} from "@basket-scoreboard/api-contracts";
import { hasActiveModuleGrant } from "../auth/permissionRequestService.js";

export type FinanceActor = {
  id: string;
  email?: string | undefined;
  role: string;
};

export type FinanceEntry = {
  id: string;
  tournamentId?: string | undefined;
  type: FinanceEntryType;
  category: FinanceCategory;
  amount: number;
  description: string;
  referenceSlipUrl?: string | undefined;
  note?: string | undefined;
  status: FinanceEntryStatus;
  createdByUserId: string;
  createdByName: string;
  createdAt: string;
  approvedByUserId?: string | undefined;
  approvedByName?: string | undefined;
  approvedAt?: string | undefined;
  reviewNote?: string | undefined;
};

export type FinanceSummary = {
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  entryCount: number;
  breakdownByCategory: Record<FinanceCategory, number>;
};

export type SponsorItem = {
  id: string;
  code: string;
  shortNameTh: string;
  shortNameEn: string;
  fullNameTh: string;
  fullNameEn: string;
  categoryTh: string;
  categoryEn: string;
  descTh: string;
  descEn: string;
  perkTh?: string | undefined;
  perkEn?: string | undefined;
  tier: SponsorTier;
  icon: string;
  logoUrl?: string | undefined;
  websiteUrl?: string | undefined;
  emblemTheme: SponsorEmblemTheme;
  status: SponsorStatus;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type DonationItem = {
  id: string;
  tournamentId?: string | undefined;
  donorNameTh: string;
  donorNameEn?: string | undefined;
  amount: number;
  purposeTh: string;
  purposeEn?: string | undefined;
  messageTh?: string | undefined;
  messageEn?: string | undefined;
  slipUrl?: string | undefined;
  status: DonationStatus;
  createdByUserId: string;
  createdByName: string;
  approvedByUserId?: string | undefined;
  approvedByName?: string | undefined;
  approvedAt?: string | undefined;
  reviewNote?: string | undefined;
  createdAt: string;
};

export function isSuperAdmin(user?: FinanceActor | null): boolean {
  return user?.role === "SUPER_ADMIN";
}

class FinanceService {
  private entries = new Map<string, FinanceEntry>();

  constructor() {
    this.seedDefaultEntries();
  }

  seedDefaultEntries() {
    const seed: Array<Omit<FinanceEntry, "id" | "createdAt">> = [
      {
        type: "INCOME",
        category: "TEAM_FEE",
        amount: 12000,
        description: "ค่าสมัครทีม U18 จำนวน 4 ทีมแรก (สลิปโอนเข้าบัญชีทางการ)",
        status: "APPROVED",
        createdByUserId: "00000000-0000-4000-8000-0000000000a8",
        createdByName: "Pilot Super Admin",
        approvedByUserId: "00000000-0000-4000-8000-0000000000a8",
        approvedByName: "Pilot Super Admin",
        approvedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        reviewNote: "ตรวจสอบสลิปตรงกับ Statement ธนาคาร"
      },
      {
        type: "INCOME",
        category: "SPONSOR_FUND",
        amount: 25000,
        description: "เงินสนับสนุนจากร้านฮูปส์ คอร์เนอร์ สปอร์ตช็อป (งวดที่ 1)",
        status: "APPROVED",
        createdByUserId: "00000000-0000-4000-8000-0000000000a8",
        createdByName: "Pilot Super Admin",
        approvedByUserId: "00000000-0000-4000-8000-0000000000a8",
        approvedByName: "Pilot Super Admin",
        approvedAt: new Date(Date.now() - 86400000).toISOString(),
        reviewNote: "เงินสนับสนุนทัวร์นาเมนต์หลัก"
      },
      {
        type: "EXPENSE",
        category: "VENUE_RENTAL",
        amount: 14000,
        description: "มัดจำค่าเช่าสนามโรงยิมเนเซียม FIBA Arena (สนาม 1 & สนาม 2)",
        status: "APPROVED",
        createdByUserId: "00000000-0000-4000-8000-0000000000a8",
        createdByName: "Pilot Super Admin",
        approvedByUserId: "00000000-0000-4000-8000-0000000000a8",
        approvedByName: "Pilot Super Admin",
        approvedAt: new Date(Date.now() - 86400000).toISOString(),
        reviewNote: "ใบเสร็จค่าสนามเรียบร้อย"
      },
      {
        type: "EXPENSE",
        category: "EQUIPMENT",
        amount: 3500,
        description: "ลูกบาสเกตบอลแข่งขันมาตรฐาน Molten BG4500 (3 ลูก)",
        status: "APPROVED",
        createdByUserId: "00000000-0000-4000-8000-0000000000a8",
        createdByName: "Pilot Super Admin",
        approvedByUserId: "00000000-0000-4000-8000-0000000000a8",
        approvedByName: "Pilot Super Admin",
        approvedAt: new Date(Date.now() - 43200000).toISOString(),
        reviewNote: "ของมาส่งถึงโต๊ะอำนวยการแล้ว"
      }
    ];

    seed.forEach((item, index) => {
      const id = `fin-${index + 1}`;
      this.entries.set(id, {
        id,
        ...item,
        createdAt: new Date(Date.now() - (seed.length - index) * 3600000 * 12).toISOString()
      });
    });
  }

  _resetForTesting() {
    this.entries.clear();
  }

  assertFinancePermission(user: FinanceActor) {
    if (isSuperAdmin(user)) return;
    if (user.role === "ADMIN" && hasActiveModuleGrant(user.id, "finance.manage")) {
      return;
    }
    throw new Error("Unauthorized: module finance.manage permission required");
  }

  createFinanceEntry(user: FinanceActor, input: CreateFinanceEntryInput): FinanceEntry {
    this.assertFinancePermission(user);
    const id = randomUUID();
    const nowIso = new Date().toISOString();
    const isSuper = isSuperAdmin(user);

    const entry: FinanceEntry = {
      id,
      tournamentId: input.tournamentId,
      type: input.type,
      category: input.category,
      amount: input.amount,
      description: input.description,
      referenceSlipUrl: input.referenceSlipUrl,
      note: input.note,
      status: isSuper ? "APPROVED" : "RECORDED",
      createdByUserId: user.id,
      createdByName: user.email || user.id,
      createdAt: nowIso,
      approvedByUserId: isSuper ? user.id : undefined,
      approvedByName: isSuper ? user.email || user.id : undefined,
      approvedAt: isSuper ? nowIso : undefined,
      reviewNote: isSuper ? "Auto-approved by Super Admin" : undefined
    };

    this.entries.set(id, entry);
    return entry;
  }

  listFinanceEntries(user: FinanceActor, tournamentId?: string): FinanceEntry[] {
    this.assertFinancePermission(user);
    const all = Array.from(this.entries.values());
    const filtered = tournamentId
      ? all.filter((e) => !e.tournamentId || e.tournamentId === tournamentId)
      : all;
    return filtered.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  getFinanceSummary(user?: FinanceActor | null, tournamentId?: string): FinanceSummary {
    if (user) {
      this.assertFinancePermission(user);
    }
    const all = Array.from(this.entries.values());
    const filtered = tournamentId
      ? all.filter((e) => !e.tournamentId || e.tournamentId === tournamentId)
      : all;

    let totalIncome = 0;
    let totalExpense = 0;
    const breakdownByCategory: Record<FinanceCategory, number> = {
      TEAM_FEE: 0,
      SPONSOR_FUND: 0,
      DONATION: 0,
      VENUE_RENTAL: 0,
      REFEREE_PAY: 0,
      EQUIPMENT: 0,
      OTHER: 0
    };

    for (const entry of filtered) {
      if (entry.status === "REJECTED") continue;
      if (entry.type === "INCOME") {
        totalIncome += entry.amount;
      } else {
        totalExpense += entry.amount;
      }
      breakdownByCategory[entry.category] =
        (breakdownByCategory[entry.category] || 0) + entry.amount;
    }

    return {
      totalIncome,
      totalExpense,
      netBalance: totalIncome - totalExpense,
      entryCount: filtered.length,
      breakdownByCategory
    };
  }

  reviewFinanceEntry(
    id: string,
    superAdminUser: FinanceActor,
    review: ReviewFinanceEntryInput
  ): FinanceEntry {
    if (!isSuperAdmin(superAdminUser)) {
      throw new Error("Unauthorized: Only Super Admin can review finance entries");
    }
    const entry = this.entries.get(id);
    if (!entry) {
      throw new Error(`Finance entry not found: ${id}`);
    }
    entry.status = review.action === "APPROVE" ? "APPROVED" : "REJECTED";
    entry.approvedByUserId = superAdminUser.id;
    entry.approvedByName = superAdminUser.email || superAdminUser.id;
    entry.approvedAt = new Date().toISOString();
    if (review.note) {
      entry.reviewNote = review.note;
    }
    return entry;
  }
}

class SponsorsDonationsService {
  private sponsors = new Map<string, SponsorItem>();
  private donations = new Map<string, DonationItem>();

  constructor() {
    this.seedDefaults();
  }

  seedDefaults() {
    const defaultSponsors: Array<Omit<SponsorItem, "id" | "createdAt" | "updatedAt">> = [
      {
        code: "HC",
        shortNameTh: "ร้านฮูปส์ สปอร์ตช็อป",
        shortNameEn: "Hoops Corner Shop",
        fullNameTh: "ร้านฮูปส์ คอร์เนอร์ สปอร์ตช็อป",
        fullNameEn: "Hoops Corner Sport & Jersey Shop",
        categoryTh: "ร้านอุปกรณ์กีฬาและสกรีนชุดแข่ง",
        categoryEn: "Basketball Gear & Jerseys",
        descTh: "สนับสนุนลูกบาสเกตบอล เสื้อกั๊กซ้อม และชุดกรรมการ",
        descEn: "Supports match basketballs and referee uniforms",
        perkTh: "ส่วนลด 15% สำหรับนักกีฬาในงาน",
        perkEn: "15% discount for tournament players",
        tier: "PLATINUM",
        icon: "🏀",
        emblemTheme: "emblem-amber",
        status: "ACTIVE",
        displayOrder: 1
      },
      {
        code: "DD",
        shortNameTh: "ดริป แอนด์ ดังก์ คาเฟ่",
        shortNameEn: "Drip & Dunk Cafe",
        fullNameTh: "ดริป แอนด์ ดังก์ สเปเชียลตี้ คาเฟ่",
        fullNameEn: "Drip & Dunk Specialty Coffee",
        categoryTh: "คาเฟ่เครื่องดื่มและของว่างเพื่อสุขภาพ",
        categoryEn: "Specialty Coffee & Healthy Refreshments",
        descTh: "สนับสนุนเครื่องดื่มเกลือแร่และกาแฟสำหรับทีมงาน",
        descEn: "Supports electrolytes and coffee for the referee crew",
        perkTh: "แถมฟรีเครื่องดื่มชูกำลังเมื่อซื้อครบ 2 แก้ว",
        perkEn: "Free hydration booster with 2 drinks",
        tier: "GOLD",
        icon: "☕",
        emblemTheme: "emblem-green",
        status: "ACTIVE",
        displayOrder: 2
      }
    ];

    defaultSponsors.forEach((s, idx) => {
      const id = `sponsor-${idx + 1}`;
      const now = new Date().toISOString();
      this.sponsors.set(id, {
        id,
        ...s,
        createdAt: now,
        updatedAt: now
      });
    });

    const defaultDonations: Array<Omit<DonationItem, "id" | "createdAt">> = [
      {
        donorNameTh: "คุณสมชาย & ชมรมอาวุโสบาสเกตบอล",
        donorNameEn: "Somchai & Senior Basketball Club",
        amount: 10000,
        purposeTh: "สมทบทุนจัดหาถ้วยรางวัลและเหรียญเกียรติยศเยาวชน",
        purposeEn: "Youth trophy & medals fund",
        messageTh: "ขอส่งเสริมเยาวชนไทยรักการเล่นกีฬา",
        status: "APPROVED",
        createdByUserId: "00000000-0000-4000-8000-0000000000a8",
        createdByName: "Pilot Super Admin",
        approvedByUserId: "00000000-0000-4000-8000-0000000000a8",
        approvedByName: "Pilot Super Admin",
        approvedAt: new Date().toISOString(),
        reviewNote: "ยืนยันยอดเงินบริจาคสมทบทุน"
      }
    ];

    defaultDonations.forEach((d, idx) => {
      const id = `don-${idx + 1}`;
      this.donations.set(id, {
        id,
        ...d,
        createdAt: new Date().toISOString()
      });
    });
  }

  _resetForTesting() {
    this.sponsors.clear();
    this.donations.clear();
  }

  assertDonationPermission(user: FinanceActor) {
    if (isSuperAdmin(user)) return;
    if (user.role === "ADMIN" && hasActiveModuleGrant(user.id, "donation.manage")) {
      return;
    }
    throw new Error("Unauthorized: module donation.manage permission required");
  }

  listSponsors(includePending = false): SponsorItem[] {
    const all = Array.from(this.sponsors.values());
    const filtered = includePending ? all : all.filter((s) => s.status === "ACTIVE");
    return filtered.sort((a, b) => a.displayOrder - b.displayOrder);
  }

  createSponsor(user: FinanceActor, input: CreateSponsorInput): SponsorItem {
    this.assertDonationPermission(user);
    const id = randomUUID();
    const nowIso = new Date().toISOString();
    const isSuper = isSuperAdmin(user);
    const item: SponsorItem = {
      id,
      ...input,
      status: isSuper ? "ACTIVE" : "PENDING_APPROVAL",
      createdAt: nowIso,
      updatedAt: nowIso
    };
    this.sponsors.set(id, item);
    return item;
  }

  updateSponsor(id: string, user: FinanceActor, input: UpdateSponsorInput): SponsorItem {
    this.assertDonationPermission(user);
    const existing = this.sponsors.get(id);
    if (!existing) {
      throw new Error(`Sponsor not found: ${id}`);
    }
    const cleanedInput: Partial<SponsorItem> = {};
    for (const [key, val] of Object.entries(input)) {
      if (val !== undefined) {
        (cleanedInput as Record<string, unknown>)[key] = val;
      }
    }
    const updated: SponsorItem = {
      ...existing,
      ...cleanedInput,
      updatedAt: new Date().toISOString()
    };
    this.sponsors.set(id, updated);
    return updated;
  }

  listDonations(includePending = false): DonationItem[] {
    const all = Array.from(this.donations.values());
    const filtered = includePending ? all : all.filter((d) => d.status === "APPROVED");
    return filtered.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  createDonation(user: FinanceActor, input: CreateDonationInput): DonationItem {
    const id = randomUUID();
    const nowIso = new Date().toISOString();
    const isSuper = isSuperAdmin(user);
    const donation: DonationItem = {
      id,
      tournamentId: input.tournamentId,
      donorNameTh: input.donorNameTh,
      donorNameEn: input.donorNameEn,
      amount: input.amount,
      purposeTh: input.purposeTh,
      purposeEn: input.purposeEn,
      messageTh: input.messageTh,
      messageEn: input.messageEn,
      slipUrl: input.slipUrl,
      status: isSuper ? "APPROVED" : "PENDING_APPROVAL",
      createdByUserId: user.id,
      createdByName: user.email || user.id,
      approvedByUserId: isSuper ? user.id : undefined,
      approvedByName: isSuper ? user.email || user.id : undefined,
      approvedAt: isSuper ? nowIso : undefined,
      reviewNote: isSuper ? "Auto-approved by Super Admin" : undefined,
      createdAt: nowIso
    };
    this.donations.set(id, donation);
    return donation;
  }

  reviewDonation(
    id: string,
    superAdminUser: FinanceActor,
    review: ReviewDonationInput
  ): DonationItem {
    if (!isSuperAdmin(superAdminUser)) {
      throw new Error("Unauthorized: Only Super Admin can review donations");
    }
    const item = this.donations.get(id);
    if (!item) {
      throw new Error(`Donation entry not found: ${id}`);
    }
    item.status = review.action === "APPROVE" ? "APPROVED" : "REJECTED";
    item.approvedByUserId = superAdminUser.id;
    item.approvedByName = superAdminUser.email || superAdminUser.id;
    item.approvedAt = new Date().toISOString();
    if (review.note) {
      item.reviewNote = review.note;
    }
    return item;
  }
}

export const financeService = new FinanceService();
export const sponsorsDonationsService = new SponsorsDonationsService();
