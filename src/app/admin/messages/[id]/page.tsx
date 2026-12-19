import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardShell, GlassHUDCard } from "@/components/admin/AdminHUD";
import ContactMessageActions from "@/components/admin/messages/ContactMessageActions";
import ContactNotificationPanel from "@/components/admin/messages/ContactNotificationPanel";
import { isValidContactMessageId, type ContactMessageStatus } from "@/lib/contact/messages";
import { requireAdmin } from "@/server/admin";
import { getContactMessage, getContactMessageOverview } from "@/server/contact-messages";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

function timestamp(value: Date | string | null) {
  if (!value) return "—";
  return <time dateTime={new Date(value).toISOString()}>{new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))}</time>;
}

export default async function AdminMessageDetailPage({ params }: Context) {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!isValidContactMessageId(id)) notFound();
  const message = await getContactMessage(id);
  if (!message) notFound();
  const overview = await getContactMessageOverview().catch(() => null);
  const inquiryLabel = message.inquiryType.replaceAll("_", " ").toLowerCase();
  const mailSubject = message.subject?.trim() ? `Re: ${message.subject.trim()}` : `Re: your ${inquiryLabel} message`;
  const mailto = `mailto:${encodeURIComponent(message.email)}?subject=${encodeURIComponent(mailSubject)}`;

  return <DashboardShell email={admin.email} newMessageCount={overview?.newMessages}>
    <main className="mx-auto grid w-full max-w-5xl gap-4 pt-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="hud-muted text-[10px] font-bold tracking-[.2em]">OWNER COMMUNICATIONS</p><h1 className="hud-display mt-2 text-xl sm:text-2xl">MESSAGE DETAIL</h1></div>
        <Link href="/admin/messages" className="hud-button hud-button-secondary">← BACK TO INBOX</Link>
      </div>

      <GlassHUDCard className="p-4 sm:p-6">
        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(220px,.65fr)]">
          <section className="min-w-0">
            <p className="hud-muted text-xs">SENDER</p>
            <h2 className="hud-display mt-2 break-words text-base">{message.name}</h2>
            <a href={mailto} className="mt-2 inline-block break-all text-sm text-cyan-200 underline underline-offset-4">{message.email}</a>
            <p className="hud-muted mt-4 text-xs">INQUIRY TYPE</p>
            <p className="mt-1 text-sm">{message.inquiryType.replaceAll("_", " ")}</p>
            {message.subject && <><p className="hud-muted mt-4 text-xs">SUBJECT</p><p className="mt-1 text-sm">{message.subject}</p></>}
          </section>
          <dl className="grid content-start gap-3 border-t border-cyan-100/10 pt-4 text-sm sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
            <div><dt className="hud-muted text-xs">STATUS</dt><dd className="mt-1 font-semibold">{message.status}</dd></div>
            <div><dt className="hud-muted text-xs">SUBMITTED</dt><dd className="mt-1">{timestamp(message.createdAt)}</dd></div>
            <div><dt className="hud-muted text-xs">LAST UPDATED</dt><dd className="mt-1">{timestamp(message.updatedAt)}</dd></div>
            <div><dt className="hud-muted text-xs">READ</dt><dd className="mt-1">{timestamp(message.readAt)}</dd></div>
            <div><dt className="hud-muted text-xs">REPLIED</dt><dd className="mt-1">{timestamp(message.repliedAt)}</dd></div>
            <div><dt className="hud-muted text-xs">ARCHIVED</dt><dd className="mt-1">{timestamp(message.archivedAt)}</dd></div>
          </dl>
        </div>
      </GlassHUDCard>

      <section className="hud-panel rounded-2xl p-4 sm:p-6" aria-labelledby="contact-message-content">
        <h2 id="contact-message-content" className="hud-display text-xs">MESSAGE</h2>
        <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-100">{message.message}</p>
      </section>

      <ContactNotificationPanel messageId={message.id} notification={message.notification} />

      <div className="hud-panel grid gap-3 rounded-2xl p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div><p className="hud-display text-xs">MESSAGE ACTIONS</p><p className="hud-muted mt-1 text-xs">Replies open in your email app. Mark a message replied after you send it.</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <a href={mailto} className="hud-button hud-button-secondary">REPLY BY EMAIL</a>
          <ContactMessageActions id={message.id} senderName={message.name} initialStatus={message.status as ContactMessageStatus} />
        </div>
      </div>
    </main>
  </DashboardShell>;
}
