import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { AlertTriangle, ShieldCheck, Building2 } from "lucide-react";

// ============================================================
// FEATURE FLAGS — single source of truth
// Replace these defaults with values from LaunchDarkly later.
// ============================================================
export type FeatureFlags = {
  enhancedFraudDetection: boolean;
  bulkPaymentApproval: boolean;
  paymentLimitThreshold: number;
  dashboardTheme: "light" | "dark";
  newApprovalWorkflow: boolean;
};

export const defaultFeatureFlags: FeatureFlags = {
  enhancedFraudDetection: false,
  bulkPaymentApproval: false,
  paymentLimitThreshold: 10000,
  dashboardTheme: "light",
  newApprovalWorkflow: false,
};

const FLAGS_API_BASE = "http://localhost:3001/api/flags";

type ApiFlags = {
  "enhanced-fraud-detection"?: boolean;
  "bulk-payment-approval"?: boolean;
  "payment-limit-threshold"?: number;
  "dashboard-theme"?: "light" | "dark";
  "new-approval-workflow"?: boolean;
  // Allow camelCase too in case the backend already normalises
  enhancedFraudDetection?: boolean;
  bulkPaymentApproval?: boolean;
  paymentLimitThreshold?: number;
  dashboardTheme?: "light" | "dark";
  newApprovalWorkflow?: boolean;
  [key: string]: unknown;
};

const toBool = (v: unknown, fallback: boolean): boolean => {
  if (typeof v === "boolean") return v;
  if (typeof v === "string") return v.toLowerCase() === "true";
  if (typeof v === "number") return v !== 0;
  return fallback;
};

const toNum = (v: unknown, fallback: number): number => {
  if (typeof v === "number" && !Number.isNaN(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v))) return Number(v);
  return fallback;
};

const toTheme = (v: unknown, fallback: "light" | "dark"): "light" | "dark" =>
  v === "dark" || v === "light" ? v : fallback;

const pick = (api: ApiFlags, kebab: string, camel: string): unknown =>
  api[kebab] !== undefined ? api[kebab] : api[camel];

const mapFlags = (api: ApiFlags): FeatureFlags => ({
  enhancedFraudDetection: toBool(
    pick(api, "enhanced-fraud-detection", "enhancedFraudDetection"),
    defaultFeatureFlags.enhancedFraudDetection,
  ),
  bulkPaymentApproval: toBool(
    pick(api, "bulk-payment-approval", "bulkPaymentApproval"),
    defaultFeatureFlags.bulkPaymentApproval,
  ),
  paymentLimitThreshold: toNum(
    pick(api, "payment-limit-threshold", "paymentLimitThreshold"),
    defaultFeatureFlags.paymentLimitThreshold,
  ),
  dashboardTheme: toTheme(
    pick(api, "dashboard-theme", "dashboardTheme"),
    defaultFeatureFlags.dashboardTheme,
  ),
  newApprovalWorkflow: toBool(
    pick(api, "new-approval-workflow", "newApprovalWorkflow"),
    defaultFeatureFlags.newApprovalWorkflow,
  ),
});

// ============================================================
// Demo users (LaunchDarkly targeting keys)
// ============================================================
const users = [
  { name: "Humza Ahmad", role: "Admin / Demo Presenter", userKey: "humza-admin" },
  { name: "Sarah Chen", role: "QA Engineer", userKey: "sarah-qa" },
  { name: "James Okafor", role: "Senior Operations Manager", userKey: "james-ops" },
  { name: "Emma Walsh", role: "Junior Operations Analyst", userKey: "emma-junior" },
  { name: "Apex Holdings", role: "Corporate Premium", userKey: "corp-premium-01" },
  { name: "Bright & Co", role: "Corporate Standard", userKey: "corp-standard-01" },
  { name: "Alex Morgan", role: "Retail Customer", userKey: "retail-01" },
];

type Status = "Pending" | "Approved" | "Rejected" | "In Review";

interface Payment {
  id: string;
  sender: string;
  recipient: string;
  amount: number;
  risk: number;
  status: Status;
}

