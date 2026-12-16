import { DashboardShell, GlassHUDCard } from "@/components/admin/AdminHUD";
import { notFound } from "next/navigation";
import ContactMessageList from "@/components/admin/messages/ContactMessageList";
import MessageRefreshButton from "@/components/admin/messages/MessageRefreshButton";
import AdminSelect from "@/components/admin/ui/AdminSelect";
import { isContactMessageFilter, type ContactMessageFilter } from "@/lib/contact/messages";
import { requireAdmin } from "@/server/admin";
import { getContactMessageOverview, listContactMessages } from "@/server/contact-messages";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const filterOptions = [
  { value: "INBOX", label: "Inbox (hide archived)" },
  { value: "ALL", label: "All messages" },
  { value: "NEW", label: "New" },
  { value: "READ", label: "Read" },
  { value: "REPLIED", label: "Replied" },
  { value: "ARCHIVED", label: "Archived" },
] as const;

const statItems = [
  { key: "total", label: "Total Messages" },
  { key: "newMessages", label: "New Messages" },
  { key: "read", label: "Read Messages" },
  { key: "replied", label: "Replied Messages" },
  { key: "archived", label: "Archived Messages" },
] as const;

export default async function AdminMessagesPage({ searchParams }: { searchParams: SearchParams }) {
  const admin = await requireAdmin();
  const params = await searchParams;
  if (params.q !== undefined && (typeof params.q !== "string" || params.q.trim().length > 100)) notFound();
  if (params.status !== undefined && (typeof params.status !== "string" || !isContactMessageFilter(params.status))) notFound();
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const status: ContactMessageFilter = params.status === undefined ? "INBOX" : params.status as ContactMessageFilter;
  const page = typeof params.page === "string" && /^\d+$/.test(params.page)
    ? Math.min(10000, Math.max(1, Number(params.page)))
    : 1;
  const [overview, result] = await Promise.all([
    getContactMessageOverview(),
    listContactMessages({ query: query || undefined, status, page }),
  ]);
  const refreshParams = new URLSearchParams();
  if (query) refreshParams.set("q", query);
  if (status !== "INBOX") refreshParams.set("status", status);
  refreshParams.set("page", String(result.page));

  return <DashboardShell email={admin.email} newMessageCount={overview.newMessages}>
    <main className="mx-auto w-full max-w-6xl pt-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="hud-muted text-[10px] font-bold tracking-[.2em]">OWNER COMMUNICATIONS</p><h1 className="hud-display mt-2 text-xl sm:text-2xl">MESSAGES</h1><p className="hud-muted mt-2 text-sm">Review and manage contact form submissions.</p></div>
        <MessageRefreshButton search={`?${refreshParams.toString()}`} />
      </header>

      <section aria-label="Message statistics" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {statItems.map(({ key, label }) => <GlassHUDCard key={key} className="hud-metric min-h-0 p-4">
          <p className="hud-muted text-xs">{label}</p>
          <p className="hud-display mt-3 text-xl">{overview[key]}</p>
        </GlassHUDCard>)}
      </section>

      <form action="/admin/messages" method="get" className="hud-panel mt-6 grid gap-3 rounded-2xl p-4 md:grid-cols-[minmax(220px,1fr)_240px_auto] md:items-end">
        <label className="grid gap-2 text-xs text-cyan-50">Search sender
          <input className="hud-input" name="q" type="search" maxLength={100} defaultValue={query} placeholder="Name or email address" />
        </label>
        <AdminSelect name="status" label="Message status" defaultValue={status} options={filterOptions} />
        <button className="hud-button hud-button-secondary min-h-11" type="submit">FILTER MESSAGES</button>
      </form>

      <ContactMessageList result={result} query={query} status={status} totalMessages={overview.total} />
    </main>
  </DashboardShell>;
}
