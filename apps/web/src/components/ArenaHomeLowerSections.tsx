import React, { useEffect, useMemo, useState } from "react";
import {
  ArenaIconBasketball,
  ArenaIconBolt,
  ArenaIconBuilding,
  ArenaIconCalendar,
  ArenaIconChart,
  ArenaIconCheck,
  ArenaIconClock,
  ArenaIconLive,
  ArenaIconSpark,
  ArenaIconTrophy
} from "./ArenaIcons";

type HeroSlide = {
  id: string;
  num: string;
  shortTabTh: string;
  shortTabEn: string;
  theme: "amber" | "green" | "cyan" | "emerald";
  tagTh: string;
  tagEn: string;
  titleTh: string;
  titleEn: string;
  descTh: string;
  descEn: string;
  primaryCtaTh: string;
  primaryCtaEn: string;
  primaryHref: string;
  imageUrl: string;
  imageAltTh: string;
  imageAltEn: string;
  imageBadgeTh: string;
  imageBadgeEn: string;
};

const HERO_SLIDES: readonly HeroSlide[] = [
  {
    id: "arena-2026",
    num: "1",
    shortTabTh: "1. ผู้สนับสนุน & ร้านค้า",
    shortTabEn: "1. Sponsors & Shops",
    theme: "green",
    tagTh: "FIBA 2026 LIVE TOURNAMENT ARENA",
    tagEn: "FIBA 2026 LIVE TOURNAMENT ARENA",
    titleTh: "กระดานคะแนนบาสเกตบอลดิจิทัลสด เรียลไทม์",
    titleEn: "Real-Time Digital Basketball Scoreboard",
    descTh: "สัมผัสประสบการณ์ติดตามผลคะแนนสดระดับสากล รายงานแต้มรายควอเตอร์ เวลาการแข่งขัน สถิติฟาวล์ และตารางคะแนนครบจบในที่เดียว",
    descEn: "Follow live quarter-by-quarter scores, game clocks, team fouls, and official tournament standings in real time.",
    primaryCtaTh: "ดูโปรแกรมการแข่งขัน",
    primaryCtaEn: "Browse Public Schedule",
    primaryHref: "/public/tournaments",
    imageUrl: "/assets/hero-slide-live-scoreboard.jpg",
    imageAltTh: "ภาพจำลองระบบกระดานคะแนนสดและวิเคราะห์สถิติสนามบาสเกตบอลแบบเรียลไทม์",
    imageAltEn: "Real-time basketball scoreboard and court analytics HUD preview",
    imageBadgeTh: "LIVE TELEMETRY • 24s SHOT CLOCK",
    imageBadgeEn: "LIVE TELEMETRY • 24s SHOT CLOCK"
  },
  {
    id: "live-scoreboard",
    num: "2",
    shortTabTh: "2. ระบบคะแนนสด",
    shortTabEn: "2. Live Scoreboard",
    theme: "emerald",
    tagTh: "REAL-TIME COURT OPERATIONS",
    tagEn: "REAL-TIME COURT OPERATIONS",
    titleTh: "ซิงค์นาฬิกา 24 วินาทีและสกอร์สดทุกสนาม",
    titleEn: "24s Shot Clock & Multi-Court Live Sync",
    descTh: "เชื่อมตรงจากโต๊ะผู้ตัดสินสู่หน้าจอผู้ชมและจอ LED รอบสนามด้วยความหน่วงต่ำกว่า 80ms",
    descEn: "Direct table-official telemetry broadcast to spectator screens and LED walls with sub-80ms latency.",
    primaryCtaTh: "เปิดตารางคะแนน",
    primaryCtaEn: "Open Standings",
    primaryHref: "/public/standings",
    imageUrl: "/assets/hero-slide-live-scoreboard.jpg",
    imageAltTh: "ระบบควบคุมคะแนนสดสนามบาสเกตบอล",
    imageAltEn: "Basketball court live scoring system",
    imageBadgeTh: "LIVE TELEMETRY • 24s SHOT CLOCK",
    imageBadgeEn: "LIVE TELEMETRY • 24s SHOT CLOCK"
  },
  {
    id: "display-mode",
    num: "3",
    shortTabTh: "3. จอแสดงผล LED 16:9",
    shortTabEn: "3. 16:9 LED Display",
    theme: "cyan",
    tagTh: "ULTRA-WIDE 16:9 LED ARENA DISPLAY",
    tagEn: "ULTRA-WIDE 16:9 LED ARENA DISPLAY",
    titleTh: "โหมดจอแสดงผลสนาม 16:9 คมชัดระดับ 4K",
    titleEn: "4K Ultra-Wide 16:9 LED Jumbotron Mode",
    descTh: "สลับซีนคะแนนสด ตารางโปรแกรม และสรุปผลหลังเกมขึ้นจอสนามได้ทันทีแบบเต็มจอไร้สิ่งรบกวนตา",
    descEn: "Switch between live scoreboard, schedule, and final summary scenes on big arena LED screens.",
    primaryCtaTh: "เปิดโหมดจอแสดงผล",
    primaryCtaEn: "Explore Display Mode",
    primaryHref: "/public/tournaments",
    imageUrl: "/assets/hero-slide-led-display.jpg",
    imageAltTh: "จอ LED 16:9 เหนือสนามบาสเกตบอล",
    imageAltEn: "16:9 LED Jumbotron above basketball court",
    imageBadgeTh: "4K 60FPS • 16:9 ARENA KIOSK",
    imageBadgeEn: "4K 60FPS • 16:9 ARENA KIOSK"
  },
  {
    id: "community-fund",
    num: "4",
    shortTabTh: "4. ร่วมบริจาคสมทบทุน",
    shortTabEn: "4. Youth Fund Support",
    theme: "amber",
    tagTh: "2026 YOUTH & ARENA DEVELOPMENT FUND",
    tagEn: "2026 YOUTH & ARENA DEVELOPMENT FUND",
    titleTh: "ร่วมสร้างนักกีฬาบาสเกตบอลเยาวชนรุ่นใหม่",
    titleEn: "Empowering the Next Generation of Youth Athletes",
    descTh: "ทุกการสนับสนุนสมทบทุนจัดซื้ออุปกรณ์กีฬา เวชภัณฑ์ข้างสนาม และทุนการศึกษาเยาวชน 100%",
    descEn: "100% dedicated to youth court equipment, court-side physiotherapy, and athlete scholarships.",
    primaryCtaTh: "ดูทำเนียบผู้บริจาค",
    primaryCtaEn: "View Wall of Honor",
    primaryHref: "#donors-heading",
    imageUrl: "/assets/hero-slide-community-fund.jpg",
    imageAltTh: "กองทุนพัฒนาสนามและนักกีฬาเยาวชน",
    imageAltEn: "Youth basketball community fund",
    imageBadgeTh: "฿185,000 / ฿200,000 (92.5%)",
    imageBadgeEn: "฿185,000 / ฿200,000 (92.5%)"
  }
];

