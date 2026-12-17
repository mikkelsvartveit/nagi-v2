use rune::{Cursor, Cx, El, ScrollSpec, TextStyle, col, el, row, text};
use rune_kit::{Button, ControlSize, Field, TextInput};

use crate::state::{AppState, AuthMode};
use crate::theme::NagiTheme;
use crate::ui::brand_mark;

pub fn view(s: &AppState, theme: &NagiTheme, cx: &Cx<AppState>) -> El {
    let k = &theme.kit;
    let c = &k.c;
    let is_signup = s.auth_mode == AuthMode::SignUp;

    let heading = if is_signup {
        "Create an account"
    } else {
        "Sign in to Nagi"
    };
    let subtitle = if is_signup {
        "Quiet photo sharing with close friends"
    } else {
        "Welcome back to your photo journal"
    };

    let mut form = col().w_full().gap(14.0);

    if is_signup {
        form = form
            .child(
                Field::new()
                    .label("Username")
                    .control(
                        TextInput::new(&s.auth_username)
                            .label("Username")
                            .placeholder("lowercase letters, numbers, underscores")
                            .width(None)
                            .on_edit(|s: &mut AppState| &mut s.auth_username)
                            .on_submit(|s: &mut AppState, _| s.submit_auth())
                            .build(k)
                            .key("auth-username"),
                    )
                    .build(k),
            )
            .child(
                Field::new()
                    .label("Display name")
                    .control(
                        TextInput::new(&s.auth_name)
                            .label("Display name")
                            .placeholder("Optional")
                            .width(None)
                            .on_edit(|s: &mut AppState| &mut s.auth_name)
                            .on_submit(|s: &mut AppState, _| s.submit_auth())
                            .build(k)
                            .key("auth-name"),
                    )
                    .build(k),
            );
    }

    form = form
        .child(
            Field::new()
                .label("Email")
                .control(
                    TextInput::new(&s.auth_email)
                        .label("Email")
                        .placeholder("you@example.com")
                        .width(None)
                        .on_edit(|s: &mut AppState| &mut s.auth_email)
                        .on_submit(|s: &mut AppState, _| s.submit_auth())
                        .build(k)
                        .key("auth-email"),
                )
                .build(k),
        )
        .child(
            Field::new()
                .label("Password")
                .control(
                    TextInput::new(&s.auth_password)
                        .label("Password")
                        .placeholder(if is_signup {
                            "At least 8 characters"
                        } else {
                            "Enter your password"
                        })
                        .secure()
                        .width(None)
                        .on_edit(|s: &mut AppState| &mut s.auth_password)
                        .on_submit(|s: &mut AppState, _| s.submit_auth())
                        .build(k)
                        .key("auth-password"),
                )
                .build(k),
        );

    if is_signup {
        form = form.child(
            Field::new()
                .label("Confirm password")
                .control(
                    TextInput::new(&s.auth_password_confirm)
                        .label("Confirm password")
                        .placeholder("Repeat your password")
                        .secure()
                        .width(None)
                        .on_edit(|s: &mut AppState| &mut s.auth_password_confirm)
                        .on_submit(|s: &mut AppState, _| s.submit_auth())
                        .build(k)
                        .key("auth-password-confirm"),
                )
                .build(k),
        );
    }

    if s.show_server_field {
        form = form.child(
            Field::new()
                .label("Server")
                .suffix("Defaults to https://nagi.social — change for self-hosted instances.")
                .control(
                    TextInput::new(&s.auth_server)
                        .label("Server URL")
                        .placeholder("https://nagi.social")
                        .width(None)
                        .on_edit(|s: &mut AppState| &mut s.auth_server)
                        .on_submit(|s: &mut AppState, _| s.submit_auth())
                        .build(k)
                        .key("auth-server"),
                )
                .build(k),
        );
    }

    if let Some(err) = &s.auth_error {
        form = form.child(
            row()
                .key("auth-error")
                .w_full()
                .px(12.0)
                .py(9.0)
                .radius(8.0)
                .fill(c.danger.bg)
                .border(1.0, c.danger.fg.alpha(0.35))
                .child(text(err.clone()).font(k.ty.small_medium).color(c.danger.fg).wrap()),
        );
    }

    if let Some(notice) = &s.auth_notice {
        form = form.child(
            row()
                .key("auth-notice")
                .w_full()
                .px(12.0)
                .py(9.0)
                .radius(8.0)
                .fill(theme.accent_soft)
                .border(1.0, theme.accent.alpha(0.35))
                .child(text(notice.clone()).font(k.ty.small_medium).color(theme.accent).wrap()),
        );
    }

    let submit_label = if s.auth_loading {
        if is_signup {
            "Creating account…"
        } else {
            "Signing in…"
        }
    } else if is_signup {
        "Create account"
    } else {
        "Sign in"
    };

    form = form.child(
        Button::new(submit_label)
            .skin(theme.primary_skin())
            .control_size(ControlSize::Large)
            .disabled(s.auth_loading)
            .on_press(|s: &mut AppState| s.submit_auth())
            .build(k)
            .key("auth-submit")
            .w_full(),
    );

    let mode_switch = row()
        .w_full()
        .justify_between()
        .items_center()
        .pt(4.0)
        .child(
            row()
                .gap(6.0)
                .items_center()
                .child(
                    text(if is_signup {
                        "Already have an account?"
                    } else {
                        "New to Nagi?"
                    })
                    .font(k.ty.small)
                    .color(theme.subtle_text),
                )
                .child(
                    el().key("auth-mode-switch")
                        .role("button")
                        .cursor(Cursor::Pointer)
                        .child(
                            text(if is_signup { "Sign in" } else { "Create account" })
                                .font(k.ty.small_medium)
                                .color(theme.accent),
                        )
                        .on_press(|s: &mut AppState| {
                            s.auth_mode = match s.auth_mode {
                                AuthMode::SignIn => AuthMode::SignUp,
                                AuthMode::SignUp => AuthMode::SignIn,
                            };
                            s.auth_error = None;
                            s.auth_notice = None;
                        }),
                ),
        )
        .child(
            el().key("auth-server-toggle")
                .role("button")
                .cursor(Cursor::Pointer)
                .child(
                    text(if s.show_server_field {
                        "Hide server"
                    } else {
                        "Server"
                    })
                    .font(k.ty.small)
                    .color(theme.subtle_text),
                )
                .on_press(|s: &mut AppState| s.show_server_field = !s.show_server_field),
        );

    let card = col()
        .key("auth-card")
        .w_full()
        .max_w(400.0)
        .padding(28.0)
        .gap(20.0)
        .radius(16.0)
        .fill(theme.card_bg)
        .border(1.0, theme.card_border)
        .child(
            col()
                .w_full()
                .items_center()
                .gap(8.0)
                .child(brand_mark(s, 56.0))
                .child(
                    text(heading)
                        .font(TextStyle {
                            size: 20.0,
                            weight: 650.0,
                            line_height: 26.0,
                            ..k.ty.body_medium
                        })
                        .color(c.text_base),
                )
                .child(
                    text(subtitle)
                        .font(k.ty.ui)
                        .color(theme.subtle_text),
                ),
        )
        .child(form)
        .child(mode_switch);

    col()
        .key("auth-screen")
        .w_full()
        .h_full()
        .fill(c.bg_base)
        .child(
            // Drag band matching macOS traffic lights
            row()
                .w_full()
                .h(cx.titlebar_inset().max(36.0)),
        )
        .child(
            col()
                .w_full()
                .grow(1.0)
                .min_h(0.0)
                .scroll(ScrollSpec { stick_bottom: false })
                .items_center()
                .justify_center()
                .px(24.0)
                .pb(40.0)
                .child(card),
        )
}
