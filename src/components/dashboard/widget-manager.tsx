"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateWidgetSettings, addTestimonial, deleteTestimonial } from "@/actions/widget";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Check, Copy, Trash2 } from "lucide-react";

type T = { id: string; authorName: string; rating: number; text: string; source: string | null };

export function WidgetManager({
  businessId, slug, enabled, minRating, testimonials, baseUrl,
}: {
  businessId: string; slug: string; enabled: boolean; minRating: number; testimonials: T[]; baseUrl: string;
}) {
  const router = useRouter();
  const [on, setOn] = useState(enabled);
  const [min, setMin] = useState(minRating);
  const [error, setError] = useState<string | undefined>();
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const src = `${baseUrl}/widget/${slug}`;
  const snippet = `<iframe src="${src}" style="width:100%;height:560px;border:0;border-radius:16px" loading="lazy" title="Customer reviews"></iframe>`;

  async function save(nextOn = on, nextMin = min) {
    setSaving(true);
    setError(undefined);
    const r = await updateWidgetSettings(businessId, { enabled: nextOn, minRating: nextMin });
    setSaving(false);
    if (!r.ok) setError(r.error);
    else router.refresh();
  }

  async function onAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(undefined);
    const form = e.currentTarget;
    const fd = new FormData(form);
    const r = await addTestimonial(businessId, {
      authorName: String(fd.get("authorName")), rating: Number(fd.get("rating")), text: String(fd.get("text")), source: String(fd.get("source") ?? ""),
    });
    if (!r.ok) return setError(r.error);
    form.reset();
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {error && <Alert tone="error">{error}</Alert>}

      <div className="space-y-4 rounded-2xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm font-medium text-foreground">
            <input type="checkbox" checked={on} onChange={(e) => { setOn(e.target.checked); save(e.target.checked, min); }} className="h-4 w-4" />
            Show the review widget publicly
          </label>
          <div className="flex items-center gap-2">
            <Label htmlFor="min" className="mb-0">Show reviews rated at least</Label>
            <Select id="min" value={min} onChange={(e) => { setMin(Number(e.target.value)); save(on, Number(e.target.value)); }} className="w-auto" disabled={saving}>
              {[5, 4, 3].map((n) => <option key={n} value={n}>{n} ★</option>)}
            </Select>
          </div>
        </div>

        {on ? (
          <>
            <div>
              <Label>Paste this on your website (works on Wix, WordPress, Shopify, Webflow, plain HTML)</Label>
              <div className="flex gap-2">
                <Input readOnly value={snippet} className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
                <Button type="button" variant="outline" onClick={async () => { await navigator.clipboard.writeText(snippet); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                </Button>
              </div>
            </div>
            <iframe src={src} title="Widget preview" className="h-[460px] w-full rounded-xl border border-border" />
          </>
        ) : (
          <p className="text-sm text-ink-400">Turn the widget on to get your embed code. It shows your Google reviews (once connected) and the testimonials you add below — never private feedback.</p>
        )}
      </div>

      <div className="space-y-4 rounded-2xl border border-border bg-surface p-5">
        <h2 className="text-sm font-semibold text-foreground">Add a review manually</h2>
        <p className="-mt-2 text-xs text-ink-400">Copy a great review you already received (Google, Zomato, Instagram…) so the widget has content even before Google is connected.</p>
        <form onSubmit={onAdd} className="grid gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2"><Label htmlFor="authorName">Customer name</Label><Input id="authorName" name="authorName" required placeholder="Priya S." /></div>
          <div><Label htmlFor="rating">Rating</Label><Select id="rating" name="rating" defaultValue="5">{[5, 4, 3].map((n) => <option key={n} value={n}>{n} ★</option>)}</Select></div>
          <div><Label htmlFor="source">Source</Label><Input id="source" name="source" placeholder="Google" /></div>
          <div className="sm:col-span-4"><Label htmlFor="text">Review</Label><Textarea id="text" name="text" required rows={3} maxLength={600} /></div>
          <div className="sm:col-span-4"><Button type="submit">Add review</Button></div>
        </form>
        {testimonials.length > 0 && (
          <ul className="divide-y divide-border">
            {testimonials.map((t) => (
              <li key={t.id} className="flex items-start justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium text-foreground">{t.authorName} · {t.rating}★ {t.source && <span className="text-xs text-ink-400">({t.source})</span>}</p>
                  <p className="text-sm text-ink-500">{t.text}</p>
                </div>
                <button onClick={async () => { await deleteTestimonial(businessId, t.id); router.refresh(); }} className="rounded-lg p-1.5 text-ink-400 hover:bg-red-50 hover:text-red-600" title="Delete"><Trash2 size={14} /></button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