const LOWER_ANNOUNCEMENTS = [
  {
    id: "lower-ann-1",
    badgeTh: "ประกาศสำคัญ",
    badgeEn: "Important",
    badgeClass: "badge-priority",
    timeTh: "วันนี้ • 11:00 น.",
    timeEn: "Today • 11:00 AM",
    titleTh: "เปิดระบบกระดานคะแนนดิจิทัล FIBA Arena 2026",
    titleEn: "FIBA Arena 2026 Digital Scoreboard System Live",
    descTh: "ระบบรองรับการจับเวลาระดับเสี้ยววินาที Shot Clock 24s/14s และแสดงคะแนนสดแบบเรียลไทม์ พร้อมเชื่อมต่อจอแสดงผล LED ทั่วสนาม",
    descEn: "Real-time synchronized shot clock 24s/14s and period scoring system active across all arena digital displays.",
    authorTh: "ฝ่ายเทคนิคการแข่งขัน",
    authorEn: "Technical Committee",
    href: "/public/tournaments"
  },
  {
    id: "lower-ann-2",
    badgeTh: "กติกาการแข่งขัน",
    badgeEn: "FIBA Rules",
    badgeClass: "badge-rules",
    timeTh: "อัปเดตล่าสุด",
    timeEn: "Official Rules",
    titleTh: "มาตรฐานเวลาและการต่อเวลาพิเศษ (Overtime Regulation)",
    titleEn: "Overtime & Game Clock Official Standards",
    descTh: "กรณีแต้มเสมอกันเมื่อหมดเวลาปกติ จะทำการต่อเวลาพิเศษ Period ละ 5 นาที จนกว่าจะมีผู้ชนะ โดยผลคะแนนจะได้รับการรับรองโดยโต๊ะผู้ตัดสินทันที",
    descEn: "All drawn games proceed into 5-minute overtime periods until a winner is decided. Official certification applies immediately.",
    authorTh: "คณะกรรมการผู้ตัดสิน",
    authorEn: "Referee Commission",
    href: "/public/standings"
  },
  {
    id: "lower-ann-3",
    badgeTh: "โหมดแสดงผลสด",
    badgeEn: "Display Mode",
    badgeClass: "badge-info",
    timeTh: "โหมดจอสนาม",
    timeEn: "Arena Kiosk",
    titleTh: "รองรับการเปิดกระดานคะแนนแบบ Fullscreen ขึ้นจอ LED",
    titleEn: "Ultra-Wide LED Scoreboard Display Available",
    descTh: "กดปุ่ม 16:9 บนการ์ดการแข่งขัน เพื่อรับชมจอดิจิทัลขนาดใหญ่ 16:9 ออกแบบพิเศษไร้สิ่งรบกวนตา ดูได้ต่อเนื่องตลอดเกม",
    descEn: "Click 16:9 Display on any tournament match card to launch the arena scoreboard display with zero visual noise.",
    authorTh: "ศูนย์ถ่ายทอดสัญญาณสด",
    authorEn: "Broadcast Hub",
    href: "/public/tournaments"
  }
] as const;

const SHOWCASE_SPONSORS = [
  {
    id: "sp-hoops",
    code: "HC",
    emblemTheme: "emblem-amber",
    tierRibbonTh: "ผู้สนับสนุนร้านค้าหลัก",
    tierRibbonEn: "Main Local Shop",
    shortNameTh: "Hoops Corner Sport",
    shortNameEn: "Hoops Corner Sport",
    fullNameTh: "ร้านฮูปส์ คอร์เนอร์ สปอร์ตช็อป (Hoops Corner Sport)",
    fullNameEn: "Hoops Corner Sport & Jersey Shop",
    categoryTh: "ร้านอุปกรณ์กีฬาและสกรีนชุดแข่งบาสเกตบอล",
    categoryEn: "Local Basketball Gear & Custom Jerseys",
    descTh: "สนับสนุนลูกบาสเกตบอลใช้ในการแข่งขัน เสื้อกั๊กซ้อม และชุดกรรมการตลอดทัวร์นาเมนต์ พร้อมบริการสกรีนเบอร์เสื้อด่วนหน้าสนาม",
    descEn: "Supporting match basketballs, practice vests, and referee shirts, with express jersey printing.",
    perkTh: "ส่วนลด 15% สำหรับนักกีฬาและผู้ชมในงาน",
    perkEn: "15% discount for tournament players & fans"
  },
  {
    id: "sp-drip",
    code: "DD",
    emblemTheme: "emblem-emerald",
    tierRibbonTh: "ผู้สนับสนุนเครื่องดื่ม",
    tierRibbonEn: "Refreshment Partner",
    shortNameTh: "Drip & Dunk Coffee Bar",
    shortNameEn: "Drip & Dunk Coffee Bar",
    fullNameTh: "ดริป แอนด์ ดังก์ คาเฟ่ (Drip & Dunk Coffee Bar)",
    fullNameEn: "Drip & Dunk Specialty Coffee & Smoothies",
    categoryTh: "คาเฟ่เครื่องดื่มและสมูทตี้เพื่อสุขภาพข้างสนาม",
    categoryEn: "Court-side Coffee, Smoothies & Refreshments",
    descTh: "เติมความสดชื่นให้นักกีฬา ผู้ตัดสิน และกองเชียร์ ด้วยกาแฟสด เครื่องดื่มเกลือแร่ผลไม้สกัดเย็น และน้ำดื่มสะอาดตลอดวัน",
    descEn: "Keeping players, referees, and fans refreshed with craft coffee, electrolyte drinks, and water all day.",
    perkTh: "คูปองซื้อ 1 แถม 1 สำหรับกองเชียร์ข้างสนาม",
    perkEn: "Buy-1-Get-1 drink vouchers for spectators"
  },
  {
    id: "sp-proactive",
    code: "PA",
    emblemTheme: "emblem-blue",
    tierRibbonTh: "พันธมิตรเวชศาสตร์กีฬา",
    tierRibbonEn: "Sports Rehab Partner",
    shortNameTh: "ProActive Rehab",
    shortNameEn: "ProActive Rehab",
    fullNameTh: "คลินิกกายภาพบำบัดโปรแอคทีฟ (ProActive Rehab)",
    fullNameEn: "ProActive Sports Physiotherapy & Rehab",
    categoryTh: "กายภาพบำบัด เวชภัณฑ์สนาม และพันข้อเท้า",
    categoryEn: "Sports Physiotherapy & Court-Side Taping",
    descTh: "ทีมนักกายภาพบำบัดประจำสนามดูแลอาการบาดเจ็บเบื้องต้น ประคบเย็น และบริการพันเทปป้องกันข้อเท้าพลิกตลอดการแข่งขัน",
    descEn: "Dedicated court-side physio team for first aid, ice recovery, and preventive ankle taping.",
    perkTh: "บริการพันเทปข้อเท้าฟรีสำหรับนักกีฬา",
    perkEn: "Free pre-game ankle taping for athletes"
  },
  {
    id: "sp-siam",
    code: "SD",
    emblemTheme: "emblem-amber",
    tierRibbonTh: "ผู้สนับสนุนสื่อและป้ายสนาม",
    tierRibbonEn: "Signage & Trophy Partner",
    shortNameTh: "Siam Design Print",
    shortNameEn: "Siam Design Print",
    fullNameTh: "หจก. สยามดีไซน์ แอนด์ พริ้นท์ (Siam Design)",
    fullNameEn: "Siam Design Signage & Trophies",
    categoryTh: "ป้ายสนาม Backdrop ถ้วยรางวัล และเหรียญเกียรติยศ",
    categoryEn: "Court Banners, Backdrops & Championship Trophies",
    descTh: "ออกแบบและผลิตป้ายแบนเนอร์รอบสนาม ป้ายตารางสายการแข่งขัน และถ้วยรางวัลประจำทัวร์นาเมนต์ FIBA Arena 2026",
    descEn: "Designing and producing arena court-side banners, bracket boards, and championship trophies.",
    perkTh: "ส่วนลด 20% สำหรับชมรมที่สั่งทำป้ายทีม",
    perkEn: "20% off club banners and custom awards"
  },
  {
    id: "sp-grill",
    code: "CG",
    emblemTheme: "emblem-emerald",
    tierRibbonTh: "พันธมิตรอาหารนักกีฬา",
    tierRibbonEn: "Athlete Nutrition Partner",
    shortNameTh: "Champion Grill",
    shortNameEn: "Champion Grill",
    fullNameTh: "แชมเปี้ยน กริลล์ คิทเช่น (Champion Grill)",
    fullNameEn: "Champion Grill High-Protein Kitchen",
    categoryTh: "อาหารโปรตีนสูงและข้าวกล่องนักกีฬา",
    categoryEn: "High-Protein Athlete Meals & Catering",
    descTh: "สนับสนุนอาหารกลางวันสำหรับคณะกรรมการโต๊ะผู้ตัดสินและอาสาสมัคร พร้อมบูธอาหารเพื่อสุขภาพหน้าสนาม",
    descEn: "Providing staff and referee meals plus healthy high-protein court-side athlete bowls.",
    perkTh: "เซตนักกีฬาโปรตีนสูงราคาพิเศษหน้าสนาม",
    perkEn: "Special athlete protein meal sets on-site"
  },
  {
    id: "sp-alumni",
    code: "BA",
    emblemTheme: "emblem-blue",
    tierRibbonTh: "ผู้ใหญ่ใจดีและชมรม",
    tierRibbonEn: "Community Patron",
    shortNameTh: "ชมรมบาสอาวุโสกรุงเทพ",
    shortNameEn: "Bangkok Senior Hoops Club",
    fullNameTh: "คุณสมชาย และชมรมบาสเกตบอลอาวุโสกรุงเทพ",
    fullNameEn: "Khun Somchai & Bangkok Senior Hoops Club",
    categoryTh: "กองทุนพัฒนาเยาวชนและทุนการศึกษา",
    categoryEn: "Youth Development & Scholarship Fund",
    descTh: "ร่วมสนับสนุนทุนการศึกษาและชุดแข่งขันสำหรับทีมเยาวชนรุ่น U16 และ U18 เพื่อเปิดโอกาสให้เยาวชนได้ลงสนามมาตรฐาน",
    descEn: "Sponsoring youth U16/U18 uniforms and scholarships for aspiring student athletes.",
    perkTh: "ทุนรางวัล MVP เยาวชนประจำรายการ",
    perkEn: "Youth MVP scholarship award sponsor"
  }
] as const;

