import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Award, Check, Copy } from "lucide-react";
import { ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Card, SectionHeading } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/forms";
import { AccountShell } from "@/features/account/account-pages";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { formatMoney } from "@/features/shop/api";

type ReferralResponse = {
  referralCode: string;
  referralPath: string;
  enabled: boolean;
  rewardCoins: number;
  alreadyReferred: boolean;
  history: Array<{
    id: string;
    status: string;
    rewardCoins: number;
    createdAt: string;
    rewardedAt: string | null;
    referredUser: { displayName: string };
  }>;
};

type LoyaltyResponse = {
  tier: "IVORY" | "BRONZE" | "GOLD" | "HEIRLOOM";
  verifiedSpendMinor: number;
  thresholds: { bronzeSpendMinor: number; goldSpendMinor: number; heirloomSpendMinor: number };
  birthdayRewardCoins: number;
  anniversaryRewardCoins: number;
  birthDate: string | null;
  anniversaryDate: string | null;
  claimedThisYear: { BIRTHDAY: boolean; ANNIVERSARY: boolean };
  marketingOptIn: boolean;
  isFixtureDefault: boolean;
};

export function ReferralsLoyaltyPage() {
  const { user, csrfToken } = useAuth();
  const [referrals, setReferrals] = useState<ReferralResponse | null>(null);
  const [loyalty, setLoyalty] = useState<LoyaltyResponse | null>(null);
  const [applyCode, setApplyCode] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [anniversaryDate, setAnniversaryDate] = useState("");
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    if (!user) return;
    Promise.all([
      apiRequest<ReferralResponse>("/me/referrals"),
      apiRequest<LoyaltyResponse>("/me/loyalty"),
    ])
      .then(([ref, loy]) => {
        setReferrals(ref);
        setLoyalty(loy);
        setBirthDate(loy.birthDate ?? "");
        setAnniversaryDate(loy.anniversaryDate ?? "");
      })
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load referrals & loyalty."));
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  async function copyReferral() {
    if (!referrals) return;
    try {
      await navigator.clipboard.writeText(new URL(referrals.referralPath, window.location.origin).toString());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setNotice("Copy the referral code manually.");
    }
  }

  async function submitReferralCode(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      await apiRequest("/me/referrals/apply", { method: "POST", csrfToken, body: { code: applyCode } });
      setApplyCode("");
      setNotice("Referral code recorded. Your friend will receive coins after your first verified paid order (when referrals are enabled).");
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not apply referral code.");
    }
  }

  async function saveDates(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      await apiRequest("/me/loyalty/dates", {
        method: "PATCH",
        csrfToken,
        body: { birthDate: birthDate || null, anniversaryDate: anniversaryDate || null },
      });
      setNotice("Milestone dates saved.");
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not save milestone dates.");
    }
  }

  async function claimMilestone(kind: "BIRTHDAY" | "ANNIVERSARY") {
    setError("");
    setNotice("");
    try {
      const res = await apiRequest<{ coinsAwarded: number; balance: number }>(`/me/loyalty/claim/${kind}`, {
        method: "POST",
        csrfToken,
      });
      setNotice(`Claimed +${res.coinsAwarded} coins. New wallet balance: ${res.balance}.`);
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Not eligible to claim today.");
    }
  }

  return (
    <AccountShell title="Referrals & loyalty">
      {error && <ErrorState title="Notice" description={error} />}
      {notice && <Notification>{notice}</Notification>}
      {!referrals || !loyalty ? (
        <LoadingState label="Loading membership & referrals…" />
      ) : (
        <div className="account-stack">
          {loyalty.isFixtureDefault && (
            <Notification>Loyalty tier thresholds and milestone rewards are configurable development defaults awaiting B2World approval.</Notification>
          )}

          <Card className="account-panel">
            <p className="eyebrow"><Award size={14} aria-hidden="true" /> Membership tier</p>
            <h2>{loyalty.tier}</h2>
            <p>Verified lifetime spend: <strong>{formatMoney(loyalty.verifiedSpendMinor, "INR")}</strong></p>
            {(() => {
              const nextThreshold =
                loyalty.tier === "IVORY"
                  ? loyalty.thresholds.bronzeSpendMinor
                  : loyalty.tier === "BRONZE"
                    ? loyalty.thresholds.goldSpendMinor
                    : loyalty.tier === "GOLD"
                      ? loyalty.thresholds.heirloomSpendMinor
                      : null;
              if (!nextThreshold) return <p className="sample-note">Highest tier reached.</p>;
              const pct = Math.min(100, Math.round((loyalty.verifiedSpendMinor / Math.max(1, nextThreshold)) * 100));
              return (
                <>
                  <div className="watch-progress-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progress toward next loyalty tier">
                    <div className="watch-progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="sample-note">
                    {pct}% toward next tier ({formatMoney(nextThreshold, "INR")})
                  </p>
                </>
              );
            })()}
            <p className="sample-note">
              Bronze from {formatMoney(loyalty.thresholds.bronzeSpendMinor, "INR")} · Gold from {formatMoney(loyalty.thresholds.goldSpendMinor, "INR")} · Heirloom from {formatMoney(loyalty.thresholds.heirloomSpendMinor, "INR")}
            </p>
          </Card>

          <Card className="account-panel">
            <h3>Birthday & anniversary rewards</h3>
            <form className="milestone-grid" onSubmit={saveDates}>
              <FormField id="birth-date" label={`Birth date (+${loyalty.birthdayRewardCoins} coins)`}>
                <Input id="birth-date" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
              </FormField>
              <FormField id="anniversary-date" label={`Anniversary (+${loyalty.anniversaryRewardCoins} coins)`}>
                <Input id="anniversary-date" type="date" value={anniversaryDate} onChange={(e) => setAnniversaryDate(e.target.value)} />
              </FormField>
              <div className="photo-actions milestone-actions">
                <Button type="submit">Save dates</Button>
                <Button type="button" variant="outline" disabled={loyalty.claimedThisYear.BIRTHDAY} onClick={() => claimMilestone("BIRTHDAY")}>
                  {loyalty.claimedThisYear.BIRTHDAY ? "Birthday claimed" : "Claim birthday"}
                </Button>
                <Button type="button" variant="outline" disabled={loyalty.claimedThisYear.ANNIVERSARY} onClick={() => claimMilestone("ANNIVERSARY")}>
                  {loyalty.claimedThisYear.ANNIVERSARY ? "Anniversary claimed" : "Claim anniversary"}
                </Button>
              </div>
            </form>
          </Card>

          <Card className="account-panel">
            <p className="eyebrow">Invite friends · {referrals.enabled ? `${referrals.rewardCoins} coins per qualified referral` : "Rewards currently paused"}</p>
            <h3>Your referral code</h3>
            <div className="referral-share-row">
              <strong className="referral-code-box">{referrals.referralCode}</strong>
              <Button type="button" variant="outline" onClick={copyReferral}>
                {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                {copied ? "Copied link" : "Copy invite link"}
              </Button>
              <Button asChild variant="outline">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`Join THE MEMENTO with my referral code ${referrals.referralCode}: ${new URL(referrals.referralPath, window.location.origin).toString()}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Share via WhatsApp
                </a>
              </Button>
            </div>
            {!referrals.alreadyReferred && (
              <form className="coupon-row" onSubmit={submitReferralCode}>
                <FormField id="apply-ref-code" label="Have a friend’s referral code?">
                  <Input id="apply-ref-code" value={applyCode} onChange={(e) => setApplyCode(e.target.value)} placeholder="MEM-XXXXXXXX" />
                </FormField>
                <Button type="submit" variant="outline">Apply</Button>
              </form>
            )}
          </Card>

          <section className="marketing-section" aria-labelledby="referral-history-title">
            <SectionHeading id="referral-history-title" title="Referral history" />
            {referrals.history.length === 0 ? (
              <p className="sample-note">No referrals recorded yet.</p>
            ) : (
              <div className="table-scroll" tabIndex={0} role="region" aria-label="Referral history">
                <table className="audit-table">
                  <thead>
                    <tr>
                      <th>Friend</th>
                      <th>Status</th>
                      <th>Reward</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {referrals.history.map((row) => (
                      <tr key={row.id}>
                        <td>{row.referredUser.displayName}</td>
                        <td>{row.status}</td>
                        <td>{row.rewardCoins > 0 ? `+${row.rewardCoins}` : "—"}</td>
                        <td>{new Date(row.createdAt).toLocaleDateString("en-IN")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </AccountShell>
  );
}