const initialPayments: Payment[] = [
  { id: "PMT-10241", sender: "Alex Morgan", recipient: "British Gas", amount: 142.5, risk: 8, status: "Pending" },
  { id: "PMT-10242", sender: "Lara Singh", recipient: "Thames Water", amount: 89.0, risk: 5, status: "Pending" },
  { id: "PMT-10243", sender: "Bright & Co", recipient: "Office Supplies Ltd", amount: 2450.0, risk: 18, status: "Pending" },
  { id: "PMT-10244", sender: "Apex Holdings", recipient: "Goldline Logistics", amount: 48250.0, risk: 22, status: "Pending" },
  { id: "PMT-10245", sender: "Northwind Ltd", recipient: "Unknown Beneficiary", amount: 15820.0, risk: 84, status: "In Review" },
  { id: "PMT-10246", sender: "Apex Holdings", recipient: "Sterling Capital", amount: 125000.0, risk: 41, status: "Pending" },
  { id: "PMT-10247", sender: "Alex Morgan", recipient: "Spotify UK", amount: 11.99, risk: 2, status: "Pending" },
  { id: "PMT-10248", sender: "Bright & Co", recipient: "HMRC", amount: 7820.45, risk: 12, status: "Pending" },
  { id: "PMT-10249", sender: "Helena Brooks", recipient: "Crypto Exchange XYZ", amount: 9500.0, risk: 92, status: "In Review" },
  { id: "PMT-10250", sender: "Mason Reid", recipient: "Argos", amount: 320.0, risk: 6, status: "Pending" },
  { id: "PMT-10251", sender: "Apex Holdings", recipient: "Meridian Payroll", amount: 86400.0, risk: 9, status: "Pending" },
  { id: "PMT-10252", sender: "Bright & Co", recipient: "AWS EMEA", amount: 1840.0, risk: 11, status: "Pending" },
  { id: "PMT-10253", sender: "Alex Morgan", recipient: "Transfer to Self", amount: 250.0, risk: 4, status: "Pending" },
  { id: "PMT-10254", sender: "Quantum Ventures", recipient: "Offshore Holdings BV", amount: 220000.0, risk: 76, status: "In Review" },
  { id: "PMT-10255", sender: "Lara Singh", recipient: "EE Mobile", amount: 38.0, risk: 3, status: "Pending" },
];

function riskBadge(score: number) {
  if (score >= 70) return <Badge className="bg-destructive text-destructive-foreground">High {score}</Badge>;
  if (score >= 30) return <Badge className="bg-amber-500/90 text-white hover:bg-amber-500/90">Med {score}</Badge>;
  return <Badge variant="secondary">Low {score}</Badge>;
}

function statusBadge(s: Status) {
  const map: Record<Status, string> = {
    Pending: "bg-muted text-foreground",
    Approved: "bg-emerald-600 text-white",
    Rejected: "bg-destructive text-destructive-foreground",
    "In Review": "bg-sky-600 text-white",
  };
  return <Badge className={map[s]}>{s}</Badge>;
}

