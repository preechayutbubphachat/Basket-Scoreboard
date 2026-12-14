import React, { useCallback, useEffect, useState, type FormEvent } from "react";
import { useCurrentUser } from "../auth/AuthProvider";
import { getDefaultApiBaseUrl } from "../lib/apiClient";
import { useArenaUi } from "./ArenaScoreShell";

type FinanceSummary = {
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  entryCount: number;
};

type FinanceEntry = {
  id: string;
  type: "INCOME" | "EXPENSE";
  category: string;
  amount: number;
  description: string;
  status: string;
  createdByName: string;
  createdAt: string;
};

export function ArenaFinancePage() {
  const { currentUser, state } = useCurrentUser();
  const csrfToken = state.csrfToken ?? currentUser?.csrfToken;
  const { lang } = useArenaUi();
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [entries, setEntries] = useState<FinanceEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [type, setType] = useState<"INCOME" | "EXPENSE">("INCOME");
  const [category, setCategory] = useState("TEAM_FEE");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const t = (th: string, en: string) => (lang === "th" ? th : en);
  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN";

  const loadFinance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumRes, listRes] = await Promise.all([
        fetch(`${getDefaultApiBaseUrl()}/finance/summary`, { credentials: "include" }),
        fetch(`${getDefaultApiBaseUrl()}/finance/entries`, { credentials: "include" })
      ]);
      if (sumRes.status === 403 || listRes.status === 403) {
        setError(
          t(
            "ต้องใช้สิทธิ์ SUPER_ADMIN หรือได้รับอนุมัติโมดูล finance.manage (ขอสิทธิ์ได้ที่หน้าโปรไฟล์)",
            "Requires SUPER_ADMIN or an active finance.manage grant (request access in Profile)."
          )
        );
        return;
      }
      if (sumRes.ok) {
        const json = (await sumRes.json()) as { data?: { summary?: FinanceSummary } };
        setSummary(json.data?.summary ?? null);
      }
      if (listRes.ok) {
        const json = (await listRes.json()) as { data?: { entries?: FinanceEntry[] } };
        setEntries(json.data?.entries ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadFinance();
  }, [loadFinance]);

  async function onCreateEntry(event: FormEvent) {
    event.preventDefault();
    setNotice(null);
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (csrfToken) headers["x-csrf-token"] = csrfToken;

    const res = await fetch(`${getDefaultApiBaseUrl()}/finance/entries`, {
      method: "POST",
      credentials: "include",
      headers,
      body: JSON.stringify({
        type,
        category,
        amount: Number(amount),
        description: description.trim()
      })
    });
    if (res.ok) {
      setAmount("");
      setDescription("");
      setNotice(t("บันทึกรายการการเงินเรียบร้อย", "Finance entry recorded."));
      void loadFinance();
    } else {
      setNotice(t("ไม่สามารถบันทึกรายการได้", "Failed to record finance entry."));
    }
  }

  async function onReviewEntry(id: string, action: "APPROVE" | "REJECT") {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (csrfToken) headers["x-csrf-token"] = csrfToken;
    await fetch(`${getDefaultApiBaseUrl()}/finance/entries/${encodeURIComponent(id)}/review`, {
      method: "POST",
      credentials: "include",
      headers,
      body: JSON.stringify({ action })
    });
    void loadFinance();
  }

  return (
    <div className="finora-home-stage">
      <div className="zenyvo-home-container">
        <div className="finora-kpi-header motion-stagger-enter">
          <div>
            <div className="finora-kpi-header-title-row">
              <h2 className="finora-kpi-header-title">
                {t("การเงินและบัญชีทัวร์นาเมนต์", "Tournament Finance & Ledger")}
              </h2>
              <span className="finora-live-badge">
                <span className="motion-live-dot" aria-hidden="true" />
                <span>{t("ระบบบัญชีโปร่งใส", "Audited Ledger")}</span>
              </span>
            </div>
            <p className="finora-kpi-header-sub">
              {t(
                "สรุปรายรับ-รายจ่าย เงินสนับสนุน และตรวจสอบอนุมัติรายการโดย Super Admin",
                "Income, expenses, sponsor funds, and Super Admin review ledger."
              )}
            </p>
          </div>
          <div className="finora-kpi-header-actions">
            <a className="finora-header-cta is-secondary tactile-btn" href="/sponsors">
              <span>{t("ผู้สนับสนุน", "Sponsors")}</span>
            </a>
            <a className="finora-header-cta is-secondary tactile-btn" href="/donations">
              <span>{t("ทำเนียบผู้บริจาค", "Donors")}</span>
            </a>
          </div>
        </div>

        {loading ? (
          <section className="panel">
            <p className="finora-kpi-sub">{t("กำลังโหลดข้อมูลการเงิน...", "Loading finance ledger...")}</p>
          </section>
        ) : error ? (
          <section className="panel">
            <p className="error">{error}</p>
            <a className="finora-header-cta is-primary tactile-btn" href="/profile">
              {t("ไปหน้าขอสิทธิ์ชั่วคราว", "Go to Profile Permission Request")}
            </a>
          </section>
        ) : (
          <>
            {summary ? (
              <section className="finora-kpi-section">
                <div className="finora-kpi-grid">
                  <article className="finora-kpi-card motion-glass-interactive">
                    <div className="finora-kpi-card-top">
                      <span className="finora-kpi-label">{t("รายรับรวม", "Total Income")}</span>
                      <span className="finora-kpi-icon" aria-hidden="true">💚</span>
                    </div>
                    <p className="finora-kpi-value tone-emerald">
                      ฿{summary.totalIncome.toLocaleString()}
                    </p>
                  </article>

                  <article className="finora-kpi-card motion-glass-interactive">
                    <div className="finora-kpi-card-top">
                      <span className="finora-kpi-label">{t("รายจ่ายรวม", "Total Expense")}</span>
                      <span className="finora-kpi-icon" aria-hidden="true">🧾</span>
                    </div>
                    <p className="finora-kpi-value">฿{summary.totalExpense.toLocaleString()}</p>
                  </article>

                  <article className="finora-kpi-card motion-glass-interactive">
                    <div className="finora-kpi-card-top">
                      <span className="finora-kpi-label">{t("ยอดคงเหลือสุทธิ", "Net Balance")}</span>
                      <span className="finora-kpi-icon" aria-hidden="true">💰</span>
                    </div>
                    <p className="finora-kpi-value tone-cyan">
                      ฿{summary.netBalance.toLocaleString()}
                    </p>
                  </article>

                  <article className="finora-kpi-card motion-glass-interactive">
                    <div className="finora-kpi-card-top">
                      <span className="finora-kpi-label">{t("จำนวนรายการ", "Entries")}</span>
                      <span className="finora-kpi-icon" aria-hidden="true">📑</span>
                    </div>
                    <p className="finora-kpi-value tone-sky">{summary.entryCount}</p>
                  </article>
                </div>
              </section>
            ) : null}

            <section className="panel">
              <h3>{t("บันทึกรายรับ-รายจ่ายใหม่", "Record Finance Entry")}</h3>
              <form onSubmit={onCreateEntry} className="form-grid" style={{ maxWidth: 520 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <select value={type} onChange={(e) => setType(e.target.value as "INCOME" | "EXPENSE")}>
                    <option value="INCOME">INCOME — รายรับ</option>
                    <option value="EXPENSE">EXPENSE — รายจ่าย</option>
                  </select>
                  <select value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="TEAM_FEE">TEAM_FEE</option>
                    <option value="SPONSOR_FUND">SPONSOR_FUND</option>
                    <option value="DONATION">DONATION</option>
                    <option value="VENUE_RENTAL">VENUE_RENTAL</option>
                    <option value="REFEREE_PAY">REFEREE_PAY</option>
                    <option value="EQUIPMENT">EQUIPMENT</option>
                    <option value="OTHER">OTHER</option>
                  </select>
                </div>
                <input
                  type="number"
                  min={1}
                  placeholder={t("จำนวนเงิน (บาท)", "Amount (THB)")}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
                <input
                  placeholder={t("รายละเอียดรายการ", "Description")}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                />
                <button type="submit" className="finora-header-cta is-primary tactile-btn">
                  {t("บันทึกรายการ", "Save Entry")}
                </button>
                {notice ? <p className="finora-kpi-sub">{notice}</p> : null}
              </form>
            </section>

            <section className="panel">
              <h3>{t("รายการบัญชีทั้งหมด", "Ledger Entries")}</h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{t("ประเภท", "Type")}</th>
                      <th>{t("หมวดหมู่", "Category")}</th>
                      <th>{t("รายละเอียด", "Description")}</th>
                      <th>{t("ยอดเงิน", "Amount")}</th>
                      <th>{t("สถานะ", "Status")}</th>
                      {isSuperAdmin ? <th>{t("ตรวจสอบ", "Review")}</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((e) => (
                      <tr key={e.id}>
                        <td><span className="finora-live-badge">{e.type}</span></td>
                        <td>{e.category}</td>
                        <td>{e.description}</td>
                        <td>฿{e.amount.toLocaleString()}</td>
                        <td><span className="finora-live-badge">{e.status}</span></td>
                        {isSuperAdmin ? (
                          <td style={{ display: "flex", gap: 8 }}>
                            <button
                              type="button"
                              className="finora-header-cta is-primary tactile-btn"
                              onClick={() => void onReviewEntry(e.id, "APPROVE")}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="finora-header-cta is-secondary tactile-btn"
                              onClick={() => void onReviewEntry(e.id, "REJECT")}
                            >
                              Reject
                            </button>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
