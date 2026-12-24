"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/rbac";
import { sendEmail } from "@/lib/email";
import { campaignUrl } from "@/lib/qr";
import { parseContacts, requestMessage, requestUrl } from "@/lib/review-requests";
import type { ActionResult } from "./auth";

const REPEAT_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_PER_BATCH = 200;

async function requireManager(businessId: string) {
  const { membership, business } = await requireBusinessAccess(businessId);
  if (membership && membership.role === "STAFF") throw new Error("You don't have permission to send review requests.");
  return business;
}

export async function listReviewRequests(businessId: string) {
  await requireBusinessAccess(businessId);
  const [requests, campaigns] = await Promise.all([
    prisma.reviewRequest.findMany({
      where: { businessId },
      orderBy: { createdAt: "desc" },
      take: 300,
      include: { campaign: { select: { name: true, slug: true } }, session: { select: { completedAt: true, feedback: { select: { rating: true } } } } },
    }),
    prisma.reviewCampaign.findMany({ where: { businessId, status: "ACTIVE" }, select: { id: true, name: true, slug: true }, orderBy: { createdAt: "asc" } }),
  ]);

  const total = requests.length;
  const sent = requests.filter((r) => r.status !== "PENDING").length;
  const opened = requests.filter((r) => r.status === "OPENED" || r.status === "COMPLETED").length;
  const completed = requests.filter((r) => r.status === "COMPLETED").length;

  return {
    campaigns,
    stats: { total, sent, opened, completed },
    requests: requests.map((r) => ({
      id: r.id,
      name: r.name,
      phone: r.phone,
      email: r.email,
      channel: r.channel,
      status: r.status,
      sentAt: r.sentAt,
      openedAt: r.openedAt,
      createdAt: r.createdAt,
      rating: r.session?.feedback?.rating ?? null,
      campaignName: r.campaign.name,
      url: requestUrl(campaignUrl(r.campaign.slug), r.token),
    })),
  };
}

export async function createReviewRequests(input: {
  businessId: string;
  campaignId: string;
  contactsText: string;
  channel: "WHATSAPP" | "SMS" | "EMAIL" | "LINK";
}): Promise<ActionResult<{ created: number; skippedRecent: number; rejected: string[] }>> {
  let business;
  try {
    business = await requireManager(input.businessId);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const campaign = await prisma.reviewCampaign.findFirst({ where: { id: input.campaignId, businessId: business.id, status: "ACTIVE" } });
  if (!campaign) return { ok: false, error: "Pick an active campaign." };

  const { contacts, rejected } = parseContacts(input.contactsText);
  if (contacts.length === 0) {
    return { ok: false, error: rejected.length ? "No valid phone numbers or emails found." : "Add at least one customer." };
  }
  if (contacts.length > MAX_PER_BATCH) return { ok: false, error: `Add at most ${MAX_PER_BATCH} customers at a time.` };

  // Don't nag: skip anyone we already asked in the last 14 days.
  const since = new Date(Date.now() - REPEAT_WINDOW_MS);
  const recent = await prisma.reviewRequest.findMany({
    where: { businessId: business.id, createdAt: { gte: since } },
    select: { phone: true, email: true },
  });
  const recentKeys = new Set(recent.flatMap((r) => [r.phone, r.email].filter(Boolean) as string[]));
  const fresh = contacts.filter((c) => !(c.phone && recentKeys.has(c.phone)) && !(c.email && recentKeys.has(c.email)));

  if (fresh.length) {
    await prisma.reviewRequest.createMany({
      data: fresh.map((c) => ({
        businessId: business.id,
        campaignId: campaign.id,
        token: randomBytes(9).toString("base64url"),
        name: c.name,
        phone: c.phone ?? null,
        email: c.email ?? null,
        channel: input.channel === "EMAIL" && !c.email ? "LINK" : input.channel,
      })),
    });
  }

  revalidatePath("/dashboard/review-requests");
  return { ok: true, data: { created: fresh.length, skippedRecent: contacts.length - fresh.length, rejected } };
}

export async function markRequestSent(businessId: string, requestId: string): Promise<ActionResult> {
  try {
    await requireManager(businessId);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  await prisma.reviewRequest.updateMany({
    where: { id: requestId, businessId, status: "PENDING" },
    data: { status: "SENT", sentAt: new Date() },
  });
  revalidatePath("/dashboard/review-requests");
  return { ok: true, data: undefined };
}

export async function emailReviewRequest(businessId: string, requestId: string): Promise<ActionResult<{ delivered: boolean }>> {
  let business;
  try {
    business = await requireManager(businessId);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const req = await prisma.reviewRequest.findFirst({ where: { id: requestId, businessId }, include: { campaign: true } });
  if (!req) return { ok: false, error: "Request not found." };
  if (!req.email) return { ok: false, error: "This customer has no email address." };

  const url = requestUrl(campaignUrl(req.campaign.slug), req.token);
  const message = requestMessage({ businessName: business.name, name: req.name, url });
  const result = await sendEmail({
    to: req.email,
    subject: `How was your experience at ${business.name}?`,
    html: `<p style="margin:0 0 16px;">${message.replace(url, "").trim()}</p>
      <a href="${url}" style="display:inline-block;background:#27272a;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:10px;">Share your experience</a>`,
  });
  if (!result.ok) return { ok: false, error: "Couldn't send the email. Try again." };

  await prisma.reviewRequest.update({ where: { id: req.id }, data: { channel: "EMAIL", status: req.status === "PENDING" ? "SENT" : req.status, sentAt: req.sentAt ?? new Date() } });
  revalidatePath("/dashboard/review-requests");
  return { ok: true, data: { delivered: result.delivered } };
}

export async function deleteReviewRequest(businessId: string, requestId: string): Promise<ActionResult> {
  try {
    await requireManager(businessId);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  await prisma.reviewRequest.deleteMany({ where: { id: requestId, businessId } });
  revalidatePath("/dashboard/review-requests");
  return { ok: true, data: undefined };
}
