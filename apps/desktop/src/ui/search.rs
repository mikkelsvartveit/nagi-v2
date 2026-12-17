use app_core::display_name;
use rune::{Cursor, El, col, row, text};
use rune_kit::{Badge, BadgeVariant, Button, ControlSize, TextInput};

use crate::state::{AppState, Route};
use crate::theme::{ICON_SEARCH, NagiTheme};
use crate::ui::{empty_state, user_avatar};

pub fn view(s: &AppState, theme: &NagiTheme) -> El {
    let k = &theme.kit;
    let c = &k.c;

    let search_bar = row()
        .w_full()
        .gap(10.0)
        .items_center()
        .child(
            TextInput::new(&s.search_input)
                .label("Search users")
                .placeholder("Search by username or name…")
                .width(None)
                .on_edit(|s: &mut AppState| &mut s.search_input)
                .on_change(|s: &mut AppState, _| s.run_search())
                .on_submit(|s: &mut AppState, _| s.run_search())
                .build(k)
                .key("search-input")
                .grow(1.0)
                .shrink(),
        )
        .child(
            Button::new(if s.search_loading { "Searching…" } else { "Search" })
                .skin(theme.primary_skin())
                .control_size(ControlSize::Large)
                .disabled(s.search_loading)
                .on_press(|s: &mut AppState| s.run_search())
                .build(k)
                .key("search-submit"),
        );

    let results_section = if s.search_has_run && s.search_results.is_empty() && !s.search_loading {
        empty_state(
            "No users found",
            "Try searching with a different username or display name.",
            &ICON_SEARCH,
            theme,
        )
    } else if !s.search_results.is_empty() {
        let mut list = col().key("search-results").w_full().gap(8.0);
        for u in &s.search_results {
            let username = u.username.clone();
            let dname = display_name(&u.name, &u.username);
            let mut item = row()
                .key(format!("search-user-{}", u.id))
                .w_full()
                .px(16.0)
                .py(12.0)
                .gap(12.0)
                .items_center()
                .radius(12.0)
                .cursor(Cursor::Pointer)
                .fill(theme.card_bg)
                .border(1.0, theme.card_border)
                .hover(c.hover)
                .child(user_avatar(s, u, 42.0, theme))
                .child(
                    col()
                        .grow(1.0)
                        .shrink()
                        .gap(2.0)
                        .child(
                            text(dname)
                                .font(k.ty.ui_medium)
                                .color(c.text_base)
                                .truncate(),
                        )
                        .child(
                            text(format!("@{}", u.username))
                                .font(k.ty.small)
                                .color(theme.subtle_text)
                                .truncate(),
                        ),
                )
                .on_press(move |s: &mut AppState| {
                    s.push_route(Route::UserProfile(username.clone()));
                });
            if u.is_public {
                item = item.child(Badge::new("Public").variant(BadgeVariant::Subtle).build(k));
            }
            list = list.child(item);
        }
        list
    } else {
        col()
            .w_full()
            .py(40.0)
            .items_center()
            .child(
                text("Start typing to find friends on Nagi.")
                    .font(k.ty.ui)
                    .color(theme.subtle_text),
            )
    };

    col()
        .key("search-page")
        .w_full()
        .gap(20.0)
        .child(search_bar)
        .child(results_section)
}
