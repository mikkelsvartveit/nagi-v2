use app_core::{display_name, types};
use rune::{
    Color, Cursor, El, FileDialogOptions, GridTrack, SurfaceFit, TextEdit, TextStyle, Tx, col, el,
    row, text,
};
use rune_kit::{Button, ButtonVariant, ControlSize, Field, IconButton, IconButtonVariant, Switch, TextArea, TextInput};

use crate::state::{AppState, ProfileLayout, Route};
use crate::theme::{ICON_GRID, ICON_LOCK, ICON_STREAM, ICON_USER, NagiTheme};
use crate::ui::post_card::post_card;
use crate::ui::{empty_state, user_avatar};

pub fn my_profile_view(s: &AppState, theme: &NagiTheme) -> El {
    let k = &theme.kit;
    let c = &k.c;

    if s.my_profile_loading && s.my_profile.is_none() {
        return col()
            .w_full()
            .py(64.0)
            .items_center()
            .child(text("Loading profile…").font(k.ty.body).color(theme.subtle_text));
    }

    let Some(profile) = &s.my_profile else {
        return empty_state(
            "Profile unavailable",
            "Refresh to load your profile.",
            &ICON_USER,
            theme,
        );
    };

    let user = &profile.user;
    let dname = display_name(&user.name, &user.username);

    let avatar_btn = el()
        .key("profile-avatar-upload")
        .role("button")
        .label("Change profile photo")
        .cursor(Cursor::Pointer)
        .child(user_avatar(s, user, 84.0, theme))
        .on_press(|_: &mut AppState, tx: &mut Tx| {
            let options = FileDialogOptions {
                title: "Choose profile photo".into(),
                ..Default::default()
            };
            tx.open_files(options, |s: &mut AppState, res, _| {
                if let Ok(Some(files)) = res
                    && let Some(first) = files.into_iter().next()
                {
                    s.upload_avatar_file(first);
                }
            });
        });

    let mut header_card = col()
        .key("my-profile-header")
        .w_full()
        .padding(24.0)
        .gap(16.0)
        .items_center()
        .radius(14.0)
        .fill(theme.card_bg)
        .border(1.0, theme.card_border)
        .child(avatar_btn)
        .child(
            col()
                .items_center()
                .gap(4.0)
                .child(
                    text(dname)
                        .font(TextStyle {
                            size: 20.0,
                            weight: 650.0,
                            line_height: 25.0,
                            ..k.ty.body_medium
                        })
                        .color(c.text_base),
                )
                .child(
                    text(format!("@{}", user.username))
                        .font(k.ty.ui)
                        .color(theme.subtle_text),
                ),
        );

    if s.editing_profile {
        header_card = header_card.child(
            col()
                .w_full()
                .max_w(380.0)
                .gap(12.0)
                .child(
                    Field::new()
                        .label("Display name")
                        .control(
                            TextInput::new(&s.edit_name)
                                .label("Display name")
                                .placeholder("Your name")
                                .width(None)
                                .on_edit(|s: &mut AppState| &mut s.edit_name)
                                .build(k)
                                .key("edit-profile-name"),
                        )
                        .build(k),
                )
                .child(
                    Field::new()
                        .label("Bio")
                        .control(
                            TextArea::new(&s.edit_bio)
                                .label("Bio")
                                .placeholder("Write a short bio…")
                                .width(None)
                                .rows(3)
                                .return_inserts_newline(true)
                                .on_edit(|s: &mut AppState| &mut s.edit_bio)
                                .build(k)
                                .key("edit-profile-bio"),
                        )
                        .build(k),
                )
                .child(
                    row()
                        .w_full()
                        .gap(8.0)
                        .justify_center()
                        .child(
                            Button::new("Cancel")
                                .variant(ButtonVariant::Outline)
                                .on_press(|s: &mut AppState| s.editing_profile = false)
                                .build(k)
                                .key("edit-profile-cancel"),
                        )
                        .child(
                            Button::new(if s.saving_profile { "Saving…" } else { "Save changes" })
                                .skin(theme.primary_skin())
                                .disabled(s.saving_profile)
                                .on_press(|s: &mut AppState| s.save_profile_edits())
                                .build(k)
                                .key("edit-profile-save"),
                        ),
                ),
        );
    } else {
        if !user.bio.is_empty() {
            header_card = header_card.child(
                text(user.bio.clone())
                    .font(k.ty.ui)
                    .color(c.text_base)
                    .max_w(420.0)
                    .wrap(),
            );
        }
        let init_name = user.name.clone();
        let init_bio = user.bio.clone();
        header_card = header_card.child(
            row()
                .gap(8.0)
                .child(
                    Button::new("Edit profile")
                        .variant(ButtonVariant::Outline)
                        .control_size(ControlSize::Regular)
                        .on_press(move |s: &mut AppState| {
                            s.edit_name = TextEdit::new(&init_name);
                            s.edit_bio = TextEdit::new(&init_bio);
                            s.editing_profile = true;
                        })
                        .build(k)
                        .key("profile-edit-btn"),
                )
                .child(
                    Button::new(if s.uploading_avatar {
                        "Uploading photo…"
                    } else {
                        "Change photo"
                    })
                    .variant(ButtonVariant::Ghost)
                    .control_size(ControlSize::Regular)
                    .disabled(s.uploading_avatar)
                    .on_press(|_: &mut AppState, tx: &mut Tx| {
                        let options = FileDialogOptions {
                            title: "Choose profile photo".into(),
                            ..Default::default()
                        };
                        tx.open_files(options, |s: &mut AppState, res, _| {
                            if let Ok(Some(files)) = res
                                && let Some(first) = files.into_iter().next()
                            {
                                s.upload_avatar_file(first);
                            }
                        });
                    })
                    .build(k)
                    .key("profile-change-photo-btn"),
                ),
        );
    }

    let stats_row = row()
        .gap(28.0)
        .pt(6.0)
        .items_center()
        .child(stat_tile(profile.post_count, "Posts", None, theme))
        .child(stat_tile(
            profile.followers_count,
            "Followers",
            Some(("stat-followers", Route::Followers)),
            theme,
        ))
        .child(stat_tile(
            profile.following_count,
            "Following",
            Some(("stat-following", Route::Following)),
            theme,
        ));
    header_card = header_card.child(stats_row);

    let posts_section = profile_posts_section(
        s,
        &profile.posts,
        "No posts yet",
        "Photos you share will appear here.",
        theme,
    );

    col()
        .key("my-profile-page")
        .w_full()
        .gap(20.0)
        .child(header_card)
        .child(posts_section)
}

