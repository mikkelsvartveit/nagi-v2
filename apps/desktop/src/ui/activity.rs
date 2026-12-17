use app_core::{display_name, format_short_date, types};
use rune::{Cursor, El, SurfaceFit, col, el, row, text};
use rune_kit::{Button, ButtonVariant, ControlSize};

use crate::state::{AppState, Route};
use crate::theme::{ICON_BELL, NagiTheme};
use crate::ui::{empty_state, user_avatar};

enum ActivityEntry<'a> {
    Request(&'a types::ActivityFollowItem),
    Follow(&'a types::ActivityFollowItem),
    Like(&'a types::ActivityLikeItem),
}

impl<'a> ActivityEntry<'a> {
    fn created_at(&self) -> &str {
        match self {
            Self::Request(r) => &r.created_at,
            Self::Follow(f) => &f.created_at,
            Self::Like(l) => &l.created_at,
        }
    }
}

pub fn view(s: &AppState, theme: &NagiTheme) -> El {
    let k = &theme.kit;

    if s.activity_loading && s.activity.is_none() {
        return col()
            .w_full()
            .py(64.0)
            .items_center()
            .child(text("Loading activity…").font(k.ty.body).color(theme.subtle_text));
    }

    let Some(data) = &s.activity else {
        return empty_state(
            "No activity yet",
            "When friends like your posts or ask to follow you, you'll see it here.",
            &ICON_BELL,
            theme,
        );
    };

    let mut entries: Vec<ActivityEntry<'_>> = Vec::new();
    for r in &data.pending_requests {
        entries.push(ActivityEntry::Request(r));
    }
    for f in &data.recent_follows {
        entries.push(ActivityEntry::Follow(f));
    }
    for l in &data.recent_likes {
        entries.push(ActivityEntry::Like(l));
    }
    entries.sort_by(|a, b| b.created_at().cmp(a.created_at()));

    if entries.is_empty() {
        return empty_state(
            "No activity yet",
            "When friends like your posts or ask to follow you, you'll see it here.",
            &ICON_BELL,
            theme,
        );
    }

    let mut list = col().key("activity-list").w_full().gap(10.0);
    for entry in entries {
        let row_el = match entry {
            ActivityEntry::Request(r) => {
                let busy = s.activity_busy_id.as_deref() == Some(r.id.as_str());
                let accept_id = r.id.clone();
                let decline_id = r.id.clone();
                let trailing = row()
                    .gap(8.0)
                    .items_center()
                    .child(
                        Button::new("Accept")
                            .skin(theme.primary_skin())
                            .control_size(ControlSize::Regular)
                            .disabled(busy)
                            .on_press(move |s: &mut AppState| {
                                s.respond_follow_request(accept_id.clone(), true);
                            })
                            .build(k)
                            .key(format!("req-accept-{}", r.id)),
                    )
                    .child(
                        Button::new("Decline")
                            .variant(ButtonVariant::Outline)
                            .control_size(ControlSize::Regular)
                            .disabled(busy)
                            .on_press(move |s: &mut AppState| {
                                s.respond_follow_request(decline_id.clone(), false);
                            })
                            .build(k)
                            .key(format!("req-decline-{}", r.id)),
                    );
                activity_row(
                    s,
                    &format!("req-{}", r.id),
                    &r.user,
                    Some("requested to follow you"),
                    &r.created_at,
                    trailing,
                    theme,
                )
            }
            ActivityEntry::Follow(f) => {
                let is_following = data.following_ids.iter().any(|id| id == &f.user.id);
                let is_pending = data.pending_following_ids.iter().any(|id| id == &f.user.id);
                let busy = s.follow_busy_ids.contains(&f.user.id);
                let uid = f.user.id.clone();
                let active = is_following || is_pending;
                let label = if is_following {
                    "Following"
                } else if is_pending {
                    "Requested"
                } else {
                    "Follow back"
                };
                let mut btn = Button::new(label)
                    .control_size(ControlSize::Regular)
                    .disabled(busy)
                    .on_press(move |s: &mut AppState| s.toggle_follow(uid.clone(), active));
                btn = if active {
                    btn.variant(ButtonVariant::Outline)
                } else {
                    btn.skin(theme.primary_skin())
                };
                let trailing = btn.build(k).key(format!("follow-back-{}", f.user.id));

                activity_row(
                    s,
                    &format!("fol-{}", f.id),
                    &f.user,
                    Some("started following you"),
                    &f.created_at,
                    trailing,
                    theme,
                )
            }
            ActivityEntry::Like(l) => {
                let post_id = l.post.id.clone();
                let mut thumb = el()
                    .key(format!("like-thumb-{}", l.id))
                    .role("button")
                    .label("View liked post")
                    .size(46.0, 46.0)
                    .radius(8.0)
                    .clip_rounded(8.0)
                    .cursor(Cursor::Pointer)
                    .fill(theme.photo_mat)
                    .border(1.0, theme.card_border)
                    .on_press(move |s: &mut AppState| {
                        s.push_route(Route::PostDetail(post_id.clone()));
                    });
                if let Some(first) = l.post.images.first()
                    && let Some(img) = s.media_image(&first.key, true)
                {
                    thumb = thumb.pixels_fit(img.pixels(), SurfaceFit::Fill);
                }

                activity_row(
                    s,
                    &format!("like-{}", l.id),
                    &l.user,
                    Some("liked your post"),
                    &l.created_at,
                    thumb,
                    theme,
                )
            }
        };
        list = list.child(row_el);
    }
    list
}

fn activity_row(
    s: &AppState,
    key: &str,
    user: &types::UserSummary,
    action: Option<&str>,
    created_at: &str,
    trailing: El,
    theme: &NagiTheme,
) -> El {
    let k = &theme.kit;
    let c = &k.c;
    let dname = display_name(&user.name, &user.username);
    let username = user.username.clone();
    let username_for_text = user.username.clone();

    let summary = match action {
        Some(act) => format!("{dname} {act}"),
        None => dname,
    };

    row()
        .key(key.to_string())
        .w_full()
        .px(16.0)
        .py(13.0)
        .gap(12.0)
        .items_center()
        .radius(12.0)
        .fill(theme.card_bg)
        .border(1.0, theme.card_border)
        .child(
            el().cursor(Cursor::Pointer)
                .child(user_avatar(s, user, 42.0, theme))
                .on_press(move |s: &mut AppState| {
                    s.push_route(Route::UserProfile(username.clone()));
                }),
        )
        .child(
            col()
                .grow(1.0)
                .shrink()
                .gap(2.0)
                .child(
                    el().cursor(Cursor::Pointer)
                        .child(text(summary).font(k.ty.ui_medium).color(c.text_base).wrap())
                        .on_press(move |s: &mut AppState| {
                            s.push_route(Route::UserProfile(username_for_text.clone()));
                        }),
                )
                .child(
                    text(format_short_date(created_at))
                        .font(k.ty.small)
                        .color(theme.subtle_text),
                ),
        )
        .child(trailing)
}
