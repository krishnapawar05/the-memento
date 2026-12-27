import { useCallback, useEffect, useState, type FormEvent } from "react";
import { EmptyState, ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Card } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/forms";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { formatMoney } from "@/features/shop/api";
import type { AdminModuleKey } from "./modules-meta";
import { AdminCmsModuleView } from "./admin-cms-modules";

type AnyRow = Record<string, unknown>;

function DataTable({ label, headers, rows }: { label: string; headers: string[]; rows: Array<Array<string | number>> }) {
  if (rows.length === 0) {
    return <EmptyState title="No records yet" description="Database entries for this module will appear here." />;
  }
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label={label}>
      <table className="audit-table">
        <thead><tr>{headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((cells, rIdx) => (
            <tr key={rIdx}>{cells.map((val, cIdx) => <td key={cIdx}>{val}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SimpleListModule({
  endpoint,
  title,
  headers,
  mapRow,
  searchPlaceholder,
}: {
  endpoint: string;
  title: string;
  headers: string[];
  mapRow: (row: AnyRow) => Array<string | number>;
  searchPlaceholder?: string;
}) {
  const [items, setItems] = useState<AnyRow[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    setItems(null);
    setError("");
    apiRequest<{ items?: AnyRow[] }>(endpoint)
      .then((res) => setItems(Array.isArray(res) ? res : (res.items ?? [])))
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load records."));
  }, [endpoint]);

  const filtered = (items ?? []).filter((row) =>
    !query.trim() ? true : JSON.stringify(row).toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <Card className="account-panel">
      <div className="admin-toolbar">
        <h2>{title}</h2>
        {searchPlaceholder && (
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} />
        )}
      </div>
      {error && <ErrorState title="Access or load error" description={error} />}
      {!error && items === null && <LoadingState label={`Loading ${title.toLowerCase()}…`} />}
      {items !== null && <DataTable label={title} headers={headers} rows={filtered.map(mapRow)} />}
    </Card>
  );
}

type Listing = {
  id:string; name:string; status:string; updatedAt:string; slug:string; featured:boolean;
};
type CategoryOption = { id: string; name: string; slug: string };

function ProductPublishing() {
  const { csrfToken } = useAuth();
  const [items,setItems] = useState<Listing[]>([]);
  const [categories,setCategories] = useState<CategoryOption[]>([]);
  const [search,setSearch] = useState("");
  const [selected,setSelected] = useState("");
  const [message,setMessage] = useState("");
  const [saving,setSaving] = useState(false);
  const [creating,setCreating] = useState(false);
  const item = items.find(p=>p.id===selected);
  const loadProducts = useCallback(async () => {
    const records: Listing[] = [];
    let page: number | null = 1;
    while (page) {
      const data:{items:Listing[]; nextPage:number|null} = await apiRequest("/admin/products?page="+page);
      records.push(...data.items);
      page=data.nextPage;
    }
    setItems(records.sort((a,b)=>a.name.localeCompare(b.name)));
  }, []);
  useEffect(()=>{
    loadProducts().catch(()=>{setMessage("Unable to load products.");});
    apiRequest<{items:CategoryOption[]}>("/admin/product-categories?page=1")
      .then((res)=>setCategories(res.items))
      .catch(()=>{});
  },[loadProducts]);
  async function createProduct(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!csrfToken) return;
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const name = String(form.get("newName") ?? "").trim();
    const rawSlug = String(form.get("newSlug") ?? "").trim().toLowerCase() || name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
    const categoryId = String(form.get("newCategoryId") ?? "");
    const statusVal = String(form.get("newStatus") ?? "DRAFT");
    const reason = String(form.get("newReason") ?? "").trim();
    const priceRupees = Number(form.get("newPrice") ?? 0);
    const onHand = Math.max(0, Math.floor(Number(form.get("newStock") ?? 0)));
    const sku = String(form.get("newSku") ?? "").trim().toUpperCase() || `MEM-${rawSlug.slice(0,18).toUpperCase()}`;
    const size = String(form.get("newSize") ?? "Standard").trim();
    const material = String(form.get("newMaterial") ?? "Premium").trim();
    setCreating(true);
    setMessage("");
    try {
      const prodRes = await fetch("/api/v1/admin/products", {
        method: "POST",
        headers: {"Content-Type":"application/json","X-CSRF-Token":csrfToken,"X-Change-Reason":reason},
        body: JSON.stringify({
          slug: rawSlug,
          name,
          subtitle: String(form.get("newSubtitle") ?? name).trim(),
          description: String(form.get("newDescription") ?? `${name} crafted by THE MEMENTO.`).trim(),
          categoryId,
          position: items.length,
          status: statusVal,
          customisable: form.get("newCustomisable") === "on",
          featured: form.get("newFeatured") === "on",
          tags: [],
        }),
      });
      if (!prodRes.ok) {
        const err = await prodRes.json().catch(()=>({}));
        setMessage(err?.error?.message ?? "Could not create product.");
        return;
      }
      const created: Listing = await prodRes.json();
      if (priceRupees > 0) {
        const varRes = await fetch("/api/v1/admin/product-variants", {
          method: "POST",
          headers: {"Content-Type":"application/json","X-CSRF-Token":csrfToken,"X-Change-Reason":reason},
          body: JSON.stringify({
            productId: created.id,
            sku,
            label: `${size} · ${material}`,
            size,
            colour: "Natural",
            colourHex: "#E8DED2",
            material,
            priceMinor: Math.round(priceRupees * 100),
            currency: "INR",
            position: 0,
            status: statusVal,
          }),
        });
        if (varRes.ok && onHand > 0) {
          const variant: { id: string } = await varRes.json();
          const invRes = await fetch("/api/v1/admin/inventory?page=1");
          if (invRes.ok) {
            const invPage: { items: Array<{ variantId: string; updatedAt: string }> } = await invRes.json();
            const invRow = invPage.items.find((r)=>r.variantId===variant.id);
            if (invRow) {
              await fetch("/api/v1/admin/inventory/"+variant.id, {
                method: "PUT",
                headers: {"Content-Type":"application/json","If-Match":'"'+invRow.updatedAt+'"',"X-CSRF-Token":csrfToken,"X-Change-Reason":reason},
                body: JSON.stringify({ onHand, reorderPoint: 5 }),
              });
            }
          }
        }
      }
      formEl.reset();
      await loadProducts();
      setMessage(`Created "${created.name}" (${statusVal}) and recorded audit entry.`);
    } catch { setMessage("Could not create the product."); }
    finally { setCreating(false); }
  }
  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!item || !csrfToken) return;
    const form=new FormData(event.currentTarget);
    setSaving(true);
    setMessage("");
    try {
      const body = Object.fromEntries(Object.entries(item).filter(([key])=>[
        "slug","subtitle","description","categoryId","position","featured","trending","bestSeller",
        "newArrival","tags","seoTitle","seoDescription","customisable",
      ].includes(key)));
      const res=await fetch("/api/v1/admin/products/"+item.id,{
        method:"PUT",
        headers:{"Content-Type":"application/json","If-Match":'"'+item.updatedAt+'"',
          "X-CSRF-Token":csrfToken,"X-Change-Reason":String(form.get("reason"))},
        body:JSON.stringify({...body,name:form.get("name"),status:form.get("status")}),
      });
      if(!res.ok) {
        setMessage(res.status===412?"This product changed. Refresh before editing.":"Could not save. Check your access and fields.");
        return;
      }
      const updated:Listing=await res.json();
      setItems(rows=>rows.map(row=>row.id===updated.id?updated:row));
      setMessage("Product saved.");
      setSelected("");
    } catch {setMessage("Could not save the product.");}
    finally {setSaving(false);}
  }
  return <Card className="account-panel">
    <h2>Storefront publishing & creation</h2>
    <details className="mb-4">
      <summary className="text-link">Create new product</summary>
      <form className="grid gap-3 mt-3" onSubmit={createProduct}>
        <label>New product name<Input name="newName" required maxLength={120}/></label>
        <label>URL slug (optional)<Input name="newSlug" maxLength={90} placeholder="auto-generated from name"/></label>
        <label>Category<select className="ui-input" name="newCategoryId" required defaultValue="">
          <option value="" disabled>Select category</option>
          {categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
        </select></label>
        <label>Subtitle<Input name="newSubtitle" required maxLength={500}/></label>
        <label>Description<Input name="newDescription" required maxLength={2000}/></label>
        <label>Initial variant price (₹)<Input name="newPrice" type="number" min={1} step="1" defaultValue="999"/></label>
        <label>Initial SKU<Input name="newSku" maxLength={60} placeholder="MEM-NEW-001"/></label>
        <label>Size<Input name="newSize" maxLength={40} defaultValue="8×10 in"/></label>
        <label>Material<Input name="newMaterial" maxLength={60} defaultValue="Oak Wood"/></label>
        <label>Opening stock<Input name="newStock" type="number" min={0} defaultValue="10"/></label>
        <label>Publication status<select className="ui-input" name="newStatus" defaultValue="DRAFT">
          <option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option>
        </select></label>
        <label className="checkbox-row"><input type="checkbox" name="newCustomisable"/> Customisable product</label>
        <label className="checkbox-row"><input type="checkbox" name="newFeatured"/> Featured on storefront</label>
        <label>Audit reason<Input name="newReason" required minLength={3} maxLength={300} placeholder="Reason for creating product"/></label>
        <Button type="submit" disabled={creating || categories.length===0}>{creating?"Creating…":"Create product"}</Button>
      </form>
    </details>
    <label>Product to edit
      <select className="ui-input" value={selected} disabled={saving} onChange={e=>{setSelected(e.target.value);setMessage("");}}>
        <option value="">Choose a product</option>
        {items.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </label>
    {item && <form key={item.id} className="grid gap-3" onSubmit={save}>
      <label>Product name<Input required maxLength={120} name="name" defaultValue={item.name}/></label>
      <label>Publication status<select className="ui-input" name="status" defaultValue={item.status}>
        <option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option><option value="ARCHIVED">Archived</option>
      </select></label>
      <label>Change reason<Input name="reason" required minLength={3} maxLength={300}/></label>
      <Button type="submit" disabled={saving}>Save product</Button>
    </form>}
    <p role="status">{message}</p>
    <Input placeholder="Search products…" aria-label="Search products" value={search} onChange={e=>setSearch(e.target.value)}/>
    <DataTable label="Products" headers={["Name","Slug","Status","Featured"]} rows={items.filter(p=>(p.name+" "+p.slug).toLowerCase().includes(search.toLowerCase())).map(p=>[p.name,p.slug,p.status,p.featured?"Yes":"No"])}/>
  </Card>;
}

function OffersManager() {
  const { csrfToken } = useAuth();
  const [items, setItems] = useState<AnyRow[] | null>(null);
  const [title, setTitle] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [kind, setKind] = useState<"GENERAL" | "FIRST_ORDER" | "FESTIVAL" | "FLASH_SALE" | "SEASONAL">("GENERAL");
  const [value, setValue] = useState("10");
  const [type, setType] = useState<"PERCENTAGE" | "FLAT">("PERCENTAGE");
  const [minCartRupees, setMinCartRupees] = useState("0");
  const [maxDiscountRupees, setMaxDiscountRupees] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [perUserLimit, setPerUserLimit] = useState("1");
  const [allowCoinStacking, setAllowCoinStacking] = useState(true);
  const [startsAt, setStartsAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [endsAt, setEndsAt] = useState(() => new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 16));
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    apiRequest<{ items: AnyRow[] }>("/admin/offers")
      .then((res) => setItems(res.items))
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load offers."));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function createOffer(e: FormEvent) {
    e.preventDefault();
    setNotice(""); setError("");
    try {
      const numericVal = type === "FLAT" ? Math.round(Number(value) * 100) : Math.round(Number(value));
      await apiRequest("/admin/offers", {
        method: "POST",
        csrfToken,
        body: {
          title,
          description: `${title} promotional campaign.`,
          kind,
          type,
          value: numericVal,
          minSubtotalMinor: Math.max(0, Math.round(Number(minCartRupees || 0) * 100)),
          ...(maxDiscountRupees ? { maxDiscountMinor: Math.round(Number(maxDiscountRupees) * 100) } : {}),
          firstOrderOnly: kind === "FIRST_ORDER",
          isFlashSale: kind === "FLASH_SALE",
          ...(usageLimit ? { usageLimit: Math.round(Number(usageLimit)) } : {}),
          ...(perUserLimit ? { perUserLimit: Math.round(Number(perUserLimit)) } : {}),
          allowCoinStacking,
          startsAt: new Date(startsAt).toISOString(),
          endsAt: new Date(endsAt).toISOString(),
          couponCode: couponCode.trim() || undefined,
          reason: "Created via Admin Dashboard",
        },
      });
      setTitle(""); setCouponCode("");
      setNotice("Offer created and audit-logged.");
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not create offer.");
    }
  }

  async function toggleOffer(id: string, currentActive: boolean) {
    try {
      await apiRequest(`/admin/offers/${id}`, {
        method: "PATCH",
        csrfToken,
        body: { active: !currentActive, reason: !currentActive ? "Activated offer" : "Deactivated offer" },
      });
      setNotice(`Offer ${!currentActive ? "activated" : "deactivated"}.`);
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not update offer.");
    }
  }

  return (
    <div className="account-stack">
      <Card className="account-panel">
        <h2>Create offer / coupon</h2>
        {error && <Notification tone="error">{error}</Notification>}
        {notice && <Notification>{notice}</Notification>}
        <form className="admin-form-grid" onSubmit={createOffer}>
          <FormField id="offer-title" label="Offer title"><Input id="offer-title" required value={title} onChange={(e) => setTitle(e.target.value)} /></FormField>
          <FormField id="offer-kind" label="Campaign kind">
            <select id="offer-kind" className="ui-input" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
              <option value="GENERAL">General</option>
              <option value="FIRST_ORDER">First order only</option>
              <option value="FESTIVAL">Festival</option>
              <option value="FLASH_SALE">Flash sale</option>
              <option value="SEASONAL">Seasonal</option>
            </select>
          </FormField>
          <FormField id="offer-code" label="Coupon code"><Input id="offer-code" value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} /></FormField>
          <FormField id="offer-type" label="Type">
            <select id="offer-type" className="ui-input" value={type} onChange={(e) => setType(e.target.value as "PERCENTAGE" | "FLAT")}>
              <option value="PERCENTAGE">Percentage (%)</option>
              <option value="FLAT">Flat (₹)</option>
            </select>
          </FormField>
          <FormField id="offer-value" label={type === "FLAT" ? "Amount (₹)" : "Percent (%)"}><Input id="offer-value" type="number" min={1} max={type === "PERCENTAGE" ? 100 : 50000} required value={value} onChange={(e) => setValue(e.target.value)} /></FormField>
          <FormField id="offer-min" label="Min cart (₹)"><Input id="offer-min" type="number" min={0} value={minCartRupees} onChange={(e) => setMinCartRupees(e.target.value)} /></FormField>
          <FormField id="offer-max" label="Max discount (₹)"><Input id="offer-max" type="number" min={1} placeholder="Optional" value={maxDiscountRupees} onChange={(e) => setMaxDiscountRupees(e.target.value)} /></FormField>
          <FormField id="offer-limit" label="Usage limit"><Input id="offer-limit" type="number" min={1} placeholder="Unlimited" value={usageLimit} onChange={(e) => setUsageLimit(e.target.value)} /></FormField>
          <FormField id="offer-per-user" label="Per-user limit"><Input id="offer-per-user" type="number" min={1} value={perUserLimit} onChange={(e) => setPerUserLimit(e.target.value)} /></FormField>
          <FormField id="offer-start" label="Starts at"><Input id="offer-start" type="datetime-local" required value={startsAt} onChange={(e) => setStartsAt(e.target.value)} /></FormField>
          <FormField id="offer-end" label="Ends at"><Input id="offer-end" type="datetime-local" required value={endsAt} onChange={(e) => setEndsAt(e.target.value)} /></FormField>
          <label className="checkbox-row"><input type="checkbox" checked={allowCoinStacking} onChange={(e) => setAllowCoinStacking(e.target.checked)} /> Allow coin stacking</label>
          <Button type="submit">Create offer</Button>
        </form>
      </Card>
      <Card className="account-panel">
        <h2>All offers</h2>
        {!items ? <LoadingState /> : items.length === 0 ? <EmptyState title="No offers yet" description="Create your first offer above." /> : (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Offers table">
            <table className="audit-table">
              <thead><tr><th>Title</th><th>Kind</th><th>Discount</th><th>Used / Redemptions</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {items.map((o) => {
                  const counts = o._count as { redemptions?: number } | undefined;
                  return (
                    <tr key={String(o.id)}>
                      <td>{String(o.title)}</td>
                      <td>{String(o.kind)}</td>
                      <td>{o.type === "PERCENTAGE" ? `${String(o.value)}%` : formatMoney(Number(o.value ?? 0), "INR")}</td>
                      <td>{String(o.usedCount ?? 0)}{o.usageLimit ? `/${String(o.usageLimit)}` : ""} ({String(counts?.redemptions ?? 0)})</td>
                      <td>{o.active ? "Active" : "Inactive"}</td>
                      <td><Button type="button" variant="outline" onClick={() => toggleOffer(String(o.id), Boolean(o.active))}>{o.active ? "Deactivate" : "Activate"}</Button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function OrdersManager() {
  const { csrfToken } = useAuth();
  const [items, setItems] = useState<AnyRow[] | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    apiRequest<{ items: AnyRow[] }>("/admin/orders")
      .then((res) => setItems(res.items))
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load orders."));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function updateStatus(id: string, orderStatus: string) {
    setError(""); setNotice("");
    try {
      await apiRequest(`/admin/orders/${id}/status`, {
        method: "POST",
        csrfToken,
        body: { orderStatus, note: `Updated via Admin Dashboard to ${orderStatus}` },
      });
      setNotice(`Order updated to ${orderStatus}.`);
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Update failed.");
    }
  }

  return (
    <Card className="account-panel">
      <h2>Order management</h2>
      {error && <Notification tone="error">{error}</Notification>}
      {notice && <Notification>{notice}</Notification>}
      {!items ? <LoadingState /> : items.length === 0 ? <EmptyState title="No orders yet" description="Orders will appear here once placed." /> : (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Orders table">
          <table className="audit-table">
            <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Payment</th><th>Status</th><th>Update</th></tr></thead>
            <tbody>
              {items.map((o) => (
                <tr key={String(o.id)}>
                  <td>{String(o.orderNumber)}</td>
                  <td>{String((o.user as AnyRow)?.displayName ?? "—")}</td>
                  <td>{formatMoney(Number(o.totalMinor ?? 0), String(o.currency ?? "INR"))}</td>
                  <td>{String(o.paymentStatus)}</td>
                  <td>{String(o.orderStatus)}</td>
                  <td className="admin-inline-actions">
                    <Button type="button" variant="outline" onClick={() => updateStatus(String(o.id), "IN_PRODUCTION")}>Production</Button>
                    <Button type="button" variant="outline" onClick={() => updateStatus(String(o.id), "SHIPPED")}>Ship</Button>
                    <Button type="button" variant="outline" onClick={() => updateStatus(String(o.id), "DELIVERED")}>Deliver</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

const ALL_GAME_KEYS = [
  "SPIN_WHEEL",
  "SCRATCH_CARD",
  "DAILY_CHECKIN",
  "MEMORY_MATCH",
  "QUIZ_CHALLENGE",
] as const;

type RewardReportDto = {
  summary: {
    walletCount: number;
    outstandingCoins: number;
    outstandingLiabilityMinor: number;
    totalEarned: number;
    totalRedeemed: number;
    totalExpired: number;
    coinValueMinor: number;
    isFixtureDefault: boolean;
  };
  breakdown: Array<{ type: string; direction: string; count: number; totalCoins: number }>;
  transactions: Array<{
    id: string;
    type: string;
    direction: string;
    amount: number;
    balanceAfter: number;
    source: string;
    reason: string | null;
    createdAt: string;
    user: { id: string; displayName: string; email: string };
  }>;
  pagination: { page: number; limit: number; total: number; pages: number };
};

function CoinsManager() {
  const { csrfToken, user } = useAuth();
  const isSuper = Boolean(user?.roles.includes("SUPER_ADMIN"));
  const [userId, setUserId] = useState("");
  const [direction, setDirection] = useState<"CREDIT" | "DEBIT">("CREDIT");
  const [amount, setAmount] = useState("25");
  const [reason, setReason] = useState("");
  const [lookupId, setLookupId] = useState("");
  const [lookupResult, setLookupResult] = useState<{ wallet: AnyRow; transactions: AnyRow[] } | null>(null);
  const [report, setReport] = useState<RewardReportDto | null>(null);
  const [reportType, setReportType] = useState("");
  const [reportPage, setReportPage] = useState(1);
  const [config, setConfig] = useState<AnyRow | null>(null);
  const [cfgForm, setCfgForm] = useState({
    coinValueMinor: "100",
    minRedeemCoins: "10",
    maxCoinsPerOrder: "500",
    maxOrderDiscountBps: "5000",
    purchaseEarnRateBps: "200",
    reviewEarnCoins: "25",
    referralEarnCoins: "100",
    referralEnabled: false,
    coinExpiryDays: "180",
    dailyVideoLimit: "5",
    dailyGameLimit: "5",
    reason: "",
  });
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  function loadConfig() {
    apiRequest<AnyRow>("/admin/rewards/config")
      .then((c) => {
        setConfig(c);
        setCfgForm((prev) => ({
          ...prev,
          coinValueMinor: String(c.coinValueMinor ?? 100),
          minRedeemCoins: String(c.minRedeemCoins ?? 10),
          maxCoinsPerOrder: String(c.maxCoinsPerOrder ?? 500),
          maxOrderDiscountBps: String(c.maxOrderDiscountBps ?? 5000),
          purchaseEarnRateBps: String(c.purchaseEarnRateBps ?? 200),
          reviewEarnCoins: String(c.reviewEarnCoins ?? 25),
          referralEarnCoins: String(c.referralEarnCoins ?? 100),
          referralEnabled: Boolean(c.referralEnabled),
          coinExpiryDays: String(c.coinExpiryDays ?? 180),
          dailyVideoLimit: String(c.dailyVideoLimit ?? 5),
          dailyGameLimit: String(c.dailyGameLimit ?? 5),
        }));
      })
      .catch(() => {});
  }

  function loadReport(pageNum = reportPage, typeVal = reportType) {
    const params = new URLSearchParams({ page: String(pageNum), limit: "15" });
    if (typeVal) params.set("type", typeVal);
    apiRequest<RewardReportDto>(`/admin/rewards/report?${params.toString()}`).then(setReport).catch(() => {});
  }

  useEffect(() => {
    loadConfig();
    loadReport(1, "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function adjust(e: FormEvent) {
    e.preventDefault();
    setNotice(""); setError("");
    try {
      const res = await apiRequest<{ wallet: { balance: number } }>(`/admin/rewards/wallets/${userId.trim()}/adjust`, {
        method: "POST",
        csrfToken,
        body: { direction, amount: Number(amount), reason, idempotencyKey: `adm_${crypto.randomUUID()}` },
      });
      setReason("");
      setNotice(`Wallet adjusted. New balance: ${res.wallet.balance} coins.`);
      loadReport();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Adjustment failed.");
    }
  }

  async function lookupWallet(e: FormEvent) {
    e.preventDefault();
    setNotice(""); setError("");
    try {
      const res = await apiRequest<{ wallet: AnyRow; transactions: AnyRow[] }>(`/admin/rewards/wallets/${lookupId.trim()}`);
      setLookupResult(res);
    } catch (err) {
      setLookupResult(null);
      setError(err instanceof ClientApiError ? err.message : "Could not load customer wallet.");
    }
  }

  async function saveEconomics(e: FormEvent) {
    e.preventDefault();
    setNotice(""); setError("");
    try {
      await apiRequest("/admin/rewards/config", {
        method: "PUT",
        csrfToken,
        body: {
          coinValueMinor: Number(cfgForm.coinValueMinor),
          minRedeemCoins: Number(cfgForm.minRedeemCoins),
          maxCoinsPerOrder: Number(cfgForm.maxCoinsPerOrder),
          maxOrderDiscountBps: Number(cfgForm.maxOrderDiscountBps),
          purchaseEarnRateBps: Number(cfgForm.purchaseEarnRateBps),
          reviewEarnCoins: Number(cfgForm.reviewEarnCoins),
          referralEarnCoins: Number(cfgForm.referralEarnCoins),
          referralEnabled: cfgForm.referralEnabled,
          coinExpiryDays: Number(cfgForm.coinExpiryDays),
          dailyVideoLimit: Number(cfgForm.dailyVideoLimit),
          dailyGameLimit: Number(cfgForm.dailyGameLimit),
          reason: cfgForm.reason,
        },
      });
      setCfgForm((prev) => ({ ...prev, reason: "" }));
      setNotice("Reward economics updated and recorded in the audit log.");
      loadConfig();
      loadReport();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Failed to update reward economics.");
    }
  }

  const csvUrl = reportType
    ? `/api/v1/admin/rewards/report?format=csv&type=${encodeURIComponent(reportType)}`
    : "/api/v1/admin/rewards/report?format=csv";

  return (
    <div className="account-stack">
      {error && <Notification tone="error">{error}</Notification>}
      {notice && <Notification>{notice}</Notification>}

      {report && (
        <div className="wallet-stats-grid">
          <Card className="account-panel"><p className="eyebrow">Wallets</p><h2>{report.summary.walletCount}</h2></Card>
          <Card className="account-panel"><p className="eyebrow">Outstanding coins</p><h2>{report.summary.outstandingCoins}</h2><p>Liability: {formatMoney(report.summary.outstandingLiabilityMinor, "INR")}</p></Card>
          <Card className="account-panel"><p className="eyebrow">Total earned</p><h2>{report.summary.totalEarned}</h2></Card>
          <Card className="account-panel"><p className="eyebrow">Redeemed / expired</p><h2>{report.summary.totalRedeemed} / {report.summary.totalExpired}</h2></Card>
        </div>
      )}

      <Card className="account-panel">
        <h2>Manual wallet adjustment (append-only ledger)</h2>
        <form className="admin-form-grid" onSubmit={adjust}>
          <FormField id="adj-user" label="Customer UUID"><Input id="adj-user" required value={userId} onChange={(e) => setUserId(e.target.value)} /></FormField>
          <FormField id="adj-dir" label="Action">
            <select id="adj-dir" className="ui-input" value={direction} onChange={(e) => setDirection(e.target.value as "CREDIT" | "DEBIT")}>
              <option value="CREDIT">Credit</option>
              <option value="DEBIT">Debit</option>
            </select>
          </FormField>
          <FormField id="adj-amount" label="Coins"><Input id="adj-amount" type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} /></FormField>
          <FormField id="adj-reason" label="Audit reason"><Input id="adj-reason" required minLength={3} value={reason} onChange={(e) => setReason(e.target.value)} /></FormField>
          <Button type="submit">Apply adjustment</Button>
        </form>
      </Card>

      <Card className="account-panel">
        <h2>Inspect customer wallet</h2>
        <form className="admin-form-grid" onSubmit={lookupWallet}>
          <FormField id="lookup-user" label="Customer UUID"><Input id="lookup-user" required value={lookupId} onChange={(e) => setLookupId(e.target.value)} /></FormField>
          <Button type="submit" variant="outline">Load wallet</Button>
        </form>
        {lookupResult && (
          <div className="account-stack">
            <p>
              Balance: <strong>{String(lookupResult.wallet.balance)}</strong> · Earned: {String(lookupResult.wallet.totalEarned)} ·
              Redeemed: {String(lookupResult.wallet.totalRedeemed)} · Expired: {String(lookupResult.wallet.totalExpired)}
            </p>
            {lookupResult.transactions.length > 0 && (
              <div className="table-scroll" tabIndex={0} role="region" aria-label="Customer wallet transactions">
                <table className="audit-table">
                  <thead><tr><th>Date</th><th>Source</th><th>Type</th><th>Amount</th><th>Balance</th></tr></thead>
                  <tbody>
                    {lookupResult.transactions.slice(0, 10).map((t) => (
                      <tr key={String(t.id)}>
                        <td>{new Date(String(t.createdAt)).toLocaleString("en-IN")}</td>
                        <td>{String(t.source)}</td>
                        <td>{String(t.type)}</td>
                        <td>{t.direction === "CREDIT" ? "+" : "−"}{String(t.amount)}</td>
                        <td>{String(t.balanceAfter)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Card>

      {config && (
        <Card className="account-panel">
          <h3>Reward economics & limits</h3>
          {!isSuper ? (
            <>
              <p>1 coin = {formatMoney(Number(config.coinValueMinor ?? 0), "INR")} · Min redeem: {String(config.minRedeemCoins)} · Max/order: {String(config.maxCoinsPerOrder)} · Expiry: {String(config.coinExpiryDays)} days</p>
              <p className="sample-note">
                System-level coin exchange rates and limits remain restricted to Super Admin accounts pending B2World sign-off on the PRD §7 / §10 RBAC conflict.
              </p>
            </>
          ) : (
            <form className="admin-form-grid" onSubmit={saveEconomics}>
              <FormField id="cfg-val" label="Coin value (paise)"><Input id="cfg-val" type="number" min={0} value={cfgForm.coinValueMinor} onChange={(e) => setCfgForm((p) => ({ ...p, coinValueMinor: e.target.value }))} /></FormField>
              <FormField id="cfg-min" label="Min redeem coins"><Input id="cfg-min" type="number" min={0} value={cfgForm.minRedeemCoins} onChange={(e) => setCfgForm((p) => ({ ...p, minRedeemCoins: e.target.value }))} /></FormField>
              <FormField id="cfg-max" label="Max coins / order"><Input id="cfg-max" type="number" min={0} value={cfgForm.maxCoinsPerOrder} onChange={(e) => setCfgForm((p) => ({ ...p, maxCoinsPerOrder: e.target.value }))} /></FormField>
              <FormField id="cfg-bps" label="Max discount (bps)"><Input id="cfg-bps" type="number" min={0} max={10000} value={cfgForm.maxOrderDiscountBps} onChange={(e) => setCfgForm((p) => ({ ...p, maxOrderDiscountBps: e.target.value }))} /></FormField>
              <FormField id="cfg-earn" label="Purchase earn (bps)"><Input id="cfg-earn" type="number" min={0} max={5000} value={cfgForm.purchaseEarnRateBps} onChange={(e) => setCfgForm((p) => ({ ...p, purchaseEarnRateBps: e.target.value }))} /></FormField>
              <FormField id="cfg-rev" label="Review reward coins"><Input id="cfg-rev" type="number" min={0} value={cfgForm.reviewEarnCoins} onChange={(e) => setCfgForm((p) => ({ ...p, reviewEarnCoins: e.target.value }))} /></FormField>
              <FormField id="cfg-ref" label="Referral reward coins"><Input id="cfg-ref" type="number" min={0} value={cfgForm.referralEarnCoins} onChange={(e) => setCfgForm((p) => ({ ...p, referralEarnCoins: e.target.value }))} /></FormField>
              <FormField id="cfg-exp" label="Expiry days"><Input id="cfg-exp" type="number" min={1} max={3650} value={cfgForm.coinExpiryDays} onChange={(e) => setCfgForm((p) => ({ ...p, coinExpiryDays: e.target.value }))} /></FormField>
              <FormField id="cfg-vid" label="Daily video limit"><Input id="cfg-vid" type="number" min={0} max={100} value={cfgForm.dailyVideoLimit} onChange={(e) => setCfgForm((p) => ({ ...p, dailyVideoLimit: e.target.value }))} /></FormField>
              <FormField id="cfg-gam" label="Daily game limit"><Input id="cfg-gam" type="number" min={0} max={100} value={cfgForm.dailyGameLimit} onChange={(e) => setCfgForm((p) => ({ ...p, dailyGameLimit: e.target.value }))} /></FormField>
              <label className="choice-card">
                <input type="checkbox" checked={cfgForm.referralEnabled} onChange={(e) => setCfgForm((p) => ({ ...p, referralEnabled: e.target.checked }))} />
                <span>Enable referral rewards</span>
              </label>
              <FormField id="cfg-reason" label="Audit reason"><Input id="cfg-reason" required minLength={3} value={cfgForm.reason} onChange={(e) => setCfgForm((p) => ({ ...p, reason: e.target.value }))} /></FormField>
              <Button type="submit">Save reward economics</Button>
            </form>
          )}
        </Card>
      )}

      {report && (
        <Card className="account-panel">
          <div className="rewards-pagination">
            <h3>Transaction report</h3>
            <div className="photo-actions">
              <select
                aria-label="Filter report by type"
                className="ui-input"
                value={reportType}
                onChange={(e) => { setReportType(e.target.value); setReportPage(1); loadReport(1, e.target.value); }}
              >
                <option value="">All transaction types</option>
                <option value="EARN_PURCHASE">Purchase reward</option>
                <option value="EARN_VIDEO">Watch & Earn</option>
                <option value="EARN_GAME">Play & Earn</option>
                <option value="EARN_REVIEW">Review reward</option>
                <option value="EARN_REFERRAL">Referral reward</option>
                <option value="ADMIN_CREDIT">Admin credit</option>
                <option value="ADMIN_DEBIT">Admin debit</option>
                <option value="RESERVE_ORDER">Order redemption</option>
                <option value="REVERSE_ORDER">Order reversal</option>
                <option value="EXPIRE">Coin expiry</option>
              </select>
              <Button asChild variant="outline"><a href={csvUrl}>Export CSV</a></Button>
            </div>
          </div>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Reward transaction report">
            <table className="audit-table">
              <thead><tr><th>Date</th><th>Customer</th><th>Type</th><th>Amount</th><th>Balance</th><th>Source</th></tr></thead>
              <tbody>
                {report.transactions.map((t) => (
                  <tr key={t.id}>
                    <td>{new Date(t.createdAt).toLocaleString("en-IN")}</td>
                    <td>{t.user.displayName}</td>
                    <td>{t.type}</td>
                    <td>{t.direction === "CREDIT" ? "+" : "−"}{t.amount}</td>
                    <td>{t.balanceAfter}</td>
                    <td>{t.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {report.pagination.pages > 1 && (
            <div className="rewards-pagination">
              <span>Page {report.pagination.page} of {report.pagination.pages}</span>
              <div className="photo-actions">
                <Button type="button" variant="outline" disabled={reportPage <= 1} onClick={() => { const p = reportPage - 1; setReportPage(p); loadReport(p); }}>Previous</Button>
                <Button type="button" variant="outline" disabled={reportPage >= report.pagination.pages} onClick={() => { const p = reportPage + 1; setReportPage(p); loadReport(p); }}>Next</Button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

function VideosManager() {
  const { csrfToken } = useAuth();
  const [items, setItems] = useState<AnyRow[] | null>(null);
  const [form, setForm] = useState({
    slug: "",
    title: "",
    description: "",
    videoUrl: "/videos/",
    durationSeconds: "15",
    rewardCoins: "20",
    dailyCapPerUser: "1",
    reason: "",
  });
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  function load() {
    apiRequest<{ items: AnyRow[] }>("/admin/rewards/videos").then((r) => setItems(r.items)).catch(() => {});
  }
  useEffect(() => { load(); }, []);

  async function createVideo(e: FormEvent) {
    e.preventDefault();
    setNotice(""); setError("");
    try {
      await apiRequest("/admin/rewards/videos", {
        method: "POST",
        csrfToken,
        body: {
          slug: form.slug.trim(),
          title: form.title.trim(),
          description: form.description.trim(),
          videoUrl: form.videoUrl.trim(),
          durationSeconds: Number(form.durationSeconds),
          rewardCoins: Number(form.rewardCoins),
          dailyCapPerUser: Number(form.dailyCapPerUser),
          active: true,
          fixture: false,
          reason: form.reason,
        },
      });
      setForm({ slug: "", title: "", description: "", videoUrl: "/videos/", durationSeconds: "15", rewardCoins: "20", dailyCapPerUser: "1", reason: "" });
      setNotice("Video campaign created and audited.");
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not create campaign.");
    }
  }

  async function toggleActive(row: AnyRow) {
    setNotice(""); setError("");
    try {
      await apiRequest(`/admin/rewards/videos/${String(row.id)}`, {
        method: "PATCH",
        csrfToken,
        body: { active: !row.active, reason: `${row.active ? "Paused" : "Activated"} campaign ${String(row.title)}` },
      });
      setNotice(`Campaign ${row.active ? "paused" : "activated"}.`);
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not update campaign.");
    }
  }

  return (
    <div className="account-stack">
      <Card className="account-panel">
        <h2>Create Watch & Earn campaign</h2>
        {error && <Notification tone="error">{error}</Notification>}
        {notice && <Notification>{notice}</Notification>}
        <form className="admin-form-grid" onSubmit={createVideo}>
          <FormField id="vid-slug" label="Slug"><Input id="vid-slug" required value={form.slug} onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))} placeholder="studio-film-1" /></FormField>
          <FormField id="vid-title" label="Title"><Input id="vid-title" required value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} /></FormField>
          <FormField id="vid-desc" label="Description"><Input id="vid-desc" required value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} /></FormField>
          <FormField id="vid-url" label="Video URL"><Input id="vid-url" required value={form.videoUrl} onChange={(e) => setForm((p) => ({ ...p, videoUrl: e.target.value }))} /></FormField>
          <FormField id="vid-dur" label="Duration (s)"><Input id="vid-dur" type="number" min={5} max={600} value={form.durationSeconds} onChange={(e) => setForm((p) => ({ ...p, durationSeconds: e.target.value }))} /></FormField>
          <FormField id="vid-coins" label="Reward coins"><Input id="vid-coins" type="number" min={1} max={5000} value={form.rewardCoins} onChange={(e) => setForm((p) => ({ ...p, rewardCoins: e.target.value }))} /></FormField>
          <FormField id="vid-cap" label="Daily cap / user"><Input id="vid-cap" type="number" min={1} max={10} value={form.dailyCapPerUser} onChange={(e) => setForm((p) => ({ ...p, dailyCapPerUser: e.target.value }))} /></FormField>
          <FormField id="vid-reason" label="Audit reason"><Input id="vid-reason" required minLength={3} value={form.reason} onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))} /></FormField>
          <Button type="submit">Create campaign</Button>
        </form>
      </Card>
      <Card className="account-panel">
        <h3>Video campaigns</h3>
        {!items ? <LoadingState /> : (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Video campaigns">
            <table className="audit-table">
              <thead><tr><th>Title</th><th>Duration</th><th>Coins</th><th>Cap/day</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {items.map((r) => (
                  <tr key={String(r.id)}>
                    <td>{String(r.title)}</td>
                    <td>{String(r.durationSeconds)}s</td>
                    <td>{String(r.rewardCoins)}</td>
                    <td>{String(r.dailyCapPerUser)}</td>
                    <td>{r.active ? "Active" : "Paused"}</td>
                    <td><Button type="button" variant="outline" onClick={() => toggleActive(r)}>{r.active ? "Pause" : "Activate"}</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function GamesManager() {
  const { csrfToken, user } = useAuth();
  const isSuper = Boolean(user?.roles.includes("SUPER_ADMIN"));
  const [games, setGames] = useState<AnyRow[] | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  function load() {
    apiRequest<{ games: AnyRow[] }>("/rewards/overview").then((r) => setGames(r.games)).catch(() => {});
  }
  useEffect(() => { load(); }, []);

  async function toggleGame(gameType: string, currentlyActive: boolean) {
    if (!games) return;
    setNotice(""); setError("");
    const currentSet = new Set(games.filter((g) => g.active).map((g) => String(g.gameType)));
    if (currentlyActive) currentSet.delete(gameType);
    else currentSet.add(gameType);
    const activeGames = ALL_GAME_KEYS.filter((k) => currentSet.has(k));
    try {
      await apiRequest("/admin/rewards/config", {
        method: "PUT",
        csrfToken,
        body: { activeGames, reason: `${currentlyActive ? "Disabled" : "Enabled"} game ${gameType}` },
      });
      setNotice(`Updated ${gameType.replace(/_/g, " ")} availability.`);
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not update game status.");
    }
  }

  return (
    <Card className="account-panel">
      <h2>Play & Earn games</h2>
      {error && <Notification tone="error">{error}</Notification>}
      {notice && <Notification>{notice}</Notification>}
      {!isSuper && (
        <p className="sample-note">Enabling or disabling games modifies restricted reward configuration (Super Admin only).</p>
      )}
      {!games ? <LoadingState /> : (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Play & Earn games">
          <table className="audit-table">
            <thead><tr><th>Game</th><th>Max reward</th><th>Daily limit</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {games.map((g) => (
                <tr key={String(g.gameType)}>
                  <td>{String(g.title)}</td>
                  <td>{String(g.maxRewardCoins)}</td>
                  <td>{String(g.dailyLimit)}</td>
                  <td>{g.active ? "Active" : "Paused"}</td>
                  <td>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={!isSuper}
                      onClick={() => toggleGame(String(g.gameType), Boolean(g.active))}
                    >
                      {g.active ? "Pause" : "Enable"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function BookingsManager() {
  const { csrfToken } = useAuth();
  const [items, setItems] = useState<AnyRow[] | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  function load(statusVal = statusFilter, searchVal = search) {
    const params = new URLSearchParams();
    if (statusVal) params.set("status", statusVal);
    if (searchVal.trim()) params.set("search", searchVal.trim());
    apiRequest<{ items: AnyRow[] }>(`/admin/bookings?${params.toString()}`)
      .then((res) => setItems(res.items))
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load bookings."));
  }

  useEffect(() => {
    load("", "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function act(id: string, kind: "approve" | "reject" | "COMPLETED" | "CANCELLED") {
    setNotice(""); setError("");
    try {
      if (kind === "approve" || kind === "reject") {
        await apiRequest(`/admin/bookings/${id}/${kind}`, {
          method: "POST",
          csrfToken,
          body: { reason: `Staff ${kind} via Admin Dashboard` },
        });
      } else {
        await apiRequest(`/admin/bookings/${id}/status`, {
          method: "POST",
          csrfToken,
          body: { bookingStatus: kind, reason: `Staff marked ${kind} via Admin Dashboard` },
        });
      }
      setNotice(`Booking updated (${kind}).`);
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not update booking.");
    }
  }

  return (
    <Card className="account-panel">
      <div className="admin-toolbar">
        <h2>Photography bookings</h2>
        <div className="admin-inline-actions">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference or location…"
            aria-label="Search bookings"
          />
          <select
            aria-label="Filter bookings by status"
            className="ui-input"
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); load(e.target.value, search); }}
          >
            <option value="">All statuses</option>
            <option value="PENDING_HOLD">Pending hold</option>
            <option value="PENDING_APPROVAL">Pending approval</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="COMPLETED">Completed</option>
            <option value="REJECTED">Rejected</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
          <Button type="button" variant="outline" onClick={() => load()}>Apply</Button>
        </div>
      </div>
      {error && <Notification tone="error">{error}</Notification>}
      {notice && <Notification>{notice}</Notification>}
      {!items ? <LoadingState /> : items.length === 0 ? <EmptyState title="No bookings found" description="Bookings matching your filter will appear here." /> : (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Bookings management table">
          <table className="audit-table">
            <thead><tr><th>Reference</th><th>Date / Slot</th><th>Service</th><th>Status</th><th>Payment</th><th>Actions</th></tr></thead>
            <tbody>
              {items.map((b) => {
                const id = String(b.id);
                const status = String(b.bookingStatus);
                return (
                  <tr key={id}>
                    <td>{String(b.bookingNumber)}</td>
                    <td>{String(b.slotDate)} · {String(b.startTime)}</td>
                    <td>{String((b.service as AnyRow)?.title ?? "—")}</td>
                    <td>{status.replace(/_/g, " ")}</td>
                    <td>{String(b.paymentStatus)}</td>
                    <td className="admin-inline-actions">
                      {(status === "PENDING_HOLD" || status === "PENDING_APPROVAL") && (
                        <>
                          <Button type="button" variant="outline" onClick={() => act(id, "approve")}>Approve</Button>
                          <Button type="button" variant="outline" onClick={() => act(id, "reject")}>Reject</Button>
                        </>
                      )}
                      {status === "CONFIRMED" && (
                        <>
                          <Button type="button" variant="outline" onClick={() => act(id, "COMPLETED")}>Complete</Button>
                          <Button type="button" variant="outline" onClick={() => act(id, "CANCELLED")}>Cancel</Button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function RefundsManager() {
  const { csrfToken } = useAuth();
  const [items, setItems] = useState<AnyRow[] | null>(null);
  const [paymentId, setPaymentId] = useState("");
  const [amountRupees, setAmountRupees] = useState("");
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  function load() {
    apiRequest<{ items: AnyRow[] }>("/admin/payments")
      .then((res) => setItems(res.items))
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load payments."));
  }
  useEffect(() => { load(); }, []);

  async function requestRefund(e: FormEvent) {
    e.preventDefault();
    setNotice(""); setError("");
    const amountMinor = Math.round(Number(amountRupees) * 100);
    if (!Number.isFinite(amountMinor) || amountMinor <= 0) {
      setError("Enter a valid positive refund amount.");
      return;
    }
    try {
      await apiRequest(`/admin/refunds`, {
        method: "POST",
        csrfToken,
        body: { paymentId: paymentId.trim(), amountMinor, reason, requestKey: `adm_ref_${crypto.randomUUID()}` },
      });
      setPaymentId(""); setAmountRupees(""); setReason("");
      setNotice("Refund request recorded and audit-logged.");
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Refund request failed.");
    }
  }

  return (
    <div className="account-stack">
      <Card className="account-panel">
        <h2>Request refund (idempotent & audited)</h2>
        {error && <Notification tone="error">{error}</Notification>}
        {notice && <Notification>{notice}</Notification>}
        <form className="admin-form-grid" onSubmit={requestRefund}>
          <FormField id="ref-pay-id" label="Payment UUID"><Input id="ref-pay-id" required value={paymentId} onChange={(e) => setPaymentId(e.target.value)} /></FormField>
          <FormField id="ref-amt" label="Amount (₹)"><Input id="ref-amt" type="number" min={1} step="0.01" required value={amountRupees} onChange={(e) => setAmountRupees(e.target.value)} /></FormField>
          <FormField id="ref-reason" label="Audit reason"><Input id="ref-reason" required minLength={3} value={reason} onChange={(e) => setReason(e.target.value)} /></FormField>
          <Button type="submit">Submit refund</Button>
        </form>
      </Card>
      <Card className="account-panel">
        <h3>Captured & recorded payments</h3>
        {!items ? <LoadingState /> : items.length === 0 ? <EmptyState title="No payments yet" description="Verified payments will appear here." /> : (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Refund-eligible payments">
            <table className="audit-table">
              <thead><tr><th>Payment ID</th><th>Order</th><th>Amount</th><th>Status</th><th>Select</th></tr></thead>
              <tbody>
                {items.map((r) => (
                  <tr key={String(r.id)}>
                    <td>{String(r.id).slice(0, 8)}</td>
                    <td>{String(((r.intent as AnyRow)?.order as AnyRow)?.orderNumber ?? "—")}</td>
                    <td>{formatMoney(Number(r.amountMinor ?? 0), String(r.currency ?? "INR"))}</td>
                    <td>{String(r.status)}</td>
                    <td>
                      <Button type="button" variant="outline" onClick={() => setPaymentId(String(r.id))}>Use ID</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

export function AdminModuleView({ moduleKey }: { moduleKey: Exclude<AdminModuleKey, "overview"> }) {
  switch (moduleKey) {
    case "products":
      return <ProductPublishing />;
    case "categories":
      return <SimpleListModule endpoint="/admin/categories" title="Categories" searchPlaceholder="Search categories…" headers={["Name", "Slug", "Position", "Status"]} mapRow={(r) => [String(r.name), String(r.slug), String(r.position), String(r.status)]} />;
    case "orders":
      return <OrdersManager />;
    case "payments":
      return <SimpleListModule endpoint="/admin/payments" title="Payments" searchPlaceholder="Search payments…" headers={["Order", "Method", "Amount", "Status"]} mapRow={(r) => [String(((r.intent as AnyRow)?.order as AnyRow)?.orderNumber ?? "—"), String(r.method), formatMoney(Number(r.amountMinor ?? 0), String(r.currency ?? "INR")), String(r.status)]} />;
    case "refunds":
      return <RefundsManager />;
    case "services":
      return <SimpleListModule endpoint="/admin/services" title="Photography services" searchPlaceholder="Search services…" headers={["Title", "Slug", "Status", "Position"]} mapRow={(r) => [String(r.title), String(r.slug), String(r.status), String(r.position)]} />;
    case "bookings":
      return <BookingsManager />;
    case "galleries":
      return <SimpleListModule endpoint="/admin/albums" title="Gallery albums" searchPlaceholder="Search albums…" headers={["Title", "Slug", "Visibility", "Status"]} mapRow={(r) => [String(r.title), String(r.slug), String(r.visibility), String(r.status)]} />;
    case "offers":
      return <OffersManager />;
    case "coins":
      return <CoinsManager />;
    case "videos":
      return <VideosManager />;
    case "games":
      return <GamesManager />;
    case "studio":
      return <SimpleListModule endpoint="/admin/studio/requests" title="AI Product Studio activity" headers={["Product type", "Operation", "Provider", "Status"]} mapRow={(r) => [String(r.productType), String(r.operation), String(r.provider), String(r.status)]} />;
    default:
      return <AdminCmsModuleView moduleKey={moduleKey} />;
  }
}