pub fn settings_view(s: &AppState, theme: &NagiTheme) -> El {
    let k = &theme.kit;
    let c = &k.c;

    let Some(profile) = &s.my_profile else {
        if s.my_profile_loading {
            return col()
                .w_full()
                .py(64.0)
                .items_center()
                .child(text("Loading settings…").font(k.ty.body).color(theme.subtle_text));
        }
        return empty_state(
            "Settings unavailable",
            "Refresh to load your account settings.",
            &ICON_USER,
            theme,
        );
    };

    let user = &profile.user;

    let mut sections = col()
        .key("settings-page")
        .w_full()
        .gap(12.0)
        .child(setting_row(
            "setting-public",
            "Public profile",
            "Anyone can follow you without approval",
            user.is_public,
            |s: &mut AppState| s.toggle_public_profile(),
            theme,
        ));

    if profile.email_enabled {
        sections = sections.child(setting_row(
            "setting-email-posts",
            "New post emails",
            "Get an email when someone you follow shares a post",
            profile.email_new_posts,
            |s: &mut AppState| s.toggle_email_new_posts(),
            theme,
        ));
    }

    let appearance_card = row()
        .key("setting-appearance")
        .w_full()
        .px(16.0)
        .py(14.0)
        .gap(16.0)
        .items_center()
        .justify_between()
        .radius(12.0)
        .fill(theme.card_bg)
        .border(1.0, theme.card_border)
        .child(
            col()
                .grow(1.0)
                .shrink()
                .gap(2.0)
                .child(text("Appearance").font(k.ty.ui_medium).color(c.text_base))
                .child(
                    text("Choose how Nagi looks on this Mac")
                        .font(k.ty.small)
                        .color(theme.subtle_text),
                ),
        )
        .child(
            Button::new(s.config.theme.label())
                .variant(ButtonVariant::Outline)
                .control_size(ControlSize::Regular)
                .on_press(|s: &mut AppState| s.cycle_theme())
                .build(k)
                .key("settings-theme-btn"),
        );

    let server_label = s
        .config
        .base_url
        .trim_start_matches("https://")
        .trim_start_matches("http://");

    let account_card = row()
        .key("setting-account")
        .w_full()
        .px(16.0)
        .py(14.0)
        .gap(16.0)
        .items_center()
        .justify_between()
        .radius(12.0)
        .fill(theme.card_bg)
        .border(1.0, theme.card_border)
        .child(
            col()
                .grow(1.0)
                .shrink()
                .gap(2.0)
                .child(
                    text(format!("Signed in as @{}", user.username))
                        .font(k.ty.ui_medium)
                        .color(c.text_base),
                )
                .child(
                    text(format!("Connected to {server_label}"))
                        .font(k.ty.small)
                        .color(theme.subtle_text),
                ),
        )
        .child(
            Button::new("Sign out")
                .variant(ButtonVariant::Outline)
                .control_size(ControlSize::Regular)
                .on_press(|s: &mut AppState| s.sign_out())
                .build(k)
                .key("settings-sign-out-btn"),
        );

    sections.child(appearance_card).child(account_card)
}