const gbp = (n: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(n);

export default function Dashboard() {
  const [currentUserKey, setCurrentUserKey] = useState(users[0].userKey);
  const [payments, setPayments] = useState<Payment[]>(initialPayments);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [comments, setComments] = useState<Record<string, string>>({});
  const [featureFlags, setFeatureFlags] = useState<FeatureFlags>(defaultFeatureFlags);
  const [fetchStatus, setFetchStatus] = useState<"idle" | "success" | "failed">("idle");
  const [lastFetchTime, setLastFetchTime] = useState<string | null>(null);
  const [rawFlags, setRawFlags] = useState<ApiFlags | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const fetchFlags = async () => {
      try {
        const res = await fetch(`${FLAGS_API_BASE}/${currentUserKey}`);
        if (!res.ok) {
          if (!cancelled) {
            setFetchStatus("failed");
            setLastFetchTime(new Date().toLocaleTimeString());
            setFetchError(`HTTP ${res.status}`);
          }
          return;
        }
        const data = (await res.json()) as ApiFlags;
        if (!cancelled) {
          const mapped = mapFlags(data);
          console.log("[LD] fetched flags for", currentUserKey, data, "→ mapped:", mapped);
          setFeatureFlags(mapped);
          setRawFlags(data);
          setFetchStatus("success");
          setLastFetchTime(new Date().toLocaleTimeString());
          setFetchError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setFetchStatus("failed");
          setLastFetchTime(new Date().toLocaleTimeString());
          setFetchError(err instanceof Error ? err.message : "Network error");
        }
      }
    };
    fetchFlags();
    const interval = setInterval(fetchFlags, 2000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [currentUserKey]);

  const currentUser = users.find((u) => u.userKey === currentUserKey)!;
  const isDark = featureFlags.dashboardTheme === "dark";

  const updateStatus = (id: string, status: Status) =>
    setPayments((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)));

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const pendingIds = useMemo(
    () => payments.filter((p) => p.status === "Pending").map((p) => p.id),
    [payments],
  );
  const allSelected = selected.size > 0 && pendingIds.every((id) => selected.has(id));

  const toggleAll = () => {
    setSelected(allSelected ? new Set() : new Set(pendingIds));
  };

  const approveSelected = () => {
    setPayments((prev) =>
      prev.map((p) => (selected.has(p.id) ? { ...p, status: "Approved" as Status } : p)),
    );
    setSelected(new Set());
  };

  const overLimit = (amount: number) => amount > featureFlags.paymentLimitThreshold;

  return (
    <div className={isDark ? "dark" : ""}>
      <div className="min-h-screen bg-background text-foreground">
        {/* Header */}
        <header className="border-b border-border bg-card">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-semibold tracking-tight">Meridian Bank</h1>
                <p className="text-xs text-muted-foreground">Payments Approval Console</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="hidden text-right sm:block">
                <div className="text-sm font-medium">{currentUser.name}</div>
                <div className="text-xs text-muted-foreground">{currentUser.role}</div>
              </div>
              <Select value={currentUserKey} onValueChange={setCurrentUserKey}>
                <SelectTrigger className="w-[240px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {users.map((u) => (
                    <SelectItem key={u.userKey} value={u.userKey}>
                      {u.name} — {u.role}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-6 py-8">
          {fetchStatus === "failed" && (
            <div className="mb-6 flex items-start gap-3 rounded-md border border-amber-500/40 bg-amber-500/10 p-4">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-600" />
              <div>
                <div className="font-semibold text-amber-700 dark:text-amber-400">
                  Unable to reach LaunchDarkly backend at http://localhost:3001
                </div>
                {fetchError && (
                  <p className="text-sm text-muted-foreground">{fetchError}</p>
                )}
              </div>
            </div>
          )}
          {/* (a) Fraud detection alert — flag: enhanced-fraud-detection */}
          {featureFlags.enhancedFraudDetection && (
            <div className="mb-6 flex items-start gap-3 rounded-md border border-destructive/30 bg-destructive/10 p-4">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-destructive" />
              <div>
                <div className="font-semibold text-destructive">Enhanced fraud detection active</div>
                <p className="text-sm text-muted-foreground">
                  3 high-risk payments require additional review before approval.
                </p>
              </div>
            </div>
          )}

          {/* Top stats row */}
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                Pending Payments
              </div>
              <div className="mt-1 text-2xl font-semibold">
                {payments.filter((p) => p.status === "Pending").length}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                In Review
              </div>
              <div className="mt-1 text-2xl font-semibold">
                {payments.filter((p) => p.status === "In Review").length}
              </div>
            </div>
            {/* (c) Max payment limit — flag: payment-limit-threshold */}
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5" />
                Max Payment Limit
              </div>
              <div className="mt-1 text-2xl font-semibold">
                {gbp(featureFlags.paymentLimitThreshold)}
              </div>
            </div>
          </div>

          {/* (b) Bulk approval — flag: bulk-payment-approval */}
          {featureFlags.bulkPaymentApproval && (
            <div className="mb-4 flex items-center justify-between rounded-md border border-border bg-card p-3">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={allSelected} onCheckedChange={toggleAll} />
                Select all pending
              </label>
              <Button onClick={approveSelected} disabled={selected.size === 0}>
                Approve Selected ({selected.size})
              </Button>
            </div>
          )}

          {/* Payments table */}
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    {featureFlags.bulkPaymentApproval && <th className="px-4 py-3 w-10"></th>}
                    <th className="px-4 py-3">Payment ID</th>
                    <th className="px-4 py-3">Sender</th>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Risk</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => {
                    const blocked = overLimit(p.amount);
                    const disabled = p.status !== "Pending";
                    return (
                      <tr key={p.id} className="border-t border-border align-top">
                        {featureFlags.bulkPaymentApproval && (
                          <td className="px-4 py-3">
                            <Checkbox
                              checked={selected.has(p.id)}
                              onCheckedChange={() => toggle(p.id)}
                              disabled={disabled}
                            />
                          </td>
                        )}
                        <td className="px-4 py-3 font-mono text-xs">{p.id}</td>
                        <td className="px-4 py-3">{p.sender}</td>
                        <td className="px-4 py-3">{p.recipient}</td>
                        <td className="px-4 py-3 text-right font-medium">
                          {gbp(p.amount)}
                          {blocked && (
                            <div className="text-[10px] uppercase text-destructive">
                              Over limit
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">{riskBadge(p.risk)}</td>
                        <td className="px-4 py-3">{statusBadge(p.status)}</td>
                        <td className="px-4 py-3">
                          {/* (e) New approval workflow — flag: new-approval-workflow */}
                          {featureFlags.newApprovalWorkflow ? (
                            <div className="flex flex-col items-end gap-2">
                              <Badge variant="outline" className="text-[10px]">
                                Audit: {p.status === "Pending" ? "Awaiting initiation" : p.status}
                              </Badge>
                              <Textarea
                                placeholder="Add approval comment…"
                                className="h-16 w-64 text-xs"
                                value={comments[p.id] ?? ""}
                                onChange={(e) =>
                                  setComments((c) => ({ ...c, [p.id]: e.target.value }))
                                }
                                disabled={disabled}
                              />
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={disabled}
                                  onClick={() => updateStatus(p.id, "Rejected")}
                                >
                                  Reject
                                </Button>
                                <Button
                                  size="sm"
                                  disabled={disabled || blocked}
                                  onClick={() => updateStatus(p.id, "In Review")}
                                >
                                  Initiate Approval
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={disabled}
                                onClick={() => updateStatus(p.id, "Rejected")}
                              >
                                Reject
                              </Button>
                              <Button
                                size="sm"
                                disabled={disabled || blocked}
                                onClick={() => updateStatus(p.id, "Approved")}
                              >
                                Approve
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </main>

        <footer className="border-t border-border bg-card">
          <div className="mx-auto max-w-7xl px-6 py-4">
            <div className="text-center text-xs text-muted-foreground">
              Demo prepared by Humza Ahmad · Powered by LaunchDarkly
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}