import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ThumbsUp, ThumbsDown, Reply } from "lucide-react";
import type { getCustomerVoice } from "@/actions/analytics";

type Voice = Awaited<ReturnType<typeof getCustomerVoice>>;

function Split({ positive, negative }: { positive: number; negative: number }) {
  const total = positive + negative || 1;
  return (
    <div className="flex h-2 w-full overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
      <div className="bg-emerald-500" style={{ width: `${(positive / total) * 100}%` }} />
      <div className="bg-red-500" style={{ width: `${(negative / total) * 100}%` }} />
    </div>
  );
}

export function CustomerVoice({ voice }: { voice: Voice }) {
  const { themes, attributes, nps, sampleSize, googleStats } = voice;
  const best = themes.filter((t) => t.positive > t.negative).slice(0, 2);
  const worst = themes.filter((t) => t.negative > t.positive).sort((a, b) => b.negative - a.negative).slice(0, 2);

  return (
    <div className="mt-6 space-y-6">
      <h2 className="font-heading text-lg font-bold tracking-tight text-foreground">Customer Voice</h2>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-ink-500">Satisfaction score</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">{nps === null ? "–" : nps}</p>
          <p className="mt-1 text-xs text-ink-400">Happy (4–5★) minus unhappy (1–2★), across {sampleSize} ratings. Higher is better.</p>
        </Card>
        <Card className="p-5">
          <p className="flex items-center gap-1.5 text-sm text-ink-500"><ThumbsUp size={14} className="text-emerald-500" /> Customers love</p>
          <p className="mt-1 text-sm font-medium text-foreground">{best.length ? best.map((t) => t.label).join(" · ") : "Not enough comments yet"}</p>
          <p className="mt-3 flex items-center gap-1.5 text-sm text-ink-500"><ThumbsDown size={14} className="text-red-500" /> Needs attention</p>
          <p className="mt-1 text-sm font-medium text-foreground">{worst.length ? worst.map((t) => t.label).join(" · ") : "Nothing stands out"}</p>
        </Card>
        <Card className="p-5">
          <p className="flex items-center gap-1.5 text-sm text-ink-500"><Reply size={14} /> Google reply rate</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">{googleStats.responseRate === null ? "–" : `${googleStats.responseRate}%`}</p>
          <p className="mt-1 text-xs text-ink-400">
            {googleStats.total ? `${googleStats.awaitingReply} of ${googleStats.total} reviews still need a reply${googleStats.avg ? ` · avg ${googleStats.avg}★` : ""}` : "Connect Google to track replies."}
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>What people talk about</CardTitle></CardHeader>
          <CardContent>
            {themes.length === 0 ? (
              <p className="py-6 text-center text-sm text-ink-400">Themes appear once customers leave written feedback or Google reviews.</p>
            ) : (
              <ul className="space-y-3">
                {themes.map((t) => (
                  <li key={t.key}>
                    <div className="mb-1 flex justify-between text-sm"><span className="font-medium text-foreground">{t.label}</span><span className="text-xs text-ink-400">{t.positive} positive · {t.negative} negative</span></div>
                    <Split positive={t.positive} negative={t.negative} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Experience highlights</CardTitle></CardHeader>
          <CardContent>
            {attributes.length === 0 ? (
              <p className="py-6 text-center text-sm text-ink-400">No experience tags selected yet.</p>
            ) : (
              <ul className="space-y-3">
                {attributes.map((a) => (
                  <li key={a.label}>
                    <div className="mb-1 flex justify-between text-sm"><span className="font-medium text-foreground">{a.label}</span><span className="text-xs text-ink-400">{a.positive + a.negative}</span></div>
                    <Split positive={a.positive} negative={a.negative} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