pub fn user_profile_view(s: &AppState, theme: &NagiTheme, _username: &str) -> El {
    let k = &theme.kit;
    let c = &k.c;

    if s.other_profile_loading && s.other_profile.is_none() {
        return col()
            .w_full()
            .py(64.0)
            .items_center()
            .child(text("Loading profile…").font(k.ty.body).color(theme.subtle_text));
    }

    let Some(profile) = &s.other_profile else {
        return empty_state(
            "User not found",
            "The account you're looking for doesn't exist.",
            &ICON_USER,
            theme,
        );
    };

    let user = &profile.profile_user;
    let dname = display_name(&user.name, &user.username);
    let follow_inner = profile.follow.0.as_ref();
    let is_following_or_pending = follow_inner.is_some();
    let follow_label = match follow_inner {
        None => "Follow",
        Some(f) if f.accepted => "Following",
        Some(_) => "Requested",
    };

    let mut header = col()
        .key("other-profile-header")
        .w_full()
        .padding(24.0)
        .gap(14.0)
        .items_center()
        .radius(14.0)
        .fill(theme.card_bg)
        .border(1.0, theme.card_border)
        .child(user_avatar(s, user, 84.0, theme))
        .child(
            col()
                .items_center()
                .gap(4.0)
                .child(
                    text(dname)
                        .font(TextStyle {
                            size: 20.0,
                            weight: 650.0,
                            line_height: 25.0,
                            ..k.ty.body_medium
                        })
                        .color(c.text_base),
                )
                .child(
                    text(format!("@{}", user.username))
                        .font(k.ty.ui)
                        .color(theme.subtle_text),
                ),
        );

    if !user.bio.is_empty() {
        header = header.child(
            text(user.bio.clone())
                .font(k.ty.ui)
                .color(c.text_base)
                .max_w(420.0)
                .wrap(),
        );
    }

    if profile.can_view_posts {
        header = header.child(stat_tile(profile.post_count, "Posts", None, theme));
    }

    if !profile.is_own_profile {
        let uid = user.id.clone();
        let busy = s.follow_busy_ids.contains(&uid);
        let mut follow_btn = Button::new(follow_label)
            .control_size(ControlSize::Regular)
            .disabled(busy)
            .on_press(move |s: &mut AppState| {
                s.toggle_follow(uid.clone(), is_following_or_pending);
            });
        follow_btn = if is_following_or_pending {
            follow_btn.variant(ButtonVariant::Outline)
        } else {
            follow_btn.skin(theme.primary_skin())
        };
        header = header.child(follow_btn.build(k).key("other-profile-follow-btn"));
    }

    let content = if !profile.can_view_posts {
        empty_state(
            "This account is private",
            "Follow this account to see their photos.",
            &ICON_LOCK,
            theme,
        )
    } else {
        profile_posts_section(
            s,
            &profile.posts,
            "No posts yet",
            "This user hasn't shared any photos yet.",
            theme,
        )
    };

    col()
        .key("other-profile-page")
        .w_full()
        .gap(20.0)
        .child(header)
        .child(content)
}

