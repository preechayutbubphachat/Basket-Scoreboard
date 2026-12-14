export type AthleteMatchRecord = {
  matchId: string;
  opponentName: string;
  score: string;
  points: number;
  fouls: number;
  result: "WIN" | "LOSS";
};

export type AthleteProfile = {
  playerId: string;
  userId: string;
  teamId: string;
  teamName: string;
  teamShortCode: string;
  fullName: string;
  jerseyNumber: string;
  position: string;
  heightCm: number;
  weightKg: number;
  isCaptain: boolean;
  stats: {
    gamesPlayed: number;
    totalPoints: number;
    ppg: number;
    fouls: number;
    rebounds: number;
    assists: number;
  };
  recentMatches: AthleteMatchRecord[];
};

const TEAM_INVITES: Record<string, { code: string; teamId: string; teamName: string; teamShortCode: string }> = {
  "DRAGON-2026": {
    code: "DRAGON-2026",
    teamId: "team-dragons",
    teamName: "สยาม ดรากอนส์ (Siam Dragons)",
    teamShortCode: "SDG"
  },
  "TIGER-2026": {
    code: "TIGER-2026",
    teamId: "team-tigers",
    teamName: "อีสเทิร์น ไทเกอร์ส (Eastern Tigers)",
    teamShortCode: "ETG"
  }
};

const athleteDatabase: Record<string, AthleteProfile> = {
  p1: {
    playerId: "p1",
    userId: "00000000-0000-4000-8000-000000000005",
    teamId: "team-dragons",
    teamName: "สยาม ดรากอนส์ (Siam Dragons)",
    teamShortCode: "SDG",
    fullName: "กฤษฎา วงศ์สวัสดิ์",
    jerseyNumber: "7",
    position: "PG",
    heightCm: 185,
    weightKg: 78,
    isCaptain: true,
    stats: {
      gamesPlayed: 12,
      totalPoints: 218,
      ppg: 18.2,
      fouls: 14,
      rebounds: 42,
      assists: 76
    },
    recentMatches: [
      { matchId: "m1", opponentName: "อีสเทิร์น ไทเกอร์ส", score: "88 - 82", points: 24, fouls: 2, result: "WIN" },
      { matchId: "m2", opponentName: "บางกอก บูลส์", score: "79 - 75", points: 19, fouls: 1, result: "WIN" },
      { matchId: "m3", opponentName: "เชียงใหม่ แร็พเตอร์ส", score: "70 - 74", points: 16, fouls: 3, result: "LOSS" }
    ]
  },
  a1: {
    playerId: "a1",
    userId: "00000000-0000-4000-8000-000000000006",
    teamId: "team-tigers",
    teamName: "อีสเทิร์น ไทเกอร์ส (Eastern Tigers)",
    teamShortCode: "ETG",
    fullName: "ชาญชัย มีสุข",
    jerseyNumber: "3",
    position: "PG",
    heightCm: 182,
    weightKg: 75,
    isCaptain: false,
    stats: {
      gamesPlayed: 11,
      totalPoints: 176,
      ppg: 16.0,
      fouls: 12,
      rebounds: 31,
      assists: 68
    },
    recentMatches: [
      { matchId: "m1", opponentName: "สยาม ดรากอนส์", score: "82 - 88", points: 18, fouls: 2, result: "LOSS" }
    ]
  }
};

export function getAthleteProfile(playerIdOrUserId: string): AthleteProfile {
  if (athleteDatabase[playerIdOrUserId]) {
    return { ...athleteDatabase[playerIdOrUserId]! };
  }
  const byUser = Object.values(athleteDatabase).find((p) => p.userId === playerIdOrUserId);
  if (byUser) {
    return { ...byUser };
  }
  return { ...athleteDatabase.p1! };
}

export function getAthleteRecentMatches(playerId: string): AthleteMatchRecord[] {
  const profile = getAthleteProfile(playerId);
  return profile?.recentMatches ? [...profile.recentMatches] : [];
}

export function joinTeamWithInviteCode(playerId: string, inviteCode: string) {
  const invite = TEAM_INVITES[inviteCode.trim().toUpperCase()];
  if (!invite) {
    return { success: false as const, message: "รหัสคำเชิญไม่ถูกต้องหรือหมดอายุแล้ว" };
  }
  const current = getAthleteProfile(playerId);
  current.teamId = invite.teamId;
  current.teamName = invite.teamName;
  current.teamShortCode = invite.teamShortCode;
  athleteDatabase[playerId] = current;
  return {
    success: true as const,
    message: `เข้าร่วมทีม ${invite.teamName} สำเร็จ!`,
    teamId: invite.teamId,
    teamName: invite.teamName
  };
}
