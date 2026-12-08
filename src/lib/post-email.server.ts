import type { DB } from "#/db";
import { escapeHtml, sendBulkEmail } from "#/lib/email.server";
import { mediaUrl } from "#/lib/media";
import { getUser, listNewPostRecipients } from "#/lib/nagi.server";
import type { PostImage, UserSummary } from "#/lib/types";
import { formatDate } from "#/lib/utils";

// Mirrors the app's theme tokens (src/styles.css) as hex, since email clients don't do oklch.
const C = {
  fg: "#0a0a0a",
  muted: "#a1a1a1",
  border: "#e5e5e5",
  bg: "#f5f5f5",
  primary: "#0092b8",
};
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const WIDTH = 480;

export function newPostEmail({
  origin,
  author,
  post,
}: {
  origin: string;
  author: Pick<UserSummary, "username" | "name" | "image">;
  post: { id: string; images: PostImage[]; caption: string; location: string; createdAt: Date };
}) {
  const who = author.name || `@${author.username}`;
  const count = post.images.length;
  const subject = `${who} shared ${count === 1 ? "a new photo" : `${count} new photos`}`;
  const postUrl = `${origin}/post/${post.id}`;
  const profileUrl = `${origin}/profile`;
  const [first] = post.images;
  const photoHeight = first.width ? Math.round((WIDTH * first.height) / first.width) : WIDTH;
  const date = formatDate(post.createdAt, { year: "numeric", month: "long", day: "numeric" });
  const e = escapeHtml;
  const preview =
    [post.caption && `“${post.caption}”`, post.location && `📍 ${post.location}`]
      .filter(Boolean)
      .join(" · ") || "Tap to see the post on Nagi.";
  // Filler stops inbox previews from spilling into the body text after the preheader.
  const previewFiller = "&#847;&zwnj;&nbsp;".repeat(100);

  const avatar = author.image
    ? `<img src="${e(origin + mediaUrl(author.image))}" width="36" height="36" alt="" style="display:block;width:36px;height:36px;border-radius:50%;object-fit:cover">`
    : `<div style="width:36px;height:36px;border-radius:50%;background:${C.bg};color:${C.muted};font-size:15px;font-weight:600;line-height:36px;text-align:center">${e(author.username[0].toUpperCase())}</div>`;

  const html = `<!doctype html>
<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:${C.bg};font-family:${FONT};color:${C.fg}">
<div style="display:none;max-height:0;overflow:hidden">${e(preview)}${previewFiller}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="${WIDTH}" cellpadding="0" cellspacing="0" style="width:100%;max-width:${WIDTH}px">
    <tr><td style="padding:0 4px 16px">
      <a href="${e(origin)}" style="text-decoration:none;color:${C.fg}"><img src="${e(origin)}/icon-192.png" width="28" height="28" alt="" style="vertical-align:middle;border-radius:6px"><span style="vertical-align:middle;margin-left:8px;font-size:16px;font-weight:600">Nagi</span></a>
    </td></tr>
    <tr><td style="background:#ffffff;border:1px solid ${C.border};border-radius:12px;overflow:hidden">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td style="padding:16px">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td width="36" style="vertical-align:middle">${avatar}</td>
            <td style="vertical-align:middle;padding-left:12px">
              <div style="font-size:14px;font-weight:600">${e(author.username)}</div>
              ${post.location ? `<div style="font-size:12px;color:${C.muted};margin-top:2px">${e(post.location)}</div>` : ""}
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:${C.bg}">
          <a href="${e(postUrl)}"><img src="${e(origin + mediaUrl(first.key))}" width="${WIDTH}" height="${photoHeight}" alt="${e(post.caption || `Photo by ${author.username}`)}" style="display:block;width:100%;height:auto;border:0"></a>
        </td></tr>
        <tr><td style="padding:16px">
          ${count > 1 ? `<p style="margin:0 0 8px;font-size:13px;color:${C.muted}">+${count - 1} more photo${count > 2 ? "s" : ""}</p>` : ""}
          ${post.caption ? `<p style="margin:0 0 4px;font-size:15px;line-height:1.5;white-space:pre-line">${e(post.caption)}</p>` : ""}
          <p style="margin:0 0 20px;font-size:12px;color:${C.muted}">${e(date)}</p>
          <a href="${e(postUrl)}" style="display:inline-block;background:${C.primary};color:#ffffff;text-decoration:none;font-size:14px;font-weight:500;padding:10px 18px;border-radius:6px">View post</a>
        </td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:16px 4px 0;font-size:12px;line-height:1.5;color:${C.muted}">
      You're getting this because you follow @${e(author.username)} on Nagi. You can turn off new post emails on <a href="${e(profileUrl)}" style="color:${C.muted}">your profile</a>.
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;

  const text = [
    subject,
    post.location,
    post.caption,
    date,
    `View post: ${postUrl}`,
    `You're getting this because you follow @${author.username} on Nagi. Turn off new post emails on your profile: ${profileUrl}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  return { subject, html, text };
}

export async function emailFollowersAboutPost(
  db: DB,
  origin: string,
  authorId: string,
  post: { id: string; images: PostImage[]; caption: string; location: string },
) {
  const recipients = listNewPostRecipients(db, authorId);
  if (recipients.length === 0) return;
  const author = getUser(db, authorId);
  if (!author) return;
  const { subject, ...content } = newPostEmail({
    origin,
    author,
    post: { ...post, createdAt: new Date() },
  });
  await sendBulkEmail(recipients, subject, content);
}