pub fn followers_view(s: &AppState, theme: &NagiTheme) -> El {
    let k = &theme.kit;
    if s.social_list_loading && s.followers.is_none() {
        return col()
            .w_full()
            .py(64.0)
            .items_center()
            .child(text("Loading followers…").font(k.ty.body).color(theme.subtle_text));
    }
    let Some(data) = &s.followers else {
        return empty_state(
            "No followers yet",
            "When people follow you, they'll show up here.",
            &ICON_USER,
            theme,
        );
    };
    if data.followers.is_empty() {
        return empty_state(
            "No followers yet",
            "When people follow you, they'll show up here.",
            &ICON_USER,
            theme,
        );
    }
    let mut list = col().key("followers-list").w_full().gap(8.0);
    for u in &data.followers {
        let is_following = data.following_ids.iter().any(|id| id == &u.id);
        let is_pending = data.pending_following_ids.iter().any(|id| id == &u.id);
        let active = is_following || is_pending;
        let busy = s.follow_busy_ids.contains(&u.id);
        let uid = u.id.clone();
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
        let btn = btn.build(k).key(format!("follower-btn-{}", u.id));
        list = list.child(user_row(s, u, Some(btn), theme));
    }
    list
}

pub fn following_view(s: &AppState, theme: &NagiTheme) -> El {
    let k = &theme.kit;
    if s.social_list_loading && s.following.is_empty() {
        return col()
            .w_full()
            .py(64.0)
            .items_center()
            .child(text("Loading following…").font(k.ty.body).color(theme.subtle_text));
    }
    if s.following.is_empty() {
        return empty_state(
            "Not following anyone yet",
            "Find friends in Search to follow their photo journals.",
            &ICON_USER,
            theme,
        );
    }
    let mut list = col().key("following-list").w_full().gap(8.0);
    for u in &s.following {
        let uid = u.id.clone();
        let busy = s.follow_busy_ids.contains(&uid);
        let btn = Button::new("Following")
            .variant(ButtonVariant::Outline)
            .control_size(ControlSize::Regular)
            .disabled(busy)
            .on_press(move |s: &mut AppState| s.toggle_follow(uid.clone(), true))
            .build(k)
            .key(format!("following-btn-{}", u.id));
        list = list.child(user_row(s, u, Some(btn), theme));
    }
    list
}

fn user_row(s: &AppState, u: &types::UserSummary, trailing: Option<El>, theme: &NagiTheme) -> El {
    let k = &theme.kit;
    let c = &k.c;
    let username = u.username.clone();
    let dname = display_name(&u.name, &u.username);
    let mut r = row()
        .key(format!("user-row-{}", u.id))
        .w_full()
        .px(16.0)
        .py(12.0)
        .gap(12.0)
        .items_center()
        .radius(12.0)
        .fill(theme.card_bg)
        .border(1.0, theme.card_border)
        .child(
            row()
                .grow(1.0)
                .shrink()
                .gap(12.0)
                .items_center()
                .cursor(Cursor::Pointer)
                .child(user_avatar(s, u, 42.0, theme))
                .child(
                    col()
                        .grow(1.0)
                        .shrink()
                        .gap(2.0)
                        .child(text(dname).font(k.ty.ui_medium).color(c.text_base).truncate())
                        .child(
                            text(format!("@{}", u.username))
                                .font(k.ty.small)
                                .color(theme.subtle_text)
                                .truncate(),
                        ),
                )
                .on_press(move |s: &mut AppState| {
                    s.push_route(Route::UserProfile(username.clone()));
                }),
        );
    if let Some(t) = trailing {
        r = r.child(t);
    }
    r
}

