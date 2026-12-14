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

  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN";

  const loadFinance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumRes, listRes] = await Promise.all([
        fetch(`${getDefaultApiBaseUrl()}/api/v1/finance/summary`, { credentials: "include" }),
        fetch(`${getDefaultApiBaseUrl()}/api/v1/finance/entries`, { credentials: "include" })
      ]);
      if (sumRes.status === 403 || listRes.status === 403) {
        setError(
          lang === "th"
            ? "ต้องใช้สิทธิ์ SUPER_ADMIN หรือได้รับอนุมัติโมดูล finance.manage (ขอสิทธิ์ได้ที่หน้าโปรไฟล์)"
            : "Requires SUPER_ADMIN or an active finance.manage grant (request access in Profile)."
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

    const res = await fetch(`${getDefaultApiBaseUrl()}/api/v1/finance/entries`, {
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
      setNotice(lang === "th" ? "บันทึกรายการการเงินเรียบร้อย" : "Finance entry recorded.");
      void loadFinance();
    } else {
      setNotice(lang === "th" ? "ไม่สามารถบันทึกรายการได้" : "Failed to record finance entry.");
    }
  }

  async function onReviewEntry(id: string, action: "APPROVE" | "REJECT") {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (csrfToken) headers["x-csrf-token"] = csrfToken;
    await fetch(`${getDefaultApiBaseUrl()}/api/v1/finance/entries/${encodeURIComponent(id)}/review`, {
      method: "POST",
      credentials: "include",
      headers,
      body: JSON.stringify({ action })
    });
    void loadFinance();
  }

  return (
    <>
      <h1 className="arena-page-title">
        {lang === "th" ? "การเงินและบัญชีทัวร์นาเมนต์" : "Tournament Finance & Ledger"}
      </h1>

      {loading ? (
        <section className="arena-section-card">
          <p className="arena-command-sub">{lang === "th" ? "กำลังโหลดข้อมูลการเงิน..." : "Loading finance ledger..."}</p>
        </section>
      ) : error ? (
        <section className="arena-section-card">
          <p>{error}</p>
          <a className="arena-cta-btn" href="/profile">
            {lang === "th" ? "ไปหน้าขอสิทธิ์ชั่วคราว" : "Go to Profile Permission Request"}
          </a>
        </section>
      ) : (
        <>
          {summary ? (
            <section className="arena-kpi-grid">
              <article className="arena-kpi-card">
                <div className="arena-kpi-head">
                  <span>{lang === "th" ? "รายรับรวม" : "Total Income"}</span>
                  <span>💚</span>
                </div>
                <div className="arena-kpi-value arena-kpi-value--emerald">
                  ฿{summary.totalIncome.toLocaleString()}
                </div>
              </article>
              <article className="arena-kpi-card">
                <div className="arena-kpi-head">
                  <span>{lang === "th" ? "รายจ่ายรวม" : "Total Expense"}</span>
                  <span>🧾</span>
                </div>
                <div className="arena-kpi-value">฿{summary.totalExpense.toLocaleString()}</div>
              </article>
              <article className="arena-kpi-card">
                <div className="arena-kpi-head">
                  <span>{lang === "th" ? "ยอดคงเหลือสุทธิ" : "Net Balance"}</span>
                  <span>💰</span>
                </div>
                <div className="arena-kpi-value arena-kpi-value--cyan">
                  ฿{summary.netBalance.toLocaleString()}
                </div>
              </article>
              <article className="arena-kpi-card">
                <div className="arena-kpi-head">
                  <span>{lang === "th" ? "จำนวนรายการ" : "Entries"}</span>
                  <span>📑</span>
                </div>
                <div className="arena-kpi-value">{summary.entryCount}</div>
              </article>
            </section>
          ) : null}

          <section className="arena-section-card">
            <h3>{lang === "th" ? "บันทึกรายรับ-รายจ่ายใหม่" : "Record Finance Entry"}</h3>
            <form onSubmit={onCreateEntry} style={{ display: "grid", gap: 10, maxWidth: 520 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <select
                  className="arena-select"
                  value={type}
                  onChange={(e) => setType(e.target.value as "INCOME" | "EXPENSE")}
                >
                  <option value="INCOME">INCOME — รายรับ</option>
                  <option value="EXPENSE">EXPENSE — รายจ่าย</option>
                </select>
                <select
                  className="arena-select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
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
                className="arena-input"
                type="number"
                min={1}
                placeholder={lang === "th" ? "จำนวนเงิน (บาท)" : "Amount (THB)"}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
              <input
                className="arena-input"
                placeholder={lang === "th" ? "รายละเอียดรายการ" : "Description"}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
              <div>
                <button type="submit" className="arena-cta-btn">
                  {lang === "th" ? "บันทึกรายการ" : "Save Entry"}
                </button>
              </div>
              {notice ? <p className="arena-command-sub">{notice}</p> : null}
            </form>
          </section>

          <section className="arena-section-card">
            <h3>{lang === "th" ? "รายการบัญชีทั้งหมด" : "Ledger Entries"}</h3>
            <table className="arena-table">
              <thead>
                <tr>
                  <th>{lang === "th" ? "ประเภท" : "Type"}</th>
                  <th>{lang === "th" ? "หมวดหมู่" : "Category"}</th>
                  <th>{lang === "th" ? "รายละเอียด" : "Description"}</th>
                  <th>{lang === "th" ? "ยอดเงิน" : "Amount"}</th>
                  <th>{lang === "th" ? "สถานะ" : "Status"}</th>
                  {isSuperAdmin ? <th>{lang === "th" ? "ตรวจสอบ" : "Review"}</th> : null}
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <span className={`arena-badge ${e.type === "EXPENSE" ? "arena-badge--amber" : ""}`}>
                        {e.type}
                      </span>
                    </td>
                    <td>{e.category}</td>
                    <td>{e.description}</td>
                    <td>฿{e.amount.toLocaleString()}</td>
                    <td><span className="arena-badge">{e.status}</span></td>
                    {isSuperAdmin ? (
                      <td style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          className="arena-cta-btn"
                          onClick={() => void onReviewEntry(e.id, "APPROVE")}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="arena-ghost-btn"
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
          </section>
        </>
      )}
    </>
  );
}
