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

function ProductPublishing() {
  const { csrfToken } = useAuth();
  const [items,setItems] = useState<Listing[]>([]);
  const [search,setSearch] = useState("");
  const [selected,setSelected] = useState("");
  const [message,setMessage] = useState("");
  const [saving,setSaving] = useState(false);
  const item = items.find(p=>p.id===selected);
  useEffect(()=>{
    let active = true;
    async function load() {
      const records: Listing[] = [];
      let page: number | null = 1;
      while (page && active) {
        const data:{items:Listing[]; nextPage:number|null} = await apiRequest("/admin/products?page="+page);
        records.push(...data.items);
        page=data.nextPage;
      }
      if(active) setItems(records.sort((a,b)=>a.name.localeCompare(b.name)));
    }
    load().catch(()=>{if(active) setMessage("Unable to load products.");});
    return ()=>{active=false;};
  },[]);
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
    <h2>Storefront publishing</h2>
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
  const [value, setValue] = useState("10");
  const [type, setType] = useState<"PERCENTAGE" | "FLAT">("PERCENTAGE");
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
      await apiRequest("/admin/offers", {
        method: "POST",
        csrfToken,
        body: {
          title,
          description: `${title} promotional campaign.`,
          kind: "GENERAL",
          type,
          value: Number(value),
          startsAt: new Date().toISOString(),
          endsAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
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
          <FormField id="offer-code" label="Coupon code"><Input id="offer-code" value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} /></FormField>
          <FormField id="offer-type" label="Type">
            <select id="offer-type" className="ui-input" value={type} onChange={(e) => setType(e.target.value as "PERCENTAGE" | "FLAT")}>
              <option value="PERCENTAGE">Percentage (%)</option>
              <option value="FLAT">Flat (minor units)</option>
            </select>
          </FormField>
          <FormField id="offer-value" label="Value"><Input id="offer-value" type="number" min={1} value={value} onChange={(e) => setValue(e.target.value)} /></FormField>
          <Button type="submit">Create offer</Button>
        </form>
      </Card>
      <Card className="account-panel">
        <h2>All offers</h2>
        {!items ? <LoadingState /> : items.length === 0 ? <EmptyState title="No offers yet" description="Create your first offer above." /> : (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Offers table">
            <table className="audit-table">
              <thead><tr><th>Title</th><th>Type</th><th>Value</th><th>Used</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {items.map((o) => (
                  <tr key={String(o.id)}>
                    <td>{String(o.title)}</td>
                    <td>{String(o.type)}</td>
                    <td>{String(o.value)}</td>
                    <td>{String(o.usedCount)}</td>
                    <td>{o.active ? "Active" : "Inactive"}</td>
                    <td><Button type="button" variant="outline" onClick={() => toggleOffer(String(o.id), Boolean(o.active))}>{o.active ? "Deactivate" : "Activate"}</Button></td>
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

function CoinsManager() {
  const { csrfToken, user } = useAuth();
  const [userId, setUserId] = useState("");
  const [direction, setDirection] = useState<"CREDIT" | "DEBIT">("CREDIT");
  const [amount, setAmount] = useState("25");
  const [reason, setReason] = useState("");
  const [config, setConfig] = useState<AnyRow | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest<AnyRow>("/admin/rewards/config").then(setConfig).catch(() => {});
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
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Adjustment failed.");
    }
  }

  return (
    <div className="account-stack">
      <Card className="account-panel">
        <h2>Manual wallet adjustment (append-only ledger)</h2>
        {error && <Notification tone="error">{error}</Notification>}
        {notice && <Notification>{notice}</Notification>}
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
      {config && (
        <Card className="account-panel">
          <h3>Current reward economics</h3>
          <p>1 coin = {formatMoney(Number(config.coinValueMinor ?? 0), "INR")} · Min redeem: {String(config.minRedeemCoins)} · Max/order: {String(config.maxCoinsPerOrder)} · Expiry: {String(config.coinExpiryDays)} days</p>
          <p className="sample-note">
            {user?.roles.includes("SUPER_ADMIN")
              ? "Super Admin may update system-level rates via PUT /api/v1/admin/rewards/config."
              : "System-level coin economics are restricted to Super Admin accounts."}
          </p>
        </Card>
      )}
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
      return <SimpleListModule endpoint="/admin/payments" title="Refund-eligible payments" headers={["Payment ID", "Order", "Amount", "Status"]} mapRow={(r) => [String(r.id).slice(0, 8), String(((r.intent as AnyRow)?.order as AnyRow)?.orderNumber ?? "—"), formatMoney(Number(r.amountMinor ?? 0), String(r.currency ?? "INR")), String(r.status)]} />;
    case "services":
      return <SimpleListModule endpoint="/admin/services" title="Photography services" searchPlaceholder="Search services…" headers={["Title", "Slug", "Status", "Position"]} mapRow={(r) => [String(r.title), String(r.slug), String(r.status), String(r.position)]} />;
    case "bookings":
      return <SimpleListModule endpoint="/admin/bookings" title="Photography bookings" searchPlaceholder="Search bookings…" headers={["Reference", "Date", "Slot", "Service", "Status"]} mapRow={(r) => [String(r.bookingNumber), String(r.slotDate), String(r.startTime), String((r.service as AnyRow)?.title ?? "—"), String(r.bookingStatus)]} />;
    case "galleries":
      return <SimpleListModule endpoint="/admin/albums" title="Gallery albums" searchPlaceholder="Search albums…" headers={["Title", "Slug", "Visibility", "Status"]} mapRow={(r) => [String(r.title), String(r.slug), String(r.visibility), String(r.status)]} />;
    case "offers":
      return <OffersManager />;
    case "coins":
      return <CoinsManager />;
    case "videos":
      return <SimpleListModule endpoint="/admin/rewards/videos" title="Watch & Earn campaigns" headers={["Title", "Duration", "Coins", "Active"]} mapRow={(r) => [String(r.title), `${String(r.durationSeconds)}s`, String(r.rewardCoins), r.active ? "Yes" : "No"]} />;
    case "games":
      return <SimpleListModule endpoint="/rewards/overview" title="Play & Earn games" headers={["Game", "Max reward", "Daily limit", "Status"]} mapRow={(r) => [String(r.title), String(r.maxRewardCoins), String(r.dailyLimit), r.active ? "Active" : "Paused"]} />;
    case "studio":
      return <SimpleListModule endpoint="/admin/studio/requests" title="AI Product Studio activity" headers={["Product type", "Operation", "Provider", "Status"]} mapRow={(r) => [String(r.productType), String(r.operation), String(r.provider), String(r.status)]} />;
    default:
      return <AdminCmsModuleView moduleKey={moduleKey} />;
  }
}
