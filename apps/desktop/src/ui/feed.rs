use rune::{El, col, text};

use crate::state::AppState;
use crate::theme::{ICON_HOME, NagiTheme};
use crate::ui::empty_state;
use crate::ui::post_card::post_card;

pub fn feed_view(s: &AppState, theme: &NagiTheme) -> El {
    let k = &theme.kit;

    if s.feed_loading && s.feed.is_empty() {
        return col()
            .key("feed-loading")
            .w_full()
            .py(64.0)
            .items_center()
            .child(
                text("Loading your feed…")
                    .font(k.ty.body)
                    .color(theme.subtle_text),
            );
    }

    if s.feed.is_empty() {
        return empty_state(
            "Your feed is quiet",
            "Follow friends in Search or share your first photo to begin your journal.",
            &ICON_HOME,
            theme,
        );
    }

    let mut list = col().key("feed-list").w_full().gap(28.0);
    for post in &s.feed {
        list = list.child(post_card(s, post, theme));
    }
    list
}

pub fn post_detail_view(s: &AppState, theme: &NagiTheme) -> El {
    let k = &theme.kit;
    if let Some(post) = &s.detail_post {
        return col()
            .key("post-detail")
            .w_full()
            .child(post_card(s, post, theme));
    }
    if s.detail_loading {
        return col()
            .w_full()
            .py(64.0)
            .items_center()
            .child(text("Loading post…").font(k.ty.body).color(theme.subtle_text));
    }
    empty_state(
        "Post not found",
        "This post may have been removed or belongs to a private account.",
        &ICON_HOME,
        theme,
    )
}
