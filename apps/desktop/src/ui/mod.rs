pub mod activity;
pub mod auth;
pub mod create;
pub mod feed;
pub mod post_card;
pub mod profile;
pub mod search;

use app_core::{display_name, initials_for, types};
use rune::{Color, Cursor, Cx, El, ScrollSpec, SurfaceFit, TextStyle, Tx, col, el, icon, row, text};
use rune_kit::shell::{Sidebar, SidebarRow, SplitView, Toolbar};
use rune_kit::{Button, ButtonVariant, ControlSize, Dialog, IconButton, IconButtonVariant};

use crate::state::{AppState, Route};
use crate::theme::{
    ICON_ARROW_LEFT, ICON_BELL, ICON_HOME, ICON_LOG_OUT, ICON_PLUS, ICON_REFRESH, ICON_SEARCH,
    ICON_SUN_MOON, ICON_USER, NagiTheme,
};

pub fn view(s: &AppState, cx: &mut Cx<AppState>) -> El {
    let dark = s.config.theme.is_dark(cx.system_dark());
    let theme = NagiTheme::build(dark);

    if s.restoring_session {
        return restoring_view(s, &theme, cx);
    }

    if s.viewer.is_none() {
        return auth::view(s, &theme, cx);
    }

    let mut layer = Vec::new();
    let k = &theme.kit;

    let main_body = match &s.route {
        Route::Feed => feed::feed_view(s, &theme),
        Route::Search => search::view(s, &theme),
        Route::Create => create::view(s, &theme),
        Route::Activity => activity::view(s, &theme),
        Route::Profile => profile::my_profile_view(s, &theme),
        Route::Followers => profile::followers_view(s, &theme),
        Route::Following => profile::following_view(s, &theme),
        Route::UserProfile(username) => profile::user_profile_view(s, &theme, username),
        Route::PostDetail(_) => feed::post_detail_view(s, &theme),
    };

    let main_pane = col()
        .key("main-pane")
        .w_full()
        .h_full()
        .min_h(0.0)
        .child(
            col()
                .key("main-scroll")
                .w_full()
                .grow(1.0)
                .min_h(0.0)
                .scroll(ScrollSpec { stick_bottom: false })
                .items_center()
                .px(28.0)
                .pt(20.0)
                .pb(48.0)
                .child(col().w_full().max_w(600.0).child(main_body)),
        );

    let toolbar = build_toolbar(s, &theme);
    let sb = build_sidebar(s, &theme);

    let shell = SplitView::new(main_pane)
        .sidebar(&s.sidebar, |s: &mut AppState| &mut s.sidebar, sb)
        .toolbar(toolbar)
        .titlebar_inset(cx.titlebar_inset())
        .frame_inset(8.0)
        .toolbar_in_panel()
        .sidebar_padding(12.0, 10.0)
        .reduced_motion(cx.is_reduced_motion())
        .build(k);

    build_share_dialog(s, &theme, &mut layer);
    build_delete_dialog(s, &theme, &mut layer);

    if let Some(msg) = &s.toast {
        let toast_el = col()
            .key("toast-layer")
            .w_full()
            .h_full()
            .items_center()
            .justify_end()
            .pb(24.0)
            .child(
                row()
                    .key("toast-pill")
                    .px(16.0)
                    .py(10.0)
                    .gap(12.0)
                    .items_center()
                    .radius(999.0)
                    .fill(if theme.dark {
                        Color::srgb(0x1F2A32)
                    } else {
                        Color::srgb(0x131B20)
                    })
                    .border(1.0, theme.card_border)
                    .child(
                        text(msg.clone())
                            .font(k.ty.ui_medium)
                            .color(Color::WHITE),
                    )
                    .child(
                        el().key("toast-dismiss")
                            .role("button")
                            .label("Dismiss")
                            .cursor(Cursor::Pointer)
                            .px(6.0)
                            .py(2.0)
                            .child(text("Dismiss").font(k.ty.small_medium).color(theme.accent))
                            .on_press(|s: &mut AppState| s.toast = None),
                    ),
            );
        layer.push(toast_el);
    }

    rune_kit::root(shell, layer)
}

fn restoring_view(s: &AppState, theme: &NagiTheme, _cx: &Cx<AppState>) -> El {
    let k = &theme.kit;
    col()
        .key("restoring-view")
        .w_full()
        .h_full()
        .center()
        .gap(14.0)
        .fill(k.c.bg_base)
        .child(brand_mark(s, 52.0))
        .child(
            text("Connecting to Nagi…")
                .font(k.ty.body)
                .color(theme.subtle_text),
        )
}

