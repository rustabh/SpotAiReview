import Link from "next/link";
import { listMyBusinesses } from "@/actions/business";
import { listReviewRequests } from "@/actions/review-requests";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { BusinessSwitcher } from "@/components/dashboard/business-switcher";
import { ReviewRequestManager } from "@/components/dashboard/review-request-manager";
import { Send, Eye, CheckCircle2, Users } from "lucide-react";
import { percentage } from "@/lib/utils";

export default async function ReviewRequestsPage({ searchParams }: { searchParams: Promise<{ businessId?: string }> }) {
  const [businesses, params] = await Promise.all([listMyBusinesses(), searchParams]);
  const business = businesses.find((b) => b.id === params.businessId) ?? businesses[0];

  if (!business) {
    return (
      <div>
        <PageHeader title="Review Requests" description="Ask customers for a review in one tap." />
        <EmptyState icon={Send} title="Add a business first" description="Create a business and a campaign to start sending review requests." />
      </div>
    );
  }

  const { campaigns, stats, requests } = await listReviewRequests(business.id);

  return (
    <div>
      <PageHeader
        title="Review Requests"
        description="Send each customer a personal link on WhatsApp, SMS or email — and see who opened it and who left feedback."
        action={businesses.length > 1 ? <BusinessSwitcher businesses={businesses} value={business.id} basePath="/dashboard/review-requests" /> : undefined}
      />

      {campaigns.length === 0 ? (
        <EmptyState
          icon={Send}
          title="Create a campaign first"
          description="Review requests link to one of your campaigns."
          action={<Link href="/dashboard/campaigns/new"><Button>Create campaign</Button></Link>}
        />
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <StatCard label="Customers added" value={stats.total} icon={Users} />
            <StatCard label="Requests sent" value={stats.sent} icon={Send} />
            <StatCard label="Opened" value={stats.opened} icon={Eye} hint={`${percentage(stats.opened, stats.sent || 1)}% of sent`} />
            <StatCard label="Feedback given" value={stats.completed} icon={CheckCircle2} hint={`${percentage(stats.completed, stats.sent || 1)}% of sent`} />
          </div>
          <ReviewRequestManager businessId={business.id} businessName={business.name} campaigns={campaigns} requests={JSON.parse(JSON.stringify(requests))} />
        </>
      )}
    </div>
  );
}
