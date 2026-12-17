use app_core::{format_long_date, types};
use rune::{Color, Cursor, El, SurfaceFit, col, el, icon, row, text};
use rune_kit::{IconButton, IconButtonVariant};

use crate::state::{AppState, Route};
use crate::theme::{
    ICON_CHEVRON_LEFT, ICON_CHEVRON_RIGHT, ICON_HEART, ICON_HEART_FILLED, ICON_SHARE, ICON_TRASH,
    NagiTheme,
};
use crate::ui::user_avatar;

pub fn post_card(s: &AppState, post: &types::PostView, theme: &NagiTheme) -> El {
    let k = &theme.kit;
    let c = &k.c;
    let viewer_id = s.viewer.as_ref().map(|v| v.user.id.as_str());
    let is_owner = viewer_id == Some(post.user.id.as_str());

    let username = post.user.username.clone();
    let username_for_avatar = username.clone();
    let post_id = post.id.clone();

    let mut header = row()
        .w_full()
        .px(16.0)
        .py(13.0)
        .gap(11.0)
        .items_center()
        .child(
            el().key(format!("post-avatar-{}", post.id))
                .cursor(Cursor::Pointer)
                .child(user_avatar(s, &post.user, 36.0, theme))
                .on_press(move |s: &mut AppState| {
                    s.push_route(Route::UserProfile(username_for_avatar.clone()));
                }),
        )
        .child(
            col()
                .grow(1.0)
                .shrink()
                .gap(1.0)
                .child(
                    el().key(format!("post-author-{}", post.id))
                        .cursor(Cursor::Pointer)
                        .child(
                            text(post.user.username.clone())
                                .font(k.ty.ui_medium)
                                .color(c.text_base)
                                .truncate(),
                        )
                        .on_press(move |s: &mut AppState| {
                            s.push_route(Route::UserProfile(username.clone()));
                        }),
                )
                .child(if !post.location.is_empty() {
                    text(post.location.clone())
                        .font(k.ty.small)
                        .color(theme.subtle_text)
                        .truncate()
                } else {
                    el().h(0.0)
                }),
        );

    if is_owner {
        let share_id = post_id.clone();
        let del_id = post_id.clone();
        header = header.child(
            row()
                .gap(2.0)
                .items_center()
                .child(
                    IconButton::new(&ICON_SHARE)
                        .variant(IconButtonVariant::GhostMuted)
                        .help("Share post")
                        .on_press(move |s: &mut AppState| s.open_share_dialog(share_id.clone()))
                        .build(k)
                        .key(format!("post-share-{}", post.id)),
                )
                .child(
                    IconButton::new(&ICON_TRASH)
                        .variant(IconButtonVariant::GhostMuted)
                        .help("Delete post")
                        .on_press(move |s: &mut AppState| {
                            s.delete_dialog_post_id = Some(del_id.clone());
                        })
                        .build(k)
                        .key(format!("post-delete-{}", post.id)),
                ),
        );
    }

    // Photo frame sized stably to the tallest image's aspect ratio (capped so tall portrait photos stay comfortable on desktop)
    let frame_w = 598.0_f32;
    let tallest_ratio = post
        .images
        .iter()
        .map(|i| {
            if i.width > 0 && i.height > 0 {
                (i.height as f32 / i.width as f32).clamp(0.55, 1.25)
            } else {
                0.75
            }
        })
        .fold(0.75_f32, f32::max);
    let frame_h = (frame_w * tallest_ratio).clamp(320.0, 560.0);

    let total = post.images.len();
    let idx = (*s.carousel_index.get(&post.id).unwrap_or(&0)).min(total.saturating_sub(1));
    let current_img = post.images.get(idx);

    let mut photo_surface = el()
        .key(format!("post-photo-{}", post.id))
        .w_full()
        .h(frame_h)
        .fill(theme.photo_mat);

    if let Some(img_meta) = current_img
        && let Some(decoded) = s.media_image(&img_meta.key, false)
    {
        photo_surface = photo_surface.pixels_fit(decoded.pixels(), SurfaceFit::Fit);
    } else {
        photo_surface = photo_surface.center().child(
            text("Loading photo…")
                .font(k.ty.small)
                .color(theme.subtle_text),
        );
    }

    let mut media_stage = col().w_full().h(frame_h).child(photo_surface);

    if total > 1 {
        let prev_id = post_id.clone();
        let next_id = post_id.clone();

        let mut overlay_controls = row()
            .w_full()
            .h(frame_h)
            .mt(-frame_h)
            .px(12.0)
            .items_center()
            .justify_between();

        if idx > 0 {
            overlay_controls = overlay_controls.child(
                row()
                    .key(format!("post-prev-{}", post.id))
                    .role("button")
                    .label("Previous photo")
                    .size(34.0, 34.0)
                    .radius(17.0)
                    .center()
                    .cursor(Cursor::Pointer)
                    .fill(theme.overlay_bg)
                    .child(icon(&ICON_CHEVRON_LEFT, 18.0).color(Color::WHITE))
                    .on_press(move |s: &mut AppState| s.carousel_step(&prev_id, total, -1)),
            );
        } else {
            overlay_controls = overlay_controls.child(el().size(34.0, 34.0));
        }

        if idx + 1 < total {
            overlay_controls = overlay_controls.child(
                row()
                    .key(format!("post-next-{}", post.id))
                    .role("button")
                    .label("Next photo")
                    .size(34.0, 34.0)
                    .radius(17.0)
                    .center()
                    .cursor(Cursor::Pointer)
                    .fill(theme.overlay_bg)
                    .child(icon(&ICON_CHEVRON_RIGHT, 18.0).color(Color::WHITE))
                    .on_press(move |s: &mut AppState| s.carousel_step(&next_id, total, 1)),
            );
        } else {
            overlay_controls = overlay_controls.child(el().size(34.0, 34.0));
        }

        media_stage = media_stage.child(overlay_controls);
    }

    // Action bar: Heart like button + carousel indicator dots/counter
    let like_id = post_id.clone();
    let heart_icon = if post.liked {
        &ICON_HEART_FILLED
    } else {
        &ICON_HEART
    };
    let heart_color = if post.liked {
        theme.heart
    } else {
        theme.subtle_text
    };

    let mut actions = row()
        .w_full()
        .px(14.0)
        .pt(12.0)
        .pb(6.0)
        .items_center()
        .justify_between()
        .child(
            row()
                .gap(8.0)
                .items_center()
                .child(
                    row()
                        .key(format!("post-like-{}", post.id))
                        .role("button")
                        .label(if post.liked { "Unlike" } else { "Like" })
                        .cursor(Cursor::Pointer)
                        .px(6.0)
                        .py(5.0)
                        .gap(6.0)
                        .radius(8.0)
                        .items_center()
                        .hover(c.hover)
                        .child(icon(heart_icon, 20.0).color(heart_color))
                        .child(
                            text(if post.liked { "Liked" } else { "Like" })
                                .font(k.ty.ui_medium)
                                .color(if post.liked { theme.heart } else { theme.subtle_text }),
                        )
                        .on_press(move |s: &mut AppState| s.toggle_like(like_id.clone())),
                ),
        );

    if total > 1 {
        let mut dots = row().gap(5.0).items_center();
        for i in 0..total {
            let dot_post_id = post_id.clone();
            dots = dots.child(
                el().key(format!("post-dot-{}-{i}", post.id))
                    .role("button")
                    .label(format!("Photo {} of {total}", i + 1))
                    .cursor(Cursor::Pointer)
                    .size(if i == idx { 16.0 } else { 6.0 }, 6.0)
                    .radius(3.0)
                    .fill(if i == idx {
                        theme.accent
                    } else {
                        theme.subtle_text.alpha(0.35)
                    })
                    .on_press(move |s: &mut AppState| {
                        s.carousel_index.insert(dot_post_id.clone(), i);
                    }),
            );
        }
        actions = actions.child(
            row()
                .gap(10.0)
                .items_center()
                .child(dots)
                .child(
                    text(format!("{} / {total}", idx + 1))
                        .font(k.ty.small)
                        .color(theme.subtle_text),
                ),
        );
    }

    let mut body = col().w_full().px(16.0).pb(16.0).gap(6.0);
    if !post.caption.is_empty() {
        body = body.child(
            text(post.caption.clone())
                .font(k.ty.body)
                .color(c.text_base)
                .wrap(),
        );
    }
    body = body.child(
        text(format_long_date(&post.created_at))
            .font(k.ty.small)
            .color(theme.subtle_text),
    );

    col()
        .key(format!("post-card-{}", post.id))
        .w_full()
        .radius(14.0)
        .clip_rounded(14.0)
        .fill(theme.card_bg)
        .border(1.0, theme.card_border)
        .child(header)
        .child(media_stage)
        .child(actions)
        .child(body)
}
