#![forbid(unsafe_code)]

mod state;
mod theme;
mod ui;

use app_core::ThemeMode;
use rune::{App, AppSpec, Chrome, Key, KeyEvent, Tx};
use rune_kit::shell;

use crate::state::{AppState, Route};

fn on_key(s: &mut AppState, ev: &KeyEvent, _tx: &mut Tx) -> bool {
    if shell::is_sidebar_toggle(ev) {
        s.sidebar.toggle();
        return true;
    }

    if s.viewer.is_some() {
        if ev.is_command('1') {
            s.navigate_tab(Route::Feed);
            return true;
        }
        if ev.is_command('2') || ev.is_command('k') {
            s.navigate_tab(Route::Search);
            return true;
        }
        if ev.is_command('3') || ev.is_command('n') {
            s.navigate_tab(Route::Create);
            return true;
        }
        if ev.is_command('4') {
            s.navigate_tab(Route::Activity);
            return true;
        }
        if ev.is_command('5') {
            s.navigate_tab(Route::Profile);
            return true;
        }
        if ev.is_command(',') {
            s.navigate_tab(Route::Settings);
            return true;
        }
        if ev.is_command('r') {
            s.refresh_current();
            return true;
        }
        if ev.key == Key::Escape {
            if s.share_dialog_post_id.is_some() {
                s.share_dialog_post_id = None;
                s.share_dialog_url = None;
                return true;
            }
            if s.delete_dialog_post_id.is_some() && !s.delete_busy {
                s.delete_dialog_post_id = None;
                return true;
            }
            if !s.back_stack.is_empty() {
                s.go_back();
                return true;
            }
        }
        // Left/Right arrow steps the carousel when viewing PostDetail or first multi-photo feed post.
        if matches!(ev.key, Key::Left | Key::Right) {
            let delta = if ev.key == Key::Right { 1 } else { -1 };
            if let Route::PostDetail(_) = &s.route
                && let Some(post) = s.detail_post.clone()
                && post.images.len() > 1
            {
                s.carousel_step(&post.id, post.images.len(), delta);
                return true;
            }
        }
    }

    false
}

fn make_spec() -> AppSpec<AppState> {
    let mut spec = AppSpec::new("Nagi", (1100.0, 760.0), AppState::new, ui::view);
    spec.setup = Some(|s: &mut AppState, waker| s.setup_runtime(waker));
    spec.poll = Some(|s: &mut AppState, _, _| s.poll_events());
    spec.on_key = Some(on_key);
    spec.scenes = &[
        ("auth", |s| {
            s.demo_mode = true;
            s.restoring_session = false;
            s.viewer = None;
            s.config.theme = ThemeMode::Light;
        }),
        ("auth-dark", |s| {
            s.demo_mode = true;
            s.restoring_session = false;
            s.viewer = None;
            s.config.theme = ThemeMode::Dark;
        }),
        ("feed", |s| s.load_demo_scene(Route::Feed, ThemeMode::Light)),
        ("feed-dark", |s| s.load_demo_scene(Route::Feed, ThemeMode::Dark)),
        ("search", |s| s.load_demo_scene(Route::Search, ThemeMode::Light)),
        ("create", |s| s.load_demo_scene(Route::Create, ThemeMode::Light)),
        ("activity", |s| s.load_demo_scene(Route::Activity, ThemeMode::Light)),
        ("settings", |s| s.load_demo_scene(Route::Settings, ThemeMode::Light)),
        ("profile", |s| s.load_demo_scene(Route::Profile, ThemeMode::Light)),
        ("profile-dark", |s| s.load_demo_scene(Route::Profile, ThemeMode::Dark)),
    ];
    spec
}

fn main() {
    rune::prewarm_gpu();
    let chrome = Chrome {
        full_size_content: true,
        traffic_lights: Some((16.0, 25.0)),
        drag_regions: true,
    };
    let app = App::new(make_spec()).chrome(chrome);
    let handle = app.handle();
    app.on_ready(move |_| {
        handle.update(|s, tx| {
            tx.instant();
            s.restore_session();
        });
    })
    .run();
}

