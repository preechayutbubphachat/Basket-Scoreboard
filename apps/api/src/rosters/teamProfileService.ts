export type TeamProfileItem = {
  id: string;
  name: string;
  shortCode: string;
  logoUrl?: string | undefined;
  coachName?: string | undefined;
  primaryColor?: string | undefined;
  secondaryColor?: string | undefined;
  updatedAt: string;
};

class TeamProfileService {
  private profiles = new Map<string, TeamProfileItem>();

  constructor() {
    this.seedDefaults();
  }

  seedDefaults() {
    const defaults: TeamProfileItem[] = [
      {
        id: "team-home-dragons",
        name: "สยาม ดรากอนส์ (Siam Dragons)",
        shortCode: "SDG",
        logoUrl:
          "https://images.unsplash.com/photo-1546519638-68e109498ffc?w=128&auto=format&fit=crop&q=80",
        coachName: "โค้ชเอกภพ สยามมั่นคง",
        primaryColor: "#ef4444",
        secondaryColor: "#fbbf24",
        updatedAt: new Date().toISOString()
      },
      {
        id: "team-away-tigers",
        name: "พยัคฆ์ บูรพา (Eastern Tigers)",
        shortCode: "ETG",
        logoUrl:
          "https://images.unsplash.com/photo-1519766304817-4f37bda74a29?w=128&auto=format&fit=crop&q=80",
        coachName: "โค้ชธนกร วงศ์พยัคฆ์",
        primaryColor: "#3b82f6",
        secondaryColor: "#10b981",
        updatedAt: new Date().toISOString()
      }
    ];
    defaults.forEach((t) => this.profiles.set(t.id, t));
  }

  _resetForTesting() {
    this.profiles.clear();
    this.seedDefaults();
  }

  getProfile(teamId: string): TeamProfileItem | null {
    return this.profiles.get(teamId) || null;
  }

  listProfiles(): TeamProfileItem[] {
    return Array.from(this.profiles.values());
  }

  getOrCreateProfile(teamId: string, initial?: Partial<TeamProfileItem>): TeamProfileItem {
    const existing = this.profiles.get(teamId);
    if (existing) return existing;
    const profile: TeamProfileItem = {
      id: teamId,
      name: initial?.name || `Team ${teamId}`,
      shortCode: initial?.shortCode || "TM",
      logoUrl: initial?.logoUrl,
      coachName: initial?.coachName,
      primaryColor: initial?.primaryColor,
      secondaryColor: initial?.secondaryColor,
      updatedAt: new Date().toISOString()
    };
    this.profiles.set(teamId, profile);
    return profile;
  }

  updateProfile(teamId: string, input: Partial<TeamProfileItem>): TeamProfileItem {
    const current = this.getOrCreateProfile(teamId);
    const updated: TeamProfileItem = {
      ...current,
      name: input.name ?? current.name,
      shortCode: input.shortCode ?? current.shortCode,
      logoUrl: input.logoUrl !== undefined ? input.logoUrl : current.logoUrl,
      coachName: input.coachName !== undefined ? input.coachName : current.coachName,
      primaryColor: input.primaryColor !== undefined ? input.primaryColor : current.primaryColor,
      secondaryColor:
        input.secondaryColor !== undefined ? input.secondaryColor : current.secondaryColor,
      updatedAt: new Date().toISOString()
    };
    this.profiles.set(teamId, updated);
    return updated;
  }
}

export const teamProfileService = new TeamProfileService();
