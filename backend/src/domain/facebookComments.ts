// Which Facebook comments the comment poller answers. Facebook only sends comment webhooks to apps
// that are Live, so the server also reads recent comments itself; both paths share one "handled" list,
// so a comment is answered once whichever path sees it first.

/** How often the poller reads comments, and how far back it looks. */
export const COMMENT_POLL_EVERY_MS = 20_000;
/** Older comments are left alone: no surprise answers to old posts after a deploy or an outage. */
export const COMMENT_POLL_WINDOW_MS = 10 * 60_000;
/** Recent posts checked per page on each run (a Live counts as a post). */
export const COMMENT_POLL_POSTS = 10;

export interface FetchedComment {
  id: string;
  message?: string | null;
  createdTime: string;
  fromId?: string | null;
  fromName?: string | null;
}

/** New customer comments worth answering: recent, not from the page itself, with text, not handled yet. */
export function commentsToHandle(comments: FetchedComment[], o: { pageId: string; handled: Set<string>; now?: Date; windowMs?: number }) {
  const since = (o.now ?? new Date()).getTime() - (o.windowMs ?? COMMENT_POLL_WINDOW_MS);
  const seen = new Set<string>();
  return comments
    .filter((c) => {
      if (!c.id || seen.has(c.id)) return false;
      seen.add(c.id);
      const at = Date.parse(c.createdTime);
      return Number.isFinite(at) && at >= since
        && !!c.message?.trim()
        && !!c.fromId && c.fromId !== o.pageId
        && !o.handled.has(c.id);
    })
    .sort((a, b) => Date.parse(a.createdTime) - Date.parse(b.createdTime));
}
