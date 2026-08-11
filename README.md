import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Plus, Trash2, TrendingUp, TrendingDown, X, Loader2, Wallet,
  ArrowUpRight, ArrowDownRight, PiggyBank,
} from "lucide-react";

const API_BASE = "/api";

const PALETTE = ["#3B82F6", "#8B5CF6", "#EC4899", "#F59E0B", "#10B981", "#06B6D4", "#F97316", "#6366F1"];
const colorFor = (idx) => PALETTE[idx % PALETTE.length];

const fmt = (n) =>
  Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const todayStr = () => new Date().toISOString().slice(0, 10);

async function api(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

function Ring({ percent, color, size = 44, stroke = 5 }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, percent));
  const dash = (clamped / 100) * c;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#ECECEC" strokeWidth={stroke} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
        strokeDasharray={`${dash} ${c - dash}`} strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="53%" textAnchor="middle" fontSize="11" fontWeight="700" fill="#111">
        {Math.round(clamped)}%
      </text>
    </svg>
  );
}

function Donut({ segments, size = 176, stroke = 24, centerValue, centerLabel }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const total = segments.reduce((s, x) => s + x.value, 0);
  let cumulative = 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {total === 0 && (
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#ECECEC" strokeWidth={stroke} />
      )}
      {segments.map((seg, i) => {
        const frac = total > 0 ? seg.value / total : 0;
        const dash = frac * c;
        const offset = cumulative * c;
        cumulative += frac;
        if (frac <= 0) return null;
        return (
          <circle
            key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={seg.color} strokeWidth={stroke}
            strokeDasharray={`${dash} ${c - dash}`} strokeDashoffset={-offset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        );
      })}
      <text x="50%" y="46%" textAnchor="middle" fontSize="24" fontWeight="800" fill="#111">
        {`$${fmt(centerValue)}`}
      </text>
      <text x="50%" y="62%" textAnchor="middle" fontSize="11" fill="#8A8A8A" letterSpacing="0.04em">
        {centerLabel}
      </text>
    </svg>
  );
}

