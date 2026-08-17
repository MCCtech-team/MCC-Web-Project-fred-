export function StatusBadge({ status }: { status: string }) {
  const tone =
    status === "published" || status === "approved" || status === "sent" || status === "contacted" || status === "followed_up" || status === "closed"
      ? "bg-moss/10 text-moss"
      : status === "draft" || status === "pending" || status === "prepared" || status === "new"
        ? "bg-gold/20 text-ink"
        : "bg-clay/15 text-clay";

  return <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] ${tone}`}>{status}</span>;
}