fn stat_tile(
    value: i64,
    label: &str,
    target: Option<(&'static str, Route)>,
    theme: &NagiTheme,
) -> El {
    let k = &theme.kit;
    let mut tile = col()
        .px(10.0)
        .py(6.0)
        .gap(2.0)
        .items_center()
        .radius(8.0)
        .child(
            text(value.to_string())
                .font(TextStyle {
                    size: 18.0,
                    weight: 650.0,
                    line_height: 22.0,
                    ..k.ty.body_medium
                })
                .color(k.c.text_base),
        )
        .child(text(label.to_string()).font(k.ty.small).color(theme.subtle_text));

    if let Some((key, route)) = target {
        tile = tile
            .key(key)
            .role("button")
            .cursor(Cursor::Pointer)
            .hover(k.c.hover)
            .on_press(move |s: &mut AppState| s.push_route(route.clone()));
    }
    tile
}

fn setting_row(
    key: &'static str,
    title: &str,
    description: &str,
    checked: bool,
    on_toggle: fn(&mut AppState),
    theme: &NagiTheme,
) -> El {
    let k = &theme.kit;
    row()
        .key(key)
        .w_full()
        .px(16.0)
        .py(14.0)
        .gap(16.0)
        .items_center()
        .justify_between()
        .radius(12.0)
        .fill(theme.card_bg)
        .border(1.0, theme.card_border)
        .child(
            col()
                .grow(1.0)
                .shrink()
                .gap(2.0)
                .child(text(title.to_string()).font(k.ty.ui_medium).color(k.c.text_base))
                .child(
                    text(description.to_string())
                        .font(k.ty.small)
                        .color(theme.subtle_text)
                        .wrap(),
                ),
        )
        .child(
            Switch::new(checked)
                .on_toggle(on_toggle)
                .build(k)
                .label(title)
                .key(format!("{key}-switch")),
        )
}

fn profile_posts_section(
    s: &AppState,
    posts: &[types::PostView],
    empty_title: &str,
    empty_desc: &str,
    theme: &NagiTheme,
) -> El {
    let k = &theme.kit;

    if posts.is_empty() {
        return empty_state(empty_title, empty_desc, &ICON_GRID, theme);
    }

    let toggle_bar = row()
        .w_full()
        .justify_between()
        .items_center()
        .child(
            text(format!("{} {}", posts.len(), if posts.len() == 1 { "Post" } else { "Posts" }))
                .font(k.ty.ui_medium)
                .color(theme.subtle_text),
        )
        .child(
            row()
                .gap(4.0)
                .child(
                    IconButton::new(&ICON_GRID)
                        .variant(if s.profile_layout == ProfileLayout::Grid {
                            IconButtonVariant::Neutral
                        } else {
                            IconButtonVariant::GhostMuted
                        })
                        .help("Grid view")
                        .on_press(|s: &mut AppState| s.profile_layout = ProfileLayout::Grid)
                        .build(k)
                        .key("profile-layout-grid"),
                )
                .child(
                    IconButton::new(&ICON_STREAM)
                        .variant(if s.profile_layout == ProfileLayout::Stream {
                            IconButtonVariant::Neutral
                        } else {
                            IconButtonVariant::GhostMuted
                        })
                        .help("Stream view")
                        .on_press(|s: &mut AppState| s.profile_layout = ProfileLayout::Stream)
                        .build(k)
                        .key("profile-layout-stream"),
                ),
        );

    let body = match s.profile_layout {
        ProfileLayout::Grid => {
            let mut grid = el()
                .key("profile-photo-grid")
                .w_full()
                .grid_columns(&[
                    GridTrack::new(0.0, 1.0),
                    GridTrack::new(0.0, 1.0),
                    GridTrack::new(0.0, 1.0),
                ])
                .gap(10.0);
            for post in posts {
                let post_id = post.id.clone();
                let count = post.images.len();
                let mut cell = el()
                    .key(format!("grid-post-{}", post.id))
                    .role("button")
                    .label(if post.caption.is_empty() {
                        "Open post".into()
                    } else {
                        post.caption.clone()
                    })
                    .w_full()
                    .h(192.0)
                    .radius(10.0)
                    .clip_rounded(10.0)
                    .cursor(Cursor::Pointer)
                    .fill(theme.photo_mat)
                    .border(1.0, theme.card_border)
                    .on_press(move |s: &mut AppState| {
                        s.push_route(Route::PostDetail(post_id.clone()));
                    });
                if let Some(first) = post.images.first()
                    && let Some(img) = s.media_image(&first.key, false)
                {
                    cell = cell.pixels_fit(img.pixels(), SurfaceFit::Fill);
                }
                if count > 1 {
                    cell = cell.child(
                        row()
                            .w_full()
                            .justify_end()
                            .padding(8.0)
                            .child(
                                row()
                                    .px(7.0)
                                    .py(3.0)
                                    .radius(999.0)
                                    .fill(theme.overlay_bg)
                                    .child(
                                        text(format!("{count}"))
                                            .font(k.ty.small_medium)
                                            .color(Color::WHITE),
                                    ),
                            ),
                    );
                }
                grid = grid.child(cell);
            }
            grid
        }
        ProfileLayout::Stream => {
            let mut stream = col().key("profile-photo-stream").w_full().gap(28.0);
            for post in posts {
                stream = stream.child(post_card(s, post, theme));
            }
            stream
        }
    };

    col().w_full().gap(14.0).child(toggle_bar).child(body)
}