const WALL_OF_HONOR_DONORS = [
  {
    id: "w-1",
    tierKey: "top" as const,
    avatar: "SC",
    tierBadgeTh: "Diamond Patron",
    tierBadgeEn: "Diamond Patron",
    nameTh: "คุณสมชาย และชมรมบาสอาวุโส",
    nameEn: "Khun Somchai & Senior Hoops Club",
    amountTh: "฿45,000",
    amountEn: "฿45,000",
    quoteTh: "ขอเป็นพลังเล็กๆ ให้เยาวชนไทยได้มีสนามและระบบสกอร์บอร์ดมาตรฐานระดับสากล",
    quoteEn: "Proud to help youth athletes compete on international-standard courts.",
    purposeTh: "ทุนการศึกษา & ชุดแข่งเยาวชน U18",
    purposeEn: "U18 Youth Uniforms & Scholarships",
    timeTh: "วันนี้",
    timeEn: "Today"
  },
  {
    id: "w-2",
    tierKey: "top" as const,
    avatar: "HC",
    tierBadgeTh: "Diamond Patron",
    tierBadgeEn: "Diamond Patron",
    nameTh: "ร้านฮูปส์ คอร์เนอร์ สปอร์ตช็อป",
    nameEn: "Hoops Corner Sport Shop",
    amountTh: "฿35,000",
    amountEn: "฿35,000",
    quoteTh: "สนับสนุนลูกบาสเกตบอลมาตรฐาน FIBA และรางวัลชูต 3 แต้มตลอดฤดูกาล",
    quoteEn: "Supplying official FIBA match balls and 3-point shootout prizes.",
    purposeTh: "อุปกรณ์ลูกบาส & ตาข่ายสนาม",
    purposeEn: "Match Balls & Court Nets",
    timeTh: "เมื่อวาน",
    timeEn: "Yesterday"
  },
  {
    id: "w-3",
    tierKey: "top" as const,
    avatar: "PA",
    tierBadgeTh: "Gold Supporter",
    tierBadgeEn: "Gold Supporter",
    nameTh: "คลินิกโปรแอคทีฟ รีแฮบ",
    nameEn: "ProActive Rehab Clinic",
    amountTh: "฿30,000",
    amountEn: "฿30,000",
    quoteTh: "ความปลอดภัยของนักกีฬาคือหัวใจสำคัญ พร้อมดูแลทุกสนามตลอดทัวร์นาเมนต์",
    quoteEn: "Athlete safety comes first — court-side physio ready for every match.",
    purposeTh: "เวชภัณฑ์สนาม & กายภาพบำบัด",
    purposeEn: "Court-Side First Aid & Physio",
    timeTh: "2 วันที่แล้ว",
    timeEn: "2 days ago"
  },
  {
    id: "w-4",
    tierKey: "recent" as const,
    avatar: "DD",
    tierBadgeTh: "Gold Supporter",
    tierBadgeEn: "Gold Supporter",
    nameTh: "ดริป แอนด์ ดังก์ คาเฟ่",
    nameEn: "Drip & Dunk Coffee Bar",
    amountTh: "฿25,000",
    amountEn: "฿25,000",
    quoteTh: "เติมความสดชื่นให้นักกีฬาและโต๊ะกรรมการทุกแมตช์ไม่มีสะดุด",
    quoteEn: "Keeping athletes and table officials hydrated every matchday.",
    purposeTh: "น้ำดื่ม & เกลือแร่ประจำสนาม",
    purposeEn: "Bench Hydration & Electrolytes",
    timeTh: "วันนี้",
    timeEn: "Today"
  },
  {
    id: "w-5",
    tierKey: "recent" as const,
    avatar: "BK",
    tierBadgeTh: "Community Heart",
    tierBadgeEn: "Community Heart",
    nameTh: "ชมรมศิษย์เก่าบางกอกฮูปส์",
    nameEn: "Bangkok Hoops Alumni",
    amountTh: "฿28,000",
    amountEn: "฿28,000",
    quoteTh: "ส่งต่อแรงบันดาลใจจากรุ่นพี่สู่รุ่นน้องในสนามบาสเกตบอล",
    quoteEn: "Passing the torch from alumni to the next wave of hoopers.",
    purposeTh: "กองทุนค่าสมัครทีมโรงเรียน",
    purposeEn: "School Team Registration Fund",
    timeTh: "วันนี้",
    timeEn: "Today"
  },
  {
    id: "w-6",
    tierKey: "recent" as const,
    avatar: "SD",
    tierBadgeTh: "Community Heart",
    tierBadgeEn: "Community Heart",
    nameTh: "หจก. สยามดีไซน์ แอนด์ พริ้นท์",
    nameEn: "Siam Design & Print",
    amountTh: "฿22,000",
    amountEn: "฿22,000",
    quoteTh: "ยินดีร่วมสนับสนุนถ้วยรางวัลและป้ายเกียรติคุณให้นักกีฬาทุกคน",
    quoteEn: "Honored to craft trophies and court signage for all teams.",
    purposeTh: "ถ้วยรางวัล & เหรียญเกียรติยศ",
    purposeEn: "Trophies & Championship Medals",
    timeTh: "เมื่อวาน",
    timeEn: "Yesterday"
  }
] as const;