fn build_toolbar(s: &AppState, theme: &NagiTheme) -> Toolbar {
    let k = &theme.kit;
    let title = match &s.route {
        Route::Feed => "Feed".to_string(),
        Route::Search => "Search".to_string(),
        Route::Create => "Create post".to_string(),
        Route::Activity => "Activity".to_string(),
        Route::Profile => "Profile".to_string(),
        Route::Followers => "Followers".to_string(),
        Route::Following => "Following".to_string(),
        Route::UserProfile(username) => format!("@{username}"),
        Route::PostDetail(_) => "Post".to_string(),
    };

    let mut tb = Toolbar::new().title(title);

    if matches!(
        s.route,
        Route::Followers | Route::Following | Route::UserProfile(_) | Route::PostDetail(_)
    ) {
        let back = Button::new("Back")
            .variant(ButtonVariant::Ghost)
            .control_size(ControlSize::Regular)
            .leading(icon(&ICON_ARROW_LEFT, 15.0).color(k.c.text_base))
            .on_press(|s: &mut AppState| s.go_back())
            .build(k)
            .key("toolbar-back");
        tb = tb.leading(back);
    }

    let refresh = IconButton::new(&ICON_REFRESH)
        .variant(IconButtonVariant::GhostMuted)
        .help("Refresh")
        .shortcut("⌘R")
        .on_press(|s: &mut AppState| s.refresh_current())
        .build(k)
        .key("toolbar-refresh");

    let new_post = Button::new("New post")
        .skin(theme.primary_skin())
        .control_size(ControlSize::Regular)
        .on_press(|s: &mut AppState| s.navigate_tab(Route::Create))
        .build(k)
        .key("toolbar-new-post");

    if s.route == Route::Create {
        tb = tb.trailing(refresh);
    } else {
        tb = tb.trailing(
            row()
                .gap(8.0)
                .items_center()
                .child(refresh)
                .child(new_post),
        );
    }

    tb
}

