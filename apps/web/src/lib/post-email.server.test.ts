import { describe, expect, test } from "vite-plus/test";

import { newPostEmail } from "./post-email.server";

const base = {
  origin: "https://nagi.test",
  author: { username: "carol", name: "", image: null },
  post: { id: "p1", caption: "", location: "", createdAt: new Date("2026-01-02") },
};
const img = { key: "abc", width: 4, height: 3 };

describe("newPostEmail", () => {
  test("names the author and photo count in the subject", () => {
    expect(newPostEmail({ ...base, post: { ...base.post, images: [img] } }).subject).toBe(
      "@carol shared a new photo",
    );
    const multi = newPostEmail({
      ...base,
      author: { ...base.author, name: "Carol" },
      post: { ...base.post, images: [img, img, img] },
    });
    expect(multi.subject).toBe("Carol shared 3 new photos");
    expect(multi.html).toContain("+2 more photos");
  });

  test("previews the caption and location in the inbox", () => {
    const preheader = (post: { caption: string; location: string }) =>
      newPostEmail({ ...base, post: { ...base.post, ...post, images: [img] } }).html.match(
        /<div style="display:none[^>]*>(.*?)&#847;/,
      )?.[1];
    expect(preheader({ caption: "Sunset", location: "Oslo" })).toBe("“Sunset” · 📍 Oslo");
    expect(preheader({ caption: "", location: "" })).toBe("Tap to see the post on Nagi.");
  });

  test("links to the post and escapes user content", () => {
    const { html, text } = newPostEmail({
      ...base,
      post: { ...base.post, images: [img], caption: "<b>hi</b>" },
    });
    expect(html).toContain("https://nagi.test/post/p1");
    expect(html).toContain("https://nagi.test/media/abc");
    expect(html).toContain("&lt;b&gt;hi&lt;/b&gt;");
    expect(html).not.toContain("<b>hi</b>");
    expect(text).toContain("View post: https://nagi.test/post/p1");
  });
});