export default function App() {
  const [categories, setCategories] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [actionError, setActionError] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [formType, setFormType] = useState("expense");
  const [formAmount, setFormAmount] = useState("");
  const [formCategory, setFormCategory] = useState("");
  const [formNote, setFormNote] = useState("");
  const [formDate, setFormDate] = useState(todayStr());

  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatAmount, setNewCatAmount] = useState("");

  const [txFilter, setTxFilter] = useState("all");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [cats, txs] = await Promise.all([api("/categories"), api("/transactions")]);
      setCategories(cats);
      setTransactions(txs);
    } catch (e) {
      setLoadError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  useEffect(() => {
    if (formCategory === "" && categories.length > 0) setFormCategory(categories[0].id);
  }, [categories]); // eslint-disable-line

  const spentByCategory = useMemo(() => {
    const map = {};
    for (const c of categories) map[c.id] = 0;
    for (const t of transactions) {
      if (t.type === "expense" && map[t.categoryId] !== undefined) map[t.categoryId] += t.amount;
    }
    return map;
  }, [categories, transactions]);

  const totalAllocated = useMemo(() => categories.reduce((s, c) => s + c.allocated, 0), [categories]);
  const totalSpent = useMemo(
    () => transactions.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0),
    [transactions]
  );
  const totalGained = useMemo(
    () => transactions.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0),
    [transactions]
  );
  const netBalance = totalGained - totalSpent;

  const donutSegments = useMemo(
    () => categories.map((c, i) => ({ value: spentByCategory[c.id] || 0, color: colorFor(i), label: c.name })),
    [categories, spentByCategory]
  );

  const sortedTransactions = useMemo(
    () => [...transactions].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    [transactions]
  );
  const filteredTransactions = useMemo(
    () => sortedTransactions.filter((t) => txFilter === "all" || t.type === txFilter),
    [sortedTransactions, txFilter]
  );

  const catName = (id) => categories.find((c) => c.id === id)?.name || "\u2014";
  const catIndex = (id) => categories.findIndex((c) => c.id === id);

  const resetForm = () => {
    setFormType("expense");
    setFormAmount("");
    setFormCategory(categories[0]?.id || "");
    setFormNote("");
    setFormDate(todayStr());
    setShowForm(false);
  };

  const openForm = (type) => { setFormType(type); setShowForm(true); };

  const addTransaction = async () => {
    const amt = parseFloat(formAmount);
    if (!amt || amt <= 0) return;
    setActionError(null);
    try {
      const created = await api("/transactions", {
        method: "POST",
        body: JSON.stringify({
          type: formType,
          amount: amt,
          categoryId: formType === "expense" ? formCategory : null,
          note: formNote.trim(),
          date: formDate || todayStr(),
        }),
      });
      setTransactions((prev) => [created, ...prev]);
      resetForm();
    } catch (e) {
      setActionError(e.message);
    }
  };

  const deleteTransaction = async (id) => {
    const prev = transactions;
    setTransactions(transactions.filter((t) => t.id !== id));
    try {
      await api(`/transactions/${id}`, { method: "DELETE" });
    } catch (e) {
      setActionError(e.message);
      setTransactions(prev);
    }
  };

  const updateAllocated = async (id, value) => {
    const val = parseFloat(value);
    const allocated = isNaN(val) ? 0 : val;
    const prev = categories;
    setCategories(categories.map((c) => (c.id === id ? { ...c, allocated } : c)));
    try {
      await api(`/categories/${id}`, { method: "PATCH", body: JSON.stringify({ allocated }) });
    } catch (e) {
      setActionError(e.message);
      setCategories(prev);
    }
  };

  const addCategory = async () => {
    const name = newCatName.trim();
    const allocated = parseFloat(newCatAmount) || 0;
    if (!name) return;
    setActionError(null);
    try {
      const created = await api("/categories", { method: "POST", body: JSON.stringify({ name, allocated }) });
      setCategories((prev) => [...prev, created]);
      setNewCatName("");
      setNewCatAmount("");
      setShowAddCategory(false);
    } catch (e) {
      setActionError(e.message);
    }
  };

  const removeCategory = async (id) => {
    const prev = categories;
    setCategories(categories.filter((c) => c.id !== id));
    try {
      await api(`/categories/${id}`, { method: "DELETE" });
    } catch (e) {
      setActionError(e.message);
      setCategories(prev);
    }
  };

  if (loading) {
    return (
      <div style={s.loadingWrap}>
        <Loader2 size={20} style={{ animation: "spin 1s linear infinite" }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (loadError) {
    return (
      <div style={s.loadingWrap}>
        <div style={{ textAlign: "center" }}>
          <p>Couldn't reach the API.</p>
          <p style={{ color: "#8A8A8A", fontSize: 13 }}>{loadError}</p>
          <button className="mt-btn" style={s.blockBtn} onClick={loadAll}>Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div style={s.page}>
      <style>{`
        * { box-sizing: border-box; }
        body { margin: 0; font-family: Helvetica, Arial, sans-serif; }
        .mt-input, .mt-select {
          font-family: inherit; font-size: 14px; padding: 9px 10px;
          border: 2px solid #111; border-radius: 0; background: #FFF; color: #111; width: 100%;
        }
        .mt-input:focus, .mt-select:focus { outline: none; box-shadow: 3px 3px 0 #111; }
        .mt-btn { font-family: inherit; cursor: pointer; border: 2px solid #111; border-radius: 0; font-weight: 700; }
        .mt-row:hover { background: #F7F7F5; }
        .mt-grid { display: grid; grid-template-columns: 260px 1fr 260px; gap: 18px; align-items: start; }
        @media (max-width: 900px) { .mt-grid { grid-template-columns: 1fr; } }
        .mt-alloc-input { border: none; background: transparent; font-family: 'Courier New', monospace;
          text-align: right; width: 70px; font-size: 14px; font-weight: 700; color: #111; }
        .mt-alloc-input:focus { outline: none; border-bottom: 2px solid #111; }
      `}</style>

      <header style={s.hero}>
        <div style={s.heroIconBox}><Wallet size={22} color="#FFF" /></div>
        <div style={{ flex: 1 }}>
          <h1 style={s.heroTitle}>Money tracker</h1>
          <div style={s.heroSub}>{new Date().toLocaleDateString(undefined, { month: "long", year: "numeric" })}</div>
        </div>
        <div style={s.heroBalance}>
          <div style={s.heroBalanceLabel}>Net balance</div>
          <div style={{ ...s.heroBalanceValue, color: netBalance >= 0 ? "#4ADE80" : "#F87171" }}>
            {netBalance >= 0 ? "+" : "\u2212"}${fmt(netBalance)}
          </div>
        </div>
      </header>

      {actionError && <div style={s.errorBanner}>{actionError}</div>}

      <div className="mt-grid">
        <div>
          <div style={s.blackBar}>Quick actions</div>
          <div style={s.quickActions}>
            <button className="mt-btn" style={s.quickBtn} onClick={() => openForm("expense")}>
              <ArrowUpRight size={15} color="#DC2626" /> New expense
            </button>
            <button className="mt-btn" style={s.quickBtn} onClick={() => openForm("income")}>
              <ArrowDownRight size={15} color="#16A34A" /> New income
            </button>
            <button className="mt-btn" style={s.quickBtn} onClick={() => setShowAddCategory((v) => !v)}>
              <Plus size={15} /> New category
            </button>
          </div>

          <div style={{ ...s.blackBar, marginTop: 18 }}>Budgets</div>
          {showAddCategory && (
            <div style={s.addCatCard}>
              <input className="mt-input" placeholder="Category name" value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)} style={{ marginBottom: 8 }} />
              <input className="mt-input" placeholder="Allocated $" type="number" value={newCatAmount}
                onChange={(e) => setNewCatAmount(e.target.value)} style={{ marginBottom: 8 }} />
              <button className="mt-btn" style={s.blockBtn} onClick={addCategory}>Add category</button>
            </div>
          )}
          <div style={s.budgetList}>
            {categories.map((c, i) => {
              const spent = spentByCategory[c.id] || 0;
              const pct = c.allocated > 0 ? (spent / c.allocated) * 100 : 0;
              const remaining = c.allocated - spent;
              return (
                <div key={c.id} style={s.budgetCard}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <Ring percent={pct} color={pct > 100 ? "#DC2626" : colorFor(i)} />
                    <div style={{ flex: 1 }}>
                      <div style={s.budgetName}>{c.name}</div>
                      <div style={s.budgetSub}>
                        ${fmt(spent)} of $
                        <input className="mt-alloc-input" type="number" value={c.allocated}
                          onChange={(e) => updateAllocated(c.id, e.target.value)}
                          style={{ width: 50, textAlign: "left", fontWeight: 400, fontSize: 13 }} />
                      </div>
                      <div style={{ fontSize: 11, color: remaining < 0 ? "#DC2626" : "#8A8A8A", marginTop: 2 }}>
                        {remaining < 0 ? `$${fmt(remaining)} over` : `$${fmt(remaining)} left`}
                      </div>
                    </div>
                    <button aria-label={`Remove ${c.name}`} onClick={() => removeCategory(c.id)} style={s.iconBtn}>
                      <X size={13} color="#B3B3B3" />
                    </button>
                  </div>
                </div>
              );
            })}
            {categories.length === 0 && <div style={s.emptyState}>No categories yet.</div>}
          </div>
        </div>

        <div>
          <div style={s.blackBarRow}>
            <span>Transactions</span>
            <button className="mt-btn" style={s.smallLightBtn} onClick={() => openForm("expense")}>
              <Plus size={13} style={{ verticalAlign: -2, marginRight: 2 }} /> Add
            </button>
          </div>

          <div style={s.tabRow}>
            {[["all", "All"], ["expense", "Spent"], ["income", "Gained"]].map(([key, label]) => (
              <button key={key} className="mt-btn"
                style={txFilter === key ? s.tabActive : s.tabInactive}
                onClick={() => setTxFilter(key)}>{label}</button>
            ))}
          </div>

          {showForm && (
            <div style={s.formCard}>
              <div style={s.typeToggle}>
                <button className="mt-btn" onClick={() => setFormType("expense")}
                  style={formType === "expense" ? s.toggleActiveExpense : s.toggleInactive}>
                  <TrendingDown size={14} style={{ verticalAlign: -2, marginRight: 4 }} /> Spent
                </button>
                <button className="mt-btn" onClick={() => setFormType("income")}
                  style={formType === "income" ? s.toggleActiveIncome : s.toggleInactive}>
                  <TrendingUp size={14} style={{ verticalAlign: -2, marginRight: 4 }} /> Gained
                </button>
              </div>
              <div style={s.formGrid}>
                <div>
                  <label style={s.label}>Amount</label>
                  <input className="mt-input" type="number" placeholder="0.00" value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)} />
                </div>
                {formType === "expense" && (
                  <div>
                    <label style={s.label}>Category</label>
                    <select className="mt-select" value={formCategory} onChange={(e) => setFormCategory(e.target.value)}>
                      {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                )}
                <div>
                  <label style={s.label}>Date</label>
                  <input className="mt-input" type="date" value={formDate} onChange={(e) => setFormDate(e.target.value)} />
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={s.label}>Note (optional)</label>
                  <input className="mt-input" placeholder="What was this for?" value={formNote}
                    onChange={(e) => setFormNote(e.target.value)} />
                </div>
              </div>
              <div style={s.formActions}>
                <button className="mt-btn" style={s.ghostBtn} onClick={resetForm}>Cancel</button>
                <button className="mt-btn" style={s.blockBtn} onClick={addTransaction}>Save entry</button>
              </div>
            </div>
          )}

          <div style={s.txListCard}>
            {filteredTransactions.length === 0 && <div style={s.emptyState}>No transactions yet.</div>}
            {filteredTransactions.map((t) => {
              const idx = catIndex(t.categoryId);
              return (
                <div key={t.id} className="mt-row" style={s.txRow}>
                  <div style={{ ...s.txIconBox, background: t.type === "expense" ? "#FEE2E2" : "#DCFCE7" }}>
                    {t.type === "expense"
                      ? <ArrowUpRight size={15} color="#DC2626" />
                      : <ArrowDownRight size={15} color="#16A34A" />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={s.txTitle}>{t.note || (t.type === "expense" ? catName(t.categoryId) : "Income")}</div>
                    <div style={s.txMeta}>
                      {t.type === "expense" && (
                        <span style={{ ...s.tag, background: colorFor(idx) + "22", color: colorFor(idx) }}>
                          {catName(t.categoryId)}
                        </span>
                      )}
                      <span>{t.date}</span>
                    </div>
                  </div>
                  <div style={{
                    fontFamily: "'Courier New', monospace", fontSize: 14, fontWeight: 700,
                    color: t.type === "expense" ? "#DC2626" : "#16A34A", minWidth: 90, textAlign: "right",
                  }}>
                    {t.type === "expense" ? "\u2212" : "+"}${fmt(t.amount)}
                  </div>
                  <button aria-label="Delete entry" onClick={() => deleteTransaction(t.id)} style={s.iconBtn}>
                    <Trash2 size={14} color="#B3B3B3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <div style={s.blackBar}>Spending</div>
          <div style={s.donutCard}>
            <Donut segments={donutSegments} centerValue={totalSpent} centerLabel="Total spent" />
            <div style={s.legend}>
              {categories.map((c, i) => {
                const spent = spentByCategory[c.id] || 0;
                const pct = totalSpent > 0 ? Math.round((spent / totalSpent) * 100) : 0;
                return (
                  <div key={c.id} style={s.legendRow}>
                    <span style={{ ...s.legendDot, background: colorFor(i) }} />
                    <span style={{ flex: 1 }}>{c.name}</span>
                    <span style={{ color: "#8A8A8A" }}>{pct}%</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ ...s.blackBar, marginTop: 18 }}>Summary</div>
          <div style={s.summaryStack}>
            <div style={s.summaryLine}>
              <PiggyBank size={15} /> <span style={{ flex: 1 }}>Allocated</span>
              <b>${fmt(totalAllocated)}</b>
            </div>
            <div style={s.summaryLine}>
              <ArrowUpRight size={15} color="#DC2626" /> <span style={{ flex: 1 }}>Spent</span>
              <b style={{ color: "#DC2626" }}>${fmt(totalSpent)}</b>
            </div>
            <div style={s.summaryLine}>
              <ArrowDownRight size={15} color="#16A34A" /> <span style={{ flex: 1 }}>Gained</span>
              <b style={{ color: "#16A34A" }}>${fmt(totalGained)}</b>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const s = {
  page: { fontFamily: "Helvetica, Arial, sans-serif", background: "#FFFFFF", color: "#111111", maxWidth: 1080, margin: "0 auto", paddingBottom: 40 },
  loadingWrap: { display: "flex", alignItems: "center", justifyContent: "center", padding: "60px 0", color: "#8A8A8A", minHeight: "60vh" },
  hero: { display: "flex", alignItems: "center", gap: 16, background: "#111111", color: "#FFF", padding: "22px 22px", marginBottom: 22 },
  heroIconBox: { width: 44, height: 44, background: "#2A2A2A", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  heroTitle: { fontSize: 26, fontWeight: 800, margin: 0, letterSpacing: "-0.01em" },
  heroSub: { fontSize: 12, color: "#B3B3B3", marginTop: 2 },
  heroBalance: { textAlign: "right" },
  heroBalanceLabel: { fontSize: 11, color: "#B3B3B3", textTransform: "uppercase", letterSpacing: "0.06em" },
  heroBalanceValue: { fontFamily: "'Courier New', monospace", fontSize: 20, fontWeight: 800 },
  errorBanner: { fontSize: 13, background: "#FEE2E2", color: "#DC2626", padding: "8px 14px", margin: "0 22px 16px" },
  blackBar: { background: "#111", color: "#FFF", fontWeight: 700, fontSize: 13, padding: "8px 12px", letterSpacing: "0.02em" },
  blackBarRow: { background: "#111", color: "#FFF", fontWeight: 700, fontSize: 13, padding: "8px 12px", display: "flex", justifyContent: "space-between", alignItems: "center" },
  quickActions: { display: "flex", flexDirection: "column", gap: 8, padding: "10px 0" },
  quickBtn: { display: "flex", alignItems: "center", gap: 8, background: "#F4F4F2", border: "2px solid #111", padding: "9px 12px", fontSize: 13, textAlign: "left" },
  addCatCard: { border: "2px solid #111", borderTop: "none", padding: 12 },
  budgetList: { border: "2px solid #111", borderTop: "none" },
  budgetCard: { padding: "12px", borderBottom: "1px solid #EAEAEA" },
  budgetName: { fontSize: 14, fontWeight: 700 },
  budgetSub: { fontSize: 13, color: "#555", display: "flex", alignItems: "center", gap: 2 },
  iconBtn: { background: "none", border: "none", cursor: "pointer", padding: 4, display: "flex", alignSelf: "flex-start" },
  emptyState: { padding: "18px 12px", fontSize: 13, color: "#8A8A8A", textAlign: "center" },
  tabRow: { display: "flex", gap: 0, border: "2px solid #111", borderTop: "none" },
  tabActive: { flex: 1, padding: "8px 0", background: "#111", color: "#FFF", fontSize: 12, border: "none" },
  tabInactive: { flex: 1, padding: "8px 0", background: "#FFF", color: "#111", fontSize: 12, border: "none", borderRight: "1px solid #EAEAEA" },
  smallLightBtn: { background: "#FFF", color: "#111", border: "none", fontSize: 12, padding: "4px 8px" },
  formCard: { border: "2px solid #111", borderTop: "none", padding: 16 },
  typeToggle: { display: "flex", gap: 8, marginBottom: 14 },
  toggleActiveExpense: { padding: "7px 14px", background: "#DC2626", color: "#FFF", border: "2px solid #DC2626", fontSize: 13 },
  toggleActiveIncome: { padding: "7px 14px", background: "#16A34A", color: "#FFF", border: "2px solid #16A34A", fontSize: 13 },
  toggleInactive: { padding: "7px 14px", background: "#FFF", color: "#8A8A8A", border: "2px solid #DDD", fontSize: 13 },
  formGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 },
  label: { display: "block", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.05em", color: "#8A8A8A", marginBottom: 4 },
  formActions: { display: "flex", justifyContent: "flex-end", gap: 8 },
  ghostBtn: { padding: "7px 14px", background: "#FFF", color: "#111", border: "2px solid #DDD", fontSize: 13 },
  blockBtn: { padding: "9px 14px", background: "#111", color: "#FFF", border: "2px solid #111", fontSize: 13, width: "100%" },
  txListCard: { border: "2px solid #111", borderTop: "none" },
  txRow: { display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderBottom: "1px solid #EAEAEA" },
  txIconBox: { width: 30, height: 30, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  txTitle: { fontSize: 14, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  txMeta: { fontSize: 11, color: "#8A8A8A", display: "flex", alignItems: "center", gap: 6, marginTop: 2 },
  tag: { padding: "1px 6px", fontWeight: 700, fontSize: 10, textTransform: "uppercase", letterSpacing: "0.02em" },
  donutCard: { border: "2px solid #111", borderTop: "none", padding: 18, display: "flex", flexDirection: "column", alignItems: "center" },
  legend: { width: "100%", marginTop: 14, display: "flex", flexDirection: "column", gap: 6 },
  legendRow: { display: "flex", alignItems: "center", gap: 8, fontSize: 12 },
  legendDot: { width: 9, height: 9, borderRadius: "50%", flexShrink: 0 },
  summaryStack: { border: "2px solid #111", borderTop: "none", padding: 12, display: "flex", flexDirection: "column", gap: 10 },
  summaryLine: { display: "flex", alignItems: "center", gap: 8, fontSize: 13 },
};