fn build_sidebar(s: &AppState, theme: &NagiTheme) -> El {
    let k = &theme.kit;
    let c = &k.c;
    let badge = s.viewer.as_ref().map(|v| v.badge_count).unwrap_or(0);

    let brand_header = row()
        .key("sidebar-brand")
        .w_full()
        .px(10.0)
        .pt(6.0)
        .pb(14.0)
        .gap(10.0)
        .items_center()
        .child(brand_mark(s, 28.0))
        .child(
            col()
                .gap(1.0)
                .child(
                    text("Nagi")
                        .font(TextStyle {
                            size: 16.0,
                            weight: 650.0,
                            line_height: 20.0,
                            ..k.ty.body_medium
                        })
                        .color(c.text_base),
                )
                .child(
                    text(
                        s.config
                            .base_url
                            .trim_start_matches("https://")
                            .trim_start_matches("http://"),
                    )
                    .font(k.ty.small)
                    .color(theme.subtle_text),
                ),
        );

    let nav_item = |key: &'static str,
                    label: &'static str,
                    ic: &'static rune::Icon,
                    active: bool,
                    detail: Option<String>,
                    route: Route| {
        let mut r = SidebarRow::new(label)
            .icon(ic)
            .height(34.0)
            .selected(active)
            .on_select(move |s: &mut AppState, _| s.navigate_tab(route.clone()));
        if let Some(d) = detail {
            r = r.detail(d);
        }
        r.build(k).key(key)
    };

    let activity_detail = if badge > 0 {
        Some(if badge > 99 {
            "99+".to_string()
        } else {
            badge.to_string()
        })
    } else {
        None
    };

    let viewer_footer = s.viewer.as_ref().map(|v| {
        let uname = format!("@{}", v.user.username);
        let dname = display_name(&v.user.name, &v.user.username);
        col()
            .key("sidebar-footer")
            .w_full()
            .gap(8.0)
            .child(el().w_full().h(1.0).fill(theme.card_border))
            .child(
                row()
                    .key("sidebar-account-row")
                    .w_full()
                    .px(8.0)
                    .py(6.0)
                    .gap(9.0)
                    .items_center()
                    .radius(8.0)
                    .cursor(Cursor::Pointer)
                    .hover(c.hover)
                    .child(user_avatar(s, &v.user, 30.0, theme))
                    .child(
                        col()
                            .grow(1.0)
                            .shrink()
                            .gap(1.0)
                            .child(
                                text(dname)
                                    .font(k.ty.ui_medium)
                                    .color(c.text_base)
                                    .truncate(),
                            )
                            .child(
                                text(uname)
                                    .font(k.ty.small)
                                    .color(theme.subtle_text)
                                    .truncate(),
                            ),
                    )
                    .on_press(|s: &mut AppState| s.navigate_tab(Route::Profile)),
            )
            .child(
                row()
                    .w_full()
                    .px(6.0)
                    .justify_between()
                    .items_center()
                    .child(
                        row()
                            .key("sidebar-theme-toggle")
                            .role("button")
                            .label(format!("Theme: {}", s.config.theme.label()))
                            .cursor(Cursor::Pointer)
                            .px(8.0)
                            .py(5.0)
                            .gap(6.0)
                            .radius(6.0)
                            .items_center()
                            .hover(c.hover)
                            .child(icon(&ICON_SUN_MOON, 14.0).color(theme.subtle_text))
                            .child(
                                text(s.config.theme.label())
                                    .font(k.ty.small)
                                    .color(theme.subtle_text),
                            )
                            .on_press(|s: &mut AppState| s.cycle_theme()),
                    )
                    .child(
                        IconButton::new(&ICON_LOG_OUT)
                            .variant(IconButtonVariant::GhostMuted)
                            .help("Sign out")
                            .on_press(|s: &mut AppState| s.sign_out())
                            .build(k)
                            .key("sidebar-sign-out"),
                    ),
            )
    });

    let mut sb = Sidebar::new()
        .label("Navigation")
        .inset(0.0)
        .header_gap(4.0)
        .header_padding(0.0, 12.0)
        .row_gap(3.0)
        .header(brand_header)
        .child(nav_item(
            "nav-feed",
            "Feed",
            &ICON_HOME,
            matches!(s.route, Route::Feed | Route::PostDetail(_)),
            None,
            Route::Feed,
        ))
        .child(nav_item(
            "nav-search",
            "Search",
            &ICON_SEARCH,
            s.route == Route::Search,
            Some("⌘K".into()),
            Route::Search,
        ))
        .child(nav_item(
            "nav-create",
            "Create",
            &ICON_PLUS,
            s.route == Route::Create,
            Some("⌘N".into()),
            Route::Create,
        ))
        .child(nav_item(
            "nav-activity",
            "Activity",
            &ICON_BELL,
            s.route == Route::Activity,
            activity_detail,
            Route::Activity,
        ))
        .child(nav_item(
            "nav-profile",
            "Profile",
            &ICON_USER,
            matches!(
                s.route,
                Route::Profile | Route::Followers | Route::Following
            ),
            None,
            Route::Profile,
        ));

    if let Some(footer) = viewer_footer {
        sb = sb.footer(footer);
    }
    sb.build(k)
}

fn build_share_dialog(s: &AppState, theme: &NagiTheme, layer: &mut Vec<El>) {
    let open = s.share_dialog_post_id.is_some();
    if !open {
        return;
    }
    let k = &theme.kit;
    let c = &k.c;

    let body = if let Some(url) = &s.share_dialog_url {
        let url_for_copy = url.clone();
        col()
            .w_full()
            .gap(14.0)
            .child(
                text("Anyone with this link can view this post, even if your account is private.")
                    .font(k.ty.ui)
                    .color(theme.subtle_text)
                    .wrap(),
            )
            .child(
                row()
                    .w_full()
                    .px(12.0)
                    .py(10.0)
                    .radius(8.0)
                    .fill(c.layer_02)
                    .border(1.0, theme.card_border)
                    .child(
                        text(url.clone())
                            .key("share-link-url")
                            .font(k.ty.small)
                            .color(c.text_base)
                            .truncate(),
                    ),
            )
            .child(
                row()
                    .w_full()
                    .gap(8.0)
                    .child(
                        Button::new("Copy link")
                            .skin(theme.primary_skin())
                            .on_press(move |s: &mut AppState, tx: &mut Tx| {
                                tx.copy(url_for_copy.clone());
                                s.toast = Some("Share link copied".into());
                            })
                            .build(k)
                            .key("share-copy-btn"),
                    )
                    .child(
                        Button::new(if s.share_busy {
                            "Turning off…"
                        } else {
                            "Turn off link"
                        })
                        .variant(ButtonVariant::Outline)
                        .disabled(s.share_busy)
                        .on_press(|s: &mut AppState| s.disable_share_for_dialog())
                        .build(k)
                        .key("share-disable-btn"),
                    ),
            )
    } else {
        col()
            .w_full()
            .gap(14.0)
            .child(
                text("Create a public link so friends without a Nagi account can view this post.")
                    .font(k.ty.ui)
                    .color(theme.subtle_text)
                    .wrap(),
            )
            .child(
                Button::new(if s.share_busy {
                    "Creating link…"
                } else {
                    "Create share link"
                })
                .skin(theme.primary_skin())
                .disabled(s.share_busy)
                .on_press(|s: &mut AppState| s.enable_share_for_dialog())
                .build(k)
                .key("share-enable-btn"),
            )
    };

    Dialog::new("share-post", "Share post")
        .open(true)
        .width(440.0)
        .fit()
        .body_padded(true)
        .child(body)
        .on_close(|s: &mut AppState| {
            s.share_dialog_post_id = None;
            s.share_dialog_url = None;
        })
        .build(k, layer);
}