#[cfg(test)]
mod tests {
    use super::*;
    use rune::{Env, Runtime};

    fn demo_runtime(route: Route, dark: bool) -> Runtime<AppState> {
        let mut state = AppState::new_in_memory();
        state.load_demo_scene(
            route,
            if dark {
                ThemeMode::Dark
            } else {
                ThemeMode::Light
            },
        );
        let env = Env {
            system_dark: dark,
            scale: 2.0,
        };
        let mut rt = Runtime::new(state, ui::view, (1100.0, 760.0), env);
        rt.frame(0.0);
        rt
    }

    #[test]
    fn sidebar_navigation_switches_between_tabs() {
        let mut rt = demo_runtime(Route::Feed, false);
        assert_eq!(rt.state.route, Route::Feed);

        let (x, y) = rt.find("nav-activity").expect("activity nav item");
        rt.pointer_down(x, y);
        rt.pointer_up(x, y);
        rt.frame(1.0 / 60.0);
        assert_eq!(rt.state.route, Route::Activity);

        let (x, y) = rt.find("nav-profile").expect("profile nav item");
        rt.pointer_down(x, y);
        rt.pointer_up(x, y);
        rt.frame(2.0 / 60.0);
        assert_eq!(rt.state.route, Route::Profile);

        let (x, y) = rt.find("toolbar-settings").expect("settings toolbar button");
        rt.pointer_down(x, y);
        rt.pointer_up(x, y);
        rt.frame(3.0 / 60.0);
        assert_eq!(rt.state.route, Route::Settings);
    }

    #[test]
    fn liking_and_carousel_navigation_update_post_state() {
        let mut rt = demo_runtime(Route::Feed, false);
        assert!(rt.state.feed[0].liked);

        let (x, y) = rt.find("post-like-post_fjord").expect("like button");
        rt.pointer_down(x, y);
        rt.pointer_up(x, y);
        rt.frame(1.0 / 60.0);
        assert!(!rt.state.feed[0].liked);

        let (x, y) = rt.find("post-next-post_fjord").expect("next carousel button");
        rt.pointer_down(x, y);
        rt.pointer_up(x, y);
        rt.frame(2.0 / 60.0);
        assert_eq!(rt.state.carousel_index.get("post_fjord"), Some(&1));
    }

    #[test]
    fn activity_accept_request_updates_pending_and_badge() {
        let mut rt = demo_runtime(Route::Activity, false);
        assert_eq!(rt.state.activity.as_ref().unwrap().pending_requests.len(), 1);
        assert_eq!(rt.state.viewer.as_ref().unwrap().badge_count, 2);

        let (x, y) = rt.find("req-accept-req_1").expect("accept button");
        rt.pointer_down(x, y);
        rt.pointer_up(x, y);
        rt.frame(1.0 / 60.0);

        assert!(rt.state.activity.as_ref().unwrap().pending_requests.is_empty());
        assert_eq!(rt.state.viewer.as_ref().unwrap().badge_count, 1);
    }

    #[test]
    fn auth_screen_switches_between_sign_in_and_sign_up() {
        let mut state = AppState::new_in_memory();
        state.demo_mode = true;
        state.restoring_session = false;
        state.viewer = None;
        let mut rt = Runtime::new(
            state,
            ui::view,
            (1100.0, 760.0),
            Env {
                system_dark: false,
                scale: 2.0,
            },
        );
        rt.frame(0.0);
        assert!(rt.find("auth-email").is_some());
        assert!(rt.find("auth-username").is_none());

        let (x, y) = rt.find("auth-mode-switch").expect("mode switch");
        rt.pointer_down(x, y);
        rt.pointer_up(x, y);
        rt.frame(1.0 / 60.0);
        assert!(rt.find("auth-username").is_some());
    }
}