const DOSSIER_SCENES = [
  {
    id: "dossier-court-a",
    code: "01",
    badgeTh: "Arena Dossier 01 • Court A Telemetry",
    badgeEn: "Arena Dossier 01 • Court A Telemetry",
    titleTh: "ศูนย์ควบคุมคะแนนสด & จับเวลา 24s Shot Clock",
    titleEn: "Live Scorer's Table & 24s Shot Clock Hub",
    dateLabelTh: "อัปเดตเรียลไทม์ • FIBA 2026",
    dateLabelEn: "Real-Time Sync • FIBA 2026",
    statusTh: "พร้อมใช้งาน 100%",
    statusEn: "100% Online",
    imageUrl: "/assets/hero-slide-live-scoreboard.jpg",
    altTh: "ภาพสนามและระบบกระดานคะแนนสดอัจฉริยะ FIBA Arena 2026",
    altEn: "FIBA Arena 2026 live digital scoreboard and court telemetry",
    hotspots: [
      {
        id: "h-shotclock",
        num: "01",
        x: 22,
        y: 34,
        labelTh: "นาฬิกา 24s/14s",
        labelEn: "24s/14s Shot Clock",
        metricTh: "แม่นยำ 0.1 วินาที",
        metricEn: "0.1s Precision",
        detailTh: "ซิงค์จังหวะหยุดเวลาและการรีเซ็ต 14 วินาทีจากโต๊ะผู้ตัดสินตรงสู่หน้าจอผู้ชมทันที",
        detailEn: "Synchronized directly from the table operator console to public arena screens."
      },
      {
        id: "h-table",
        num: "02",
        x: 52,
        y: 62,
        labelTh: "โต๊ะกรรมการสนาม",
        labelEn: "Scorer's Table",
        metricTh: "บันทึก 1-2-3 แต้ม & ฟาวล์",
        metricEn: "Live Points & Fouls",
        detailTh: "ควบคุมสกอร์ ฟาวล์รายบุคคล ฟาวล์ทีม โบนัส และเวลานอกครบจบในแท็บเล็ตเดียว",
        detailEn: "Unified operator workspace handling points, team fouls, bonuses, and timeouts."
      },
      {
        id: "h-broadcast",
        num: "03",
        x: 76,
        y: 32,
        labelTh: "ฟีดถ่ายทอดสด",
        labelEn: "Broadcast Feed",
        metricTh: "ความหน่วง < 80ms",
        metricEn: "< 80ms Latency",
        detailTh: "ส่งสัญญาณข้อมูล WebSocket แบบเหตุการณ์ต่อเหตุการณ์เข้าสู่เว็บและจอสตรีม",
        detailEn: "Sub-second WebSocket projection pushes live score deltas without page refresh."
      },
      {
        id: "h-analytics",
        num: "04",
        x: 68,
        y: 74,
        labelTh: "ตารางคะแนนอัตโนมัติ",
        labelEn: "Auto Standings",
        metricTh: "อัปเดตทันทีหลังจบเกม",
        metricEn: "Instant Finalize",
        detailTh: "คำนวณอันดับ ชนะ-แพ้ และผลต่างแต้ม (+/-) ทันทีที่ผู้ตัดสินรับรองผล",
        detailEn: "Automatically recalculates tournament rankings and point differentials upon final whistle."
      }
    ]
  },
  {
    id: "dossier-led-display",
    code: "02",
    badgeTh: "Arena Dossier 02 • 16:9 LED Kiosk",
    badgeEn: "Arena Dossier 02 • 16:9 LED Kiosk",
    titleTh: "จอ LED Arena 16:9 คมชัดทั่วทั้งอัฒจันทร์",
    titleEn: "Ultra-Wide 16:9 Arena LED Jumbotron",
    dateLabelTh: "ความละเอียด 4K • 60fps",
    dateLabelEn: "4K Ready • 60fps",
    statusTh: "พร้อมใช้งาน 100%",
    statusEn: "Broadcast Ready",
    imageUrl: "/assets/hero-slide-led-display.jpg",
    altTh: "จอ LED Jumbotron 16:9 เหนือสนามบาสเกตบอลมาตรฐาน",
    altEn: "16:9 LED Jumbotron suspended above basketball court",
    hotspots: [
      {
        id: "h-led-1",
        num: "01",
        x: 50,
        y: 28,
        labelTh: "สกอร์บอร์ดหลัก 16:9",
        labelEn: "16:9 Main Board",
        metricTh: "ตัวเลข Tabular คมชัด",
        metricEn: "High-Contrast HUD",
        detailTh: "แสดงแต้ม ควอเตอร์ ฟาวล์ทีม และนาฬิกา 24 วินาทีขนาดใหญ่ชัดเจนจากทุกมุมสนาม",
        detailEn: "Displays score, period, team fouls, and 24s shot clock clearly from every seat."
      },
      {
        id: "h-led-2",
        num: "02",
        x: 24,
        y: 58,
        labelTh: "สลับซีนอัตโนมัติ",
        labelEn: "Auto Scene Switch",
        metricTh: "Schedule / Live / Final",
        metricEn: "Schedule / Live / Final",
        detailTh: "ผู้ดูแลสามารถเปลี่ยนซีนระหว่างพักครึ่งหรือจบเกมได้จากศูนย์ควบคุมจอแสดงผล",
        detailEn: "Admins switch scenes seamlessly between warm-ups, live play, and final box scores."
      },
      {
        id: "h-led-3",
        num: "03",
        x: 78,
        y: 56,
        labelTh: "ธีมสีประจำทีม",
        labelEn: "Team Display Theme",
        metricTh: "Custom Logo & Colors",
        metricEn: "Custom Logo & Colors",
        detailTh: "ปรับสีหลัก สีรอง และตราสโมสรของแต่ละทีมขึ้นจออัตโนมัติตามโปรไฟล์การแข่งขัน",
        detailEn: "Applies team colors and logos automatically from tournament display profiles."
      },
      {
        id: "h-led-4",
        num: "04",
        x: 44,
        y: 78,
        labelTh: "โหมดเต็มจอ F11",
        labelEn: "Fullscreen Kiosk",
        metricTh: "Zero Chrome Distraction",
        metricEn: "Zero Chrome Distraction",
        detailTh: "ซ่อนแถบเมนูอัตโนมัติสำหรับโปรเจกเตอร์และจอทีวีข้างสนาม",
        detailEn: "Chromeless kiosk presentation tailored for court-side TVs and LED walls."
      }
    ]
  },
  {
    id: "dossier-community",
    code: "03",
    badgeTh: "Arena Dossier 03 • Youth Fund",
    badgeEn: "Arena Dossier 03 • Youth Fund",
    titleTh: "กองทุนพัฒนาเยาวชนและเครือข่ายชุมชนบาสเกตบอล",
    titleEn: "Youth Development & Community Basketball Network",
    dateLabelTh: "เป้าหมาย ฿200,000 • 2026",
    dateLabelEn: "Target ฿200,000 • 2026",
    statusTh: "พร้อมใช้งาน 100%",
    statusEn: "Fund Active",
    imageUrl: "/assets/hero-slide-community-fund.jpg",
    altTh: "กิจกรรมพัฒนาเยาวชนและกองทุนบาสเกตบอลชุมชน",
    altEn: "Youth basketball community development fund",
    hotspots: [
      {
        id: "h-fund-1",
        num: "01",
        x: 30,
        y: 42,
        labelTh: "ทุนนักกีฬาเยาวชน",
        labelEn: "Youth Scholarships",
        metricTh: "48 ผู้ร่วมสนับสนุน",
        metricEn: "48 Supporters",
        detailTh: "สนับสนุนค่าลงทะเบียนและอุปกรณ์สำหรับทีมโรงเรียนและเยาวชนในพื้นที่",
        detailEn: "Covers registration fees and gear for school and community youth squads."
      },
      {
        id: "h-fund-2",
        num: "02",
        x: 62,
        y: 46,
        labelTh: "ความโปร่งใสทางบัญชี",
        labelEn: "Transparent Ledger",
        metricTh: "ตรวจสอบงบดุล 7 หมวด",
        metricEn: "7-Category Audit",
        detailTh: "บันทึกยอดรับ-จ่ายและอนุมัติโดยระบบ RBAC 5 ระดับเพื่อความโปร่งใส 100%",
        detailEn: "Every income and expense entry is tracked with 5-tier RBAC approval."
      },
      {
        id: "h-fund-3",
        num: "03",
        x: 42,
        y: 72,
        labelTh: "พันธมิตรร้านค้า",
        labelEn: "Local Partner Shops",
        metricTh: "6 ร้านค้าพันธมิตร",
        metricEn: "6 Partner Shops",
        detailTh: "เชื่อมโยงธุรกิจท้องถิ่น คาเฟ่ และคลินิกกายภาพเข้ากับชุมชนกีฬา",
        detailEn: "Connects local businesses, cafes, and sports clinics directly with athletes."
      },
      {
        id: "h-fund-4",
        num: "04",
        x: 78,
        y: 70,
        labelTh: "รายงานผลเรียลไทม์",
        labelEn: "Live Goal Gauge",
        metricTh: "92.5% ของเป้าหมาย",
        metricEn: "92.5% of Target",
        detailTh: "ติดตามความคืบหน้ายอดสมทบทุนและจำลองแผนงบประมาณได้ทันที",
        detailEn: "Track real-time funding progress and simulate tournament break-even targets."
      }
    ]
  }
] as const;

