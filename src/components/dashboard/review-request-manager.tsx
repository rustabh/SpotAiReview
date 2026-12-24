"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createReviewRequests, markRequestSent, emailReviewRequest, deleteReviewRequest } from "@/actions/review-requests";
import { requestMessage, smsLink, whatsappLink, normalizePhone } from "@/lib/review-requests";
import { Label, Select, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { Copy, Mail, MessageCircle, MessageSquare, Trash2, Check } from "lucide-react";

type Req = {
  id: string; name: string; phone: string | null; email: string | null; channel: string; status: string;
  sentAt: string | Date | null; createdAt: string | Date; rating: number | null; campaignName: string; url: string;
};

const STATUS_TONE: Record<string, "neutral" | "brand" | "warning" | "success"> = { PENDING: "neutral", SENT: "brand", OPENED: "warning", COMPLETED: "success" };

export function ReviewRequestManager({
  businessId, businessName, campaigns, requests,
}: {
  businessId: string;
  businessName: string;
  campaigns: { id: string; name: string }[];
  requests: Req[];
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [notice, setNotice] = useState<string | undefined>();
  const [copied, setCopied] = useState<string | null>(null);

  // router.refresh() re-mounts this list after a server action, so a one-off notice is carried across via sessionStorage.
  useEffect(() => {
    const saved = sessionStorage.getItem("rr-notice");
    if (saved) {
      setNotice(saved);
      sessionStorage.removeItem("rr-notice");
    }
  }, []);

  function flash(message: string) {
    setNotice(message);
    sessionStorage.setItem("rr-notice", message);
  }

  async function onAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(undefined);
    setNotice(undefined);
    setLoading(true);
    const form = e.currentTarget;
    const fd = new FormData(form);
    const result = await createReviewRequests({
      businessId,
      campaignId: String(fd.get("campaignId")),
      contactsText: String(fd.get("contacts")),
      channel: String(fd.get("channel")) as "WHATSAPP" | "SMS" | "EMAIL" | "LINK",
    });
    setLoading(false);
    if (!result.ok) return setError(result.error);
    const { created, skippedRecent, rejected } = result.data;
    flash(
      `Added ${created} customer${created === 1 ? "" : "s"}.` +
        (skippedRecent ? ` Skipped ${skippedRecent} asked in the last 14 days.` : "") +
        (rejected.length ? ` Couldn't read ${rejected.length} line${rejected.length === 1 ? "" : "s"}: ${rejected.slice(0, 3).join(" | ")}` : "")
    );
    form.reset();
    router.refresh();
  }

  async function sent(id: string) {
    await markRequestSent(businessId, id);
    router.refresh();
  }
  async function email(id: string) {
    setError(undefined);
    const r = await emailReviewRequest(businessId, id);
    if (!r.ok) return setError(r.error);
    flash(r.data.delivered ? "Email sent." : "Email logged (no email provider configured yet).");
    router.refresh();
  }
  async function remove(id: string) {
    await deleteReviewRequest(businessId, id);
    router.refresh();
  }
  async function copy(r: Req) {
    await navigator.clipboard.writeText(requestMessage({ businessName, name: r.name, url: r.url }));
    setCopied(r.id);
    setTimeout(() => setCopied(null), 1500);
    if (r.status === "PENDING") sent(r.id);
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onAdd} className="space-y-3 rounded-2xl border border-border bg-surface p-5">
        {error && <Alert tone="error">{error}</Alert>}
        {notice && <Alert tone="success">{notice}</Alert>}
        <div>
          <Label htmlFor="contacts">Customers (one per line — name and phone and/or email)</Label>
          <Textarea id="contacts" name="contacts" required rows={5} placeholder={"Priya Sharma, 98765 43210\nRahul, rahul@example.com\n+91 99999 11111 Amit"} />
          <p className="mt-1 text-xs text-ink-400">Paste straight from your billing sheet. Duplicates are removed, and anyone asked in the last 14 days is skipped so nobody gets nagged.</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[200px] flex-1">
            <Label htmlFor="campaignId">Campaign</Label>
            <Select id="campaignId" name="campaignId" required defaultValue={campaigns[0]?.id}>
              {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>
          <div>
            <Label htmlFor="channel">Send via</Label>
            <Select id="channel" name="channel" defaultValue="WHATSAPP">
              <option value="WHATSAPP">WhatsApp</option>
              <option value="SMS">SMS</option>
              <option value="EMAIL">Email</option>
              <option value="LINK">Just get links</option>
            </Select>
          </div>
          <Button type="submit" loading={loading}>Add customers</Button>
        </div>
      </form>

      {requests.length === 0 ? (
        <p className="py-8 text-center text-sm text-ink-400">No requests yet. Add the customers you served today and send each a personal link in one tap.</p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {requests.map((r) => {
            const msg = requestMessage({ businessName, name: r.name, url: r.url });
            const phone = r.phone ? normalizePhone(r.phone) : null;
            return (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{r.name}</p>
                  <p className="truncate text-xs text-ink-400">{[r.phone && `+${r.phone}`, r.email].filter(Boolean).join(" · ")} · {r.campaignName}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {r.rating && <Badge tone={r.rating >= 4 ? "success" : "danger"}>{r.rating}★</Badge>}
                  <Badge tone={STATUS_TONE[r.status]}>{r.status.toLowerCase()}</Badge>
                  {phone && (
                    <a href={whatsappLink(phone, msg)} target="_blank" rel="noreferrer" onClick={() => r.status === "PENDING" && sent(r.id)}>
                      <Button size="sm" variant="outline" type="button"><MessageCircle size={14} /> WhatsApp</Button>
                    </a>
                  )}
                  {phone && (
                    <a href={smsLink(phone, msg)} onClick={() => r.status === "PENDING" && sent(r.id)}>
                      <Button size="sm" variant="outline" type="button"><MessageSquare size={14} /> SMS</Button>
                    </a>
                  )}
                  {r.email && <Button size="sm" variant="outline" type="button" onClick={() => email(r.id)}><Mail size={14} /> Email</Button>}
                  <Button size="sm" variant="ghost" type="button" onClick={() => copy(r)} title="Copy message">{copied === r.id ? <Check size={14} /> : <Copy size={14} />}</Button>
                  <button onClick={() => remove(r.id)} className="rounded-lg p-1.5 text-ink-400 hover:bg-red-50 hover:text-red-600" title="Delete"><Trash2 size={14} /></button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