fn build_delete_dialog(s: &AppState, theme: &NagiTheme, layer: &mut Vec<El>) {
    if s.delete_dialog_post_id.is_none() {
        return;
    }
    let k = &theme.kit;
    let body = col().w_full().gap(16.0).child(
        text("This will permanently delete this post and its photos. This action cannot be undone.")
            .font(k.ty.ui)
            .color(theme.subtle_text)
            .wrap(),
    );
    let footer = row()
        .w_full()
        .justify_end()
        .gap(8.0)
        .child(
            Button::new("Cancel")
                .variant(ButtonVariant::Outline)
                .disabled(s.delete_busy)
                .on_press(|s: &mut AppState| s.delete_dialog_post_id = None)
                .build(k)
                .key("delete-cancel-btn"),
        )
        .child(
            Button::new(if s.delete_busy { "Deleting…" } else { "Delete" })
                .variant(ButtonVariant::Danger)
                .disabled(s.delete_busy)
                .on_press(|s: &mut AppState| s.confirm_delete_post())
                .build(k)
                .key("delete-confirm-btn"),
        );

    Dialog::alert("delete-post", "Delete post")
        .open(true)
        .width(420.0)
        .fit()
        .body_padded(true)
        .child(body)
        .footer(footer)
        .on_close(|s: &mut AppState| {
            if !s.delete_busy {
                s.delete_dialog_post_id = None;
            }
        })
        .build(k, layer);
}

pub fn brand_mark(s: &AppState, size: f32) -> El {
    let radius = size * 0.22;
    let mut frame = el()
        .size(size, size)
        .radius(radius)
        .clip_rounded(radius)
        .fill(Color::srgb(0x0E8EAE));
    if let Some(img) = &s.logo_image {
        frame = frame.pixels_fit(img.pixels(), SurfaceFit::Fill);
    }
    frame
}

pub fn user_avatar(s: &AppState, user: &types::UserSummary, size: f32, theme: &NagiTheme) -> El {
    let k = &theme.kit;
    let r = size * 0.5;
    if let Some(key) = &user.image
        && let Some(img) = s.media_image(key, false)
    {
        return el()
            .size(size, size)
            .radius(r)
            .clip_rounded(r)
            .fill(theme.photo_mat)
            .pixels_fit(img.pixels(), SurfaceFit::Fill);
    }
    let initials = initials_for(&user.name, &user.username);
    row()
        .size(size, size)
        .radius(r)
        .center()
        .fill(theme.accent_soft)
        .border(1.0, theme.accent.alpha(0.28))
        .child(
            text(initials)
                .font(TextStyle {
                    size: (size * 0.38).clamp(10.0, 26.0),
                    weight: 600.0,
                    line_height: size,
                    ..k.ty.ui_medium
                })
                .color(theme.accent),
        )
}

pub fn empty_state(title: &str, description: &str, ic: &'static rune::Icon, theme: &NagiTheme) -> El {
    let k = &theme.kit;
    col()
        .w_full()
        .py(48.0)
        .px(24.0)
        .gap(10.0)
        .items_center()
        .radius(14.0)
        .fill(theme.card_bg)
        .border(1.0, theme.card_border)
        .child(
            row()
                .size(44.0, 44.0)
                .radius(22.0)
                .center()
                .fill(theme.accent_soft)
                .child(icon(ic, 20.0).color(theme.accent)),
        )
        .child(
            text(title.to_string())
                .font(k.ty.body_medium)
                .color(k.c.text_base),
        )
        .child(
            text(description.to_string())
                .font(k.ty.ui)
                .color(theme.subtle_text)
                .wrap(),
        )
}