export function ArenaHomeLowerSections({ lang = "th" }: { lang?: "th" | "en" }) {
  const t = (th: string, en: string) => (lang === "th" ? th : en);

  // Section 1: Hero Carousel
  const [slideIdx, setSlideIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);

  useEffect(() => {
    if (!autoPlay || typeof window === "undefined") return;
    const id = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(id);
  }, [autoPlay]);

  const activeSlide = HERO_SLIDES[slideIdx] ?? HERO_SLIDES[0]!;

  // Section 4: Wall of Honor Filter
  const [donorFilter, setDonorFilter] = useState<"all" | "recent" | "top">("all");
  const filteredDonors = useMemo(
    () =>
      donorFilter === "all"
        ? WALL_OF_HONOR_DONORS
        : WALL_OF_HONOR_DONORS.filter((d) => d.tierKey === donorFilter),
    [donorFilter]
  );
  const donorFilterIdx = donorFilter === "all" ? 0 : donorFilter === "recent" ? 1 : 2;

  // Section 5: Arena Dossier
  const [sceneIdx, setSceneIdx] = useState(0);
  const [hotspotIdx, setHotspotIdx] = useState(0);
  const [bookmarked, setBookmarked] = useState(false);
  const activeScene = DOSSIER_SCENES[sceneIdx] ?? DOSSIER_SCENES[0]!;
  const activeHotspot = activeScene.hotspots[hotspotIdx] ?? activeScene.hotspots[0]!;

  // Section 6: Live Fund & What-If Simulator
  const [extraSponsors, setExtraSponsors] = useState(0);
  const [teamEntries, setTeamEntries] = useState(12);
  const [courtBudgetK, setCourtBudgetK] = useState(100);

  const baseFund = 185_000;
  const targetFund = 200_000;
  const simulatedFund = baseFund + extraSponsors * 10_000 + Math.max(0, teamEntries - 12) * 2_500;
  const isSimulated = extraSponsors !== 0 || teamEntries !== 12 || courtBudgetK !== 100;
  const gaugePct = Math.min(100, Math.round((simulatedFund / targetFund) * 1000) / 10);
  const breakEvenRatio = Math.max(0.1, simulatedFund / (courtBudgetK * 1_000));
  const breakEvenFormatted = `${breakEvenRatio.toFixed(2)}×`;
  const gaugeArcLength = 251.2;
  const gaugeDashOffset = gaugeArcLength * (1 - gaugePct / 100);

  return (
    <div className="cc-lower-home-stack" style={{ display: "grid", gap: 24, marginTop: 24 }}>
      {/* SECTION 1: Featured Arena Hero Carousel */}
      <section className="zenyvo-hero-carousel" aria-label={t("แบนเนอร์ไฮไลต์สนามแข่งขัน", "Featured Arena Hero Carousel")}>
        <div className={`zenyvo-hero-slide theme-${activeSlide.theme}`}>
          <div className="zenyvo-hero-grid">
            <div className="zenyvo-hero-copy">
              <div className="zenyvo-hero-tag">
                <ArenaIconBolt size={14} />
                <span>{t(activeSlide.tagTh, activeSlide.tagEn)}</span>
              </div>
              <h2 className="finora-kpi-header-title" style={{ margin: "8px 0" }}>
                {t(activeSlide.titleTh, activeSlide.titleEn)}
              </h2>
              <p className="finora-kpi-sub">{t(activeSlide.descTh, activeSlide.descEn)}</p>
              <div className="button-row" style={{ marginTop: 14, display: "flex", gap: 10, flexWrap: "wrap" }}>
                <a className="finora-header-cta is-primary tactile-btn" href={activeSlide.primaryHref}>
                  <ArenaIconCalendar size={15} />
                  <span>{t(activeSlide.primaryCtaTh, activeSlide.primaryCtaEn)}</span>
                </a>
                <button
                  type="button"
                  className="finora-header-cta is-secondary tactile-btn"
                  aria-pressed={autoPlay}
                  onClick={() => setAutoPlay((prev) => !prev)}
                >
                  <ArenaIconClock size={15} />
                  <span>{autoPlay ? t("เลื่อนอัตโนมัติ: เปิด", "Auto-Advance: On") : t("เลื่อนอัตโนมัติ: หยุด", "Auto-Advance: Paused")}</span>
                </button>
              </div>
            </div>

            <div className="zenyvo-hero-media">
              <img
                src={activeSlide.imageUrl}
                alt={t(activeSlide.imageAltTh, activeSlide.imageAltEn)}
                style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 16 }}
              />
              <span className="zenyvo-hero-media-badge">
                <ArenaIconLive size={13} />
                <span>{t(activeSlide.imageBadgeTh, activeSlide.imageBadgeEn)}</span>
              </span>
            </div>
          </div>

          <div className="zenyvo-hero-tabs" role="tablist" aria-label={t("เลือกสไลด์ไฮไลต์", "Select hero highlight")}>
            {HERO_SLIDES.map((slide, idx) => {
              const active = idx === slideIdx;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`zenyvo-hero-tab tactile-btn${active ? " is-active" : ""}`}
                  onClick={() => setSlideIdx(idx)}
                >
                  {t(slide.shortTabTh, slide.shortTabEn)}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 2: Official Tournament Announcements */}
      <section className="zenyvo-home-section" aria-labelledby="lower-announcements-heading">
        <div className="zenyvo-section-header">
          <div className="zenyvo-section-title-wrap">
            <h2 id="lower-announcements-heading">
              <ArenaIconSpark size={18} />
              <span>{t("ประกาศจากฝ่ายจัดการแข่งขัน", "Official Tournament Announcements")}</span>
            </h2>
            <p>
              {t(
                "ข่าวสาร ระเบียบการ และการอัปเดตสำคัญประจำสนามแข่งขัน FIBA Arena 2026",
                "Latest bulletins, match rules, and venue notifications."
              )}
            </p>
          </div>
          <a className="zenyvo-section-link tactile-btn" href="/public/tournaments">
            <span>{t("ดูทัวร์นาเมนต์ทั้งหมด", "View All Tournaments")}</span>
            <span aria-hidden="true">→</span>
          </a>
        </div>

        <div className="zenyvo-announcements-grid">
          {LOWER_ANNOUNCEMENTS.map((ann) => (
            <article
              key={ann.id}
              data-lift=""
              className="zenyvo-announcement-card is-clickable motion-glass-interactive motion-stagger-enter"
            >
              <div className="zenyvo-announcement-header">
                <span className={`zenyvo-announcement-badge ${ann.badgeClass}`}>
                  {t(ann.badgeTh, ann.badgeEn)}
                </span>
                <time className="zenyvo-announcement-time">{t(ann.timeTh, ann.timeEn)}</time>
              </div>
              <h3 className="zenyvo-announcement-title">{t(ann.titleTh, ann.titleEn)}</h3>
              <p className="zenyvo-announcement-desc">{t(ann.descTh, ann.descEn)}</p>
              <div className="zenyvo-announcement-footer">
                <span>{t(ann.authorTh, ann.authorEn)}</span>
                <a className="zenyvo-announcement-read-more" href={ann.href}>
                  {t("อ่านต่อ ›", "Read ›")}
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* SECTION 3: Sponsors & Merchants Showcase */}
      <section className="zenyvo-home-section" aria-labelledby="lower-sponsors-heading">
        <div className="zenyvo-section-header">
          <div className="zenyvo-section-title-wrap">
            <h2 id="lower-sponsors-heading">
              <ArenaIconBuilding size={18} />
              <span>{t("ผู้สนับสนุน ร้านค้า และผู้ใหญ่ใจดีประจำทัวร์นาเมนต์", "Community Sponsors, Local Shops & Patrons")}</span>
            </h2>
            <p>
              {t(
                "ร้านค้า ธุรกิจในพื้นที่ ชมรม และผู้สนับสนุนภาคบุคคลที่ร่วมผลักดันการแข่งขัน",
                "Neighborhood shops, cafes, clinics, and individual patrons supporting our tournament."
              )}
            </p>
          </div>
          <span className="zenyvo-section-link">{t("ผู้สนับสนุนประจำปี 2026", "2026 Community Sponsors")}</span>
        </div>

        <div className="zenyvo-sponsor-showcase-banner">
          <div className="zenyvo-sponsor-banner-left">
            <div className="zenyvo-sponsor-banner-icon" aria-hidden="true">
              <ArenaIconTrophy size={20} />
            </div>
            <div className="zenyvo-sponsor-banner-text">
              <h3>{t("ทำเนียบโลโก้ร้านค้าและผู้สนับสนุนการแข่งขัน (Featured Supporters)", "Featured Supporters & Local Shops")}</h3>
              <p>
                {t(
                  "ร่วมประชาสัมพันธ์ร้านค้า ธุรกิจชุมชน และผู้ใหญ่ใจดีที่ให้การสนับสนุนสนามและนักกีฬา",
                  "Promoting the local businesses and generous individuals who make this tournament possible."
                )}
              </p>
            </div>
          </div>
          <div className="zenyvo-brand-logos-strip">
            {SHOWCASE_SPONSORS.map((s) => (
              <span key={`pill-${s.id}`} className="zenyvo-brand-logo-pill">
                <ArenaIconSpark size={13} />
                <span>{t(s.shortNameTh, s.shortNameEn)}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="zenyvo-sponsors-grid">
          {SHOWCASE_SPONSORS.map((s) => (
            <article
              key={s.id}
              data-lift=""
              className="zenyvo-sponsor-card is-interactive motion-glass-interactive motion-stagger-enter"
            >
              <div className="zenyvo-sponsor-card-top">
                <div className={`zenyvo-sponsor-emblem-badge ${s.emblemTheme}`} aria-hidden="true">
                  <ArenaIconTrophy size={16} />
                  <span className="zenyvo-sponsor-emblem-code">{s.code}</span>
                </div>
                <div className="zenyvo-sponsor-head-info">
                  <span className="zenyvo-sponsor-tier-ribbon">{t(s.tierRibbonTh, s.tierRibbonEn)}</span>
                  <h3 className="zenyvo-sponsor-title-name">{t(s.fullNameTh, s.fullNameEn)}</h3>
                  <div className="zenyvo-sponsor-category-sub">{t(s.categoryTh, s.categoryEn)}</div>
                </div>
              </div>
              <p className="zenyvo-sponsor-desc">{t(s.descTh, s.descEn)}</p>
              <div className="zenyvo-sponsor-card-footer">
                <span className="zenyvo-sponsor-benefit-tag">{t(s.perkTh, s.perkEn)}</span>
                <a className="zenyvo-announcement-read-more" href="/sponsors">
                  {t("ดูรายละเอียด ›", "Details ›")}
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* SECTION 4: Wall of Honor / Youth Fund */}
      <section className="zenyvo-home-section" aria-labelledby="donors-heading">
        <div className="zenyvo-section-header">
          <div className="zenyvo-section-title-wrap">
            <h2 id="donors-heading">
              <ArenaIconBasketball size={18} />
              <span>{t("ทำเนียบผู้ร่วมบริจาคและผู้สนับสนุนทัวร์นาเมนต์ (Wall of Honor)", "Community Supporters & Donors Wall of Honor")}</span>
            </h2>
            <p>
              {t(
                "ร่วมส่งต่อแรงบันดาลใจและเป็นกำลังใจให้ผู้ร่วมสนับสนุนการพัฒนาสนามและนักกีฬาเยาวชน",
                "Celebrating the generous patrons, clubs, and fans inspiring our basketball community."
              )}
            </p>
          </div>
          <div className="finora-segment-track no-print" role="tablist" aria-label={t("ตัวกรองรายชื่อผู้บริจาค", "Donor filter tabs")}>
            <span
              aria-hidden="true"
              className="motion-segment-thumb"
              style={{ transform: `translateX(${donorFilterIdx * 100}%)` }}
            />
            <button
              type="button"
              role="tab"
              aria-selected={donorFilter === "all"}
              className={`finora-segment-btn tactile-btn${donorFilter === "all" ? " is-active" : ""}`}
              onClick={() => setDonorFilter("all")}
            >
              <span>{t("ทั้งหมด", "All")}</span>
              <span className="filter-count-badge">6</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={donorFilter === "recent"}
              className={`finora-segment-btn tactile-btn${donorFilter === "recent" ? " is-active" : ""}`}
              onClick={() => setDonorFilter("recent")}
            >
              <span>{t("ล่าสุด", "Recent")}</span>
              <span className="filter-count-badge">3</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={donorFilter === "top"}
              className={`finora-segment-btn tactile-btn${donorFilter === "top" ? " is-active" : ""}`}
              onClick={() => setDonorFilter("top")}
            >
              <span>{t("ระดับสูงสุด", "Top Patrons")}</span>
              <span className="filter-count-badge">3</span>
            </button>
          </div>
        </div>

        <div className="zenyvo-donors-campaign-banner">
          <div className="zenyvo-donors-campaign-info">
            <span className="zenyvo-donors-campaign-badge">
              <ArenaIconSpark size={14} />
              <span>{t("กองทุนพัฒนาสนามและนักกีฬาเยาวชน 2026", "2026 Youth & Arena Development Fund")}</span>
            </span>
            <h3 className="zenyvo-donors-campaign-title">
              {t("ทุกการสนับสนุนของท่าน คือพลังสร้างนักกีฬาบาสเกตบอลรุ่นใหม่", "Every Contribution Inspires the Next Generation of Athletes")}
            </h3>
            <p className="zenyvo-donors-campaign-desc">
              {t(
                "ขอขอบคุณผู้มีจิตศรัทธา ศิษย์เก่า ชมรมบาสเกตบอล และภาคธุรกิจที่ร่วมบริจาคสมทบทุนจัดซื้ออุปกรณ์กีฬา เวชภัณฑ์สนาม และทุนการศึกษา",
                "Thank you to all patrons, alumni, and local partners contributing to court equipment, medical care, and youth athlete scholarships."
              )}
            </p>
          </div>

          <div className="zenyvo-donors-goal-box">
            <div className="zenyvo-donors-goal-top">
              <span className="zenyvo-donors-goal-raised">฿185,000</span>
              <span className="zenyvo-donors-goal-target">
                {t("เป้าหมาย ฿200,000 (92.5%)", "Goal ฿200,000 (92.5%)")}
              </span>
            </div>
            <div className="zenyvo-donors-progress-track" aria-hidden="true">
              <div className="finora-fund-progress-wrap" style={{ width: "92.5%" }}>
                <div className="zenyvo-donors-progress-fill motion-progress-sweep motion-progress-sheen" />
              </div>
            </div>
            <div className="zenyvo-donors-goal-meta">
              <span>{t("ผู้ร่วมสนับสนุน 48 ราย", "48 Active Supporters")}</span>
              <span>{t("อัปเดตล่าสุดวันนี้", "Updated Today")}</span>
            </div>
            <a className="zenyvo-donate-cta-btn" href="/donations">
              <ArenaIconCheck size={15} />
              <span>{t("ร่วมสนับสนุน / ดูรายละเอียดการบริจาค", "Become a Supporter / Donation Info")}</span>
            </a>
          </div>
        </div>

        <div className="zenyvo-donors-grid">
          {filteredDonors.map((d) => (
            <article
              key={d.id}
              data-lift=""
              className="zenyvo-donor-card motion-glass-interactive motion-stagger-enter"
            >
              <div className="zenyvo-donor-top">
                <div className="zenyvo-donor-avatar" aria-hidden="true">
                  {d.avatar}
                </div>
                <div className="zenyvo-donor-identity">
                  <span className="zenyvo-donor-tier-badge">{t(d.tierBadgeTh, d.tierBadgeEn)}</span>
                  <h3 className="zenyvo-donor-name">{t(d.nameTh, d.nameEn)}</h3>
                </div>
                <span className="zenyvo-donor-amount-pill">{t(d.amountTh, d.amountEn)}</span>
              </div>
              <p className="zenyvo-donor-quote">“{t(d.quoteTh, d.quoteEn)}”</p>
              <div className="zenyvo-donor-footer">
                <span>{t(d.purposeTh, d.purposeEn)}</span>
                <time>{t(d.timeTh, d.timeEn)}</time>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* SECTION 5 & SECTION 6: Arena Dossier 01 + Live Fund & Readiness Gauge + What-If Simulator */}
      <section className="zenyvo-home-section" aria-label={t("ศูนย์ข้อมูลสนามและเครื่องจำลองงบประมาณ", "Arena Dossier & Fund Telemetry Simulator")}>
        <div className="finora-oasel-grid">
          {/* SECTION 5: Arena Dossier Photo + Hotspots */}
          <article className="finora-oasel-card finora-oasel-photo-col motion-glass-interactive motion-stagger-enter">
            <div className="finora-oasel-header">
              <div className="finora-oasel-header-meta">
                <span className="finora-oasel-code-pill">
                  <span className="motion-live-dot" aria-hidden="true" />
                  <span>{t(activeScene.badgeTh, activeScene.badgeEn)}</span>
                </span>
                <h3 className="finora-oasel-title">{t(activeScene.titleTh, activeScene.titleEn)}</h3>
              </div>
              <div className="finora-oasel-header-actions">
                <span className="finora-oasel-status-badge">{t(activeScene.statusTh, activeScene.statusEn)}</span>
                <button
                  type="button"
                  className={`finora-watchlist-btn tactile-btn${bookmarked ? " is-saved" : ""}`}
                  aria-pressed={bookmarked}
                  onClick={() => setBookmarked((prev) => !prev)}
                >
                  <ArenaIconSpark size={14} />
                  <span>{bookmarked ? t("กำลังติดตาม", "Following") : t("ติดดาว", "Bookmark")}</span>
                </button>
              </div>
            </div>

            <div className="finora-oasel-canvas">
              <div className="oasel-photo-focus-enter">
                <img
                  src={activeScene.imageUrl}
                  alt={t(activeScene.altTh, activeScene.altEn)}
                  className="finora-oasel-photo"
                />
              </div>
              <div className="finora-oasel-photo-scrim" aria-hidden="true" />
              <div className="finora-oasel-date-chip">
                <span>{t(activeScene.dateLabelTh, activeScene.dateLabelEn)}</span>
              </div>
              {activeScene.hotspots.map((hs, idx) => {
                const selected = idx === hotspotIdx;
                return (
                  <button
                    key={hs.id}
                    type="button"
                    className={`oasel-hotspot-pin${selected ? " is-active" : ""}`}
                    style={{ left: `${hs.x}%`, top: `${hs.y}%` }}
                    aria-pressed={selected}
                    aria-label={`${hs.num}: ${t(hs.labelTh, hs.labelEn)}`}
                    onClick={() => setHotspotIdx(idx)}
                  >
                    <span>{hs.num}</span>
                  </button>
                );
              })}
            </div>

            <div className="finora-oasel-inspector" role="region" aria-label={t("รายละเอียดจุดตรวจวัดสนาม", "Arena hotspot inspector")}>
              <div className="finora-oasel-inspector-tabs" role="tablist">
                {activeScene.hotspots.map((hs, idx) => {
                  const selected = idx === hotspotIdx;
                  return (
                    <button
                      key={hs.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      className={`oasel-inspector-pill tactile-btn${selected ? " is-active" : ""}`}
                      onClick={() => setHotspotIdx(idx)}
                    >
                      <span className="oasel-inspector-num">{hs.num}</span>
                      <span>{t(hs.labelTh, hs.labelEn)}</span>
                    </button>
                  );
                })}
              </div>
              <div className="finora-oasel-inspector-detail">
                <div className="finora-oasel-inspector-copy">
                  <div className="finora-oasel-inspector-head">
                    <strong>
                      {activeHotspot.num} • {t(activeHotspot.labelTh, activeHotspot.labelEn)}
                    </strong>
                    <span className="finora-oasel-metric-pill">
                      {t(activeHotspot.metricTh, activeHotspot.metricEn)}
                    </span>
                  </div>
                  <p>{t(activeHotspot.detailTh, activeHotspot.detailEn)}</p>
                </div>
                <a className="finora-header-cta is-secondary tactile-btn" href="/public/tournaments">
                  <span>{t("อ่านรายละเอียดเต็ม", "Full Dossier")}</span>
                </a>
              </div>
            </div>

            <div className="finora-oasel-filmstrip" role="group" aria-label={t("สลับมุมมองสนาม", "Switch arena dossier view")}>
              {DOSSIER_SCENES.map((scene, idx) => {
                const selected = idx === sceneIdx;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    aria-pressed={selected}
                    className={`oasel-filmstrip-btn tactile-btn${selected ? " is-active" : ""}`}
                    onClick={() => {
                      setSceneIdx(idx);
                      setHotspotIdx(0);
                    }}
                  >
                    <img src={scene.imageUrl} alt="" aria-hidden="true" className="oasel-filmstrip-thumb" />
                    <span className="oasel-filmstrip-meta">
                      <strong>{t(`ฉาก ${scene.code}`, `Scene ${scene.code}`)}</strong>
                      <small>{t(scene.titleTh, scene.titleEn)}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </article>

          {/* SECTION 6: Live Fund & Readiness Gauge + What-If Simulator */}
          <div className="finora-oasel-telemetry-col">
            <article data-lift="" className="finora-oasel-card finora-oasel-gauge-card motion-glass-interactive motion-stagger-enter">
              <div className="finora-oasel-card-top">
                <div>
                  <span className="finora-oasel-eyebrow">LIVE FUND &amp; READINESS GAUGE</span>
                  <h3 className="finora-oasel-card-title">{t("เกจวัดเป้าหมายกองทุนนักกีฬา", "Youth Fund Target Gauge")}</h3>
                </div>
                <span className={`finora-oasel-sim-pill${isSimulated ? " is-simulated" : ""}`}>
                  {isSimulated ? t("โหมดจำลอง", "Simulated") : t("ยอดจริงปัจจุบัน", "Actual Fund")}
                </span>
              </div>

              <div className="finora-oasel-svg-gauge-wrap">
                <svg
                  className="finora-oasel-svg-gauge"
                  viewBox="0 0 220 118"
                  role="img"
                  aria-label={t(`ความคืบหน้ากองทุน ${gaugePct} เปอร์เซ็นต์`, `Fund target progress ${gaugePct}%`)}
                >
                  <path
                    className="finora-gauge-track-path"
                    d="M 30 102 A 80 80 0 0 1 190 102"
                    fill="none"
                    stroke="rgba(148,163,184,0.22)"
                    strokeWidth="12"
                    strokeLinecap="round"
                  />
                  <path
                    className="finora-gauge-fill-path"
                    d="M 30 102 A 80 80 0 0 1 190 102"
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={gaugeArcLength}
                    strokeDashoffset={gaugeDashOffset}
                  />
                </svg>
                <div className="finora-oasel-gauge-readout">
                  <strong className="finora-oasel-gauge-pct motion-value-flash">{gaugePct.toFixed(1)}%</strong>
                  <span className="finora-oasel-gauge-delta">
                    ฿{simulatedFund.toLocaleString()} / ฿{targetFund.toLocaleString()}
                  </span>
                </div>
              </div>
            </article>

            <article data-lift="" className="finora-oasel-card finora-oasel-simulator-card motion-glass-interactive motion-stagger-enter">
              <div className="finora-oasel-card-top">
                <div>
                  <span className="finora-oasel-eyebrow">WHAT-IF SIMULATOR</span>
                  <h3 className="finora-oasel-card-title">{t("จำลองความคุ้มทุนสนามแข่ง", "Tournament Break-Even Simulator")}</h3>
                </div>
                {isSimulated ? (
                  <button
                    type="button"
                    className="finora-oasel-reset-btn tactile-btn"
                    onClick={() => {
                      setExtraSponsors(0);
                      setTeamEntries(12);
                      setCourtBudgetK(100);
                    }}
                  >
                    {t("รีเซ็ต", "Reset")}
                  </button>
                ) : null}
              </div>

              <div className="finora-cover-bar-wrap">
                <div className="finora-cover-bar-head">
                  <span className="finora-cover-bar-label">BREAK-EVEN COVER</span>
                  <strong className="finora-cover-bar-ratio motion-value-flash">{breakEvenFormatted}</strong>
                </div>
                <div className="finora-cover-bar-track" aria-hidden="true">
                  <div
                    className="finora-cover-bar-fill"
                    style={{ width: `${Math.min(100, (breakEvenRatio / 2.5) * 100)}%` }}
                  />
                  <span className="finora-cover-target-marker" style={{ left: "40%" }} />
                </div>
              </div>

              <div className="finora-oasel-sliders">
                <label className="oasel-slider-field">
                  <div className="oasel-slider-label-row">
                    <span>{t("ผู้สนับสนุนเพิ่มเติม (+฿10k/ราย)", "Additional Sponsors (+฿10k)")}</span>
                    <strong className="oasel-slider-value">+{extraSponsors}</strong>
                  </div>
                  <div className="oasel-slider-wrap">
                    <input
                      type="range"
                      min={0}
                      max={10}
                      step={1}
                      value={extraSponsors}
                      onChange={(e) => setExtraSponsors(Number(e.target.value))}
                    />
                  </div>
                </label>

                <label className="oasel-slider-field">
                  <div className="oasel-slider-label-row">
                    <span>{t("จำนวนทีมที่เข้าร่วม (ทีม)", "Registered Teams")}</span>
                    <strong className="oasel-slider-value">{teamEntries}</strong>
                  </div>
                  <div className="oasel-slider-wrap">
                    <input
                      type="range"
                      min={8}
                      max={32}
                      step={2}
                      value={teamEntries}
                      onChange={(e) => setTeamEntries(Number(e.target.value))}
                    />
                  </div>
                </label>

                <label className="oasel-slider-field">
                  <div className="oasel-slider-label-row">
                    <span>{t("งบดำเนินการสนาม (พันบาท)", "Arena Ops Budget (k THB)")}</span>
                    <strong className="oasel-slider-value">฿{courtBudgetK}k</strong>
                  </div>
                  <div className="oasel-slider-wrap">
                    <input
                      type="range"
                      min={60}
                      max={200}
                      step={10}
                      value={courtBudgetK}
                      onChange={(e) => setCourtBudgetK(Number(e.target.value))}
                    />
                  </div>
                </label>
              </div>

              <div className="finora-oasel-impact-grid">
                <div className="finora-kpi-card" style={{ padding: "10px 12px" }}>
                  <span className="finora-kpi-label">{t("กองทุนรวม", "Projected Fund")}</span>
                  <strong className="finora-kpi-value tone-emerald" style={{ fontSize: "1.05rem" }}>
                    ฿{simulatedFund.toLocaleString()}
                  </strong>
                </div>
                <div className="finora-kpi-card" style={{ padding: "10px 12px" }}>
                  <span className="finora-kpi-label">{t("งบดำเนินการ", "Ops Cost")}</span>
                  <strong className="finora-kpi-value tone-cyan" style={{ fontSize: "1.05rem" }}>
                    ฿{(courtBudgetK * 1000).toLocaleString()}
                  </strong>
                </div>
                <div className="finora-kpi-card" style={{ padding: "10px 12px" }}>
                  <span className="finora-kpi-label">{t("คงเหลือสุทธิ", "Net Reserve")}</span>
                  <strong className="finora-kpi-value tone-sky" style={{ fontSize: "1.05rem" }}>
                    ฿{(simulatedFund - courtBudgetK * 1000).toLocaleString()}
                  </strong>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>
    </div>
  );
}
