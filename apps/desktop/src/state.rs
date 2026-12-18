use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use std::sync::mpsc::{self, Receiver, Sender};
use std::sync::Arc;

use app_core::{
    ApiError, AppConfig, KeyringSessionStore, MAX_POST_IMAGES, MemorySessionStore, NagiClient,
    SessionStore, ThemeMode, fixtures, normalize_base_url, types, validate_sign_up,
};
use rune::{Image, ImageCache, TextEdit, Waker};
use rune_kit::shell::PaneState;

use crate::theme::NAGI_LOGO_SVG;

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Route {
    Feed,
    Search,
    Create,
    Activity,
    Settings,
    Profile,
    Followers,
    Following,
    UserProfile(String),
    PostDetail(String),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum AuthMode {
    SignIn,
    SignUp,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ProfileLayout {
    Grid,
    Stream,
}

#[derive(Clone)]
pub struct PickedPhoto {
    pub path: PathBuf,
    pub preview: Option<Image>,
}

pub enum AsyncEvent {
    SessionRestored(Result<types::ViewerResponse, ApiError>),
    SignedIn {
        token: Option<String>,
        requires_verification: bool,
        user: types::UserSummary,
    },
    AuthFailed(String),
    FeedLoaded(Result<Vec<types::PostView>, ApiError>),
    PostLoaded(Result<types::PostView, ApiError>),
    MyProfileLoaded(Result<types::MyProfileResponse, ApiError>),
    UserProfileLoaded {
        username: String,
        result: Result<types::UserProfileResponse, ApiError>,
    },
    FollowersLoaded(Result<types::FollowersResponse, ApiError>),
    FollowingLoaded(Result<Vec<types::UserSummary>, ApiError>),
    ActivityLoaded(Result<types::ActivityResponse, ApiError>),
    SearchLoaded {
        seq: u64,
        result: Result<Vec<types::UserSummary>, ApiError>,
    },
    LikeReverted {
        post_id: String,
        liked: bool,
        error: String,
    },
    ShareUpdated {
        post_id: String,
        share_token: Option<String>,
        share_url: Option<String>,
        error: Option<String>,
    },
    PostDeleted {
        post_id: String,
        result: Result<(), ApiError>,
    },
    PostCreated(Result<String, ApiError>),
    AvatarUploaded(Result<String, ApiError>),
    ProfileSaved(Result<types::UpdateProfileResponse, ApiError>),
    FollowUpdated {
        user_id: String,
        accepted: Option<bool>,
        error: Option<String>,
    },
    FollowRequestResponded {
        error: Option<String>,
    },
    MediaLoaded {
        cache_key: String,
        bytes: Arc<[u8]>,
    },
    MediaFailed {
        cache_key: String,
    },
}

pub struct AppState {
    pub config: AppConfig,
    pub store: Arc<dyn SessionStore>,
    pub client: NagiClient,
    pub demo_mode: bool,

    pub sidebar: PaneState,
    pub route: Route,
    pub back_stack: Vec<Route>,

    // Auth state
    pub viewer: Option<types::ViewerResponse>,
    pub restoring_session: bool,
    pub auth_mode: AuthMode,
    pub auth_email: TextEdit,
    pub auth_password: TextEdit,
    pub auth_password_confirm: TextEdit,
    pub auth_username: TextEdit,
    pub auth_name: TextEdit,
    pub auth_server: TextEdit,
    pub show_server_field: bool,
    pub auth_loading: bool,
    pub auth_error: Option<String>,
    pub auth_notice: Option<String>,

    // Feed & Posts
    pub feed: Vec<types::PostView>,
    pub feed_loading: bool,
    pub feed_loaded: bool,
    pub carousel_index: HashMap<String, usize>,
    pub detail_post: Option<types::PostView>,
    pub detail_loading: bool,

    // Share & Delete dialogs
    pub share_dialog_post_id: Option<String>,
    pub share_dialog_url: Option<String>,
    pub share_busy: bool,
    pub delete_dialog_post_id: Option<String>,
    pub delete_busy: bool,

    // Search
    pub search_input: TextEdit,
    pub search_results: Vec<types::UserSummary>,
    pub search_loading: bool,
    pub search_has_run: bool,
    pub search_seq: u64,

    // Create post
    pub create_photos: Vec<PickedPhoto>,
    pub create_caption: TextEdit,
    pub create_location: TextEdit,
    pub create_drop_hover: bool,
    pub create_uploading: bool,
    pub create_error: Option<String>,

    // Activity
    pub activity: Option<types::ActivityResponse>,
    pub activity_loading: bool,
    pub activity_busy_id: Option<String>,

    // Own profile & settings
    pub my_profile: Option<types::MyProfileResponse>,
    pub my_profile_loading: bool,
    pub profile_layout: ProfileLayout,
    pub editing_profile: bool,
    pub edit_name: TextEdit,
    pub edit_bio: TextEdit,
    pub saving_profile: bool,
    pub uploading_avatar: bool,

    // Other user profile
    pub other_profile: Option<types::UserProfileResponse>,
    pub other_profile_loading: bool,
    pub follow_busy_ids: HashSet<String>,

    // Followers / Following
    pub followers: Option<types::FollowersResponse>,
    pub following: Vec<types::UserSummary>,
    pub social_list_loading: bool,

    // Toast / feedback banner
    pub toast: Option<String>,

    // Async plumbing & images
    pub tx: Sender<AsyncEvent>,
    pub rx: Receiver<AsyncEvent>,
    pub waker: Option<Waker>,
    pub images: Option<ImageCache>,
    pub logo_image: Option<Image>,
    pub loaded_media: HashMap<String, Image>,
    pub pending_media: HashSet<String>,
    pub failed_media: HashSet<String>,
    pub demo_media: HashMap<String, Arc<[u8]>>,
}

impl AppState {
    pub fn new() -> Self {
        let headless_or_demo = cfg!(test)
            || std::env::args().any(|arg| {
                matches!(
                    arg.as_str(),
                    "--snap" | "--scene" | "--tree" | "--script" | "--demo"
                )
            });
        if headless_or_demo {
            Self::new_in_memory()
        } else {
            Self::with_store(AppConfig::load(), Arc::new(KeyringSessionStore))
        }
    }

    pub fn new_in_memory() -> Self {
        Self::with_store(AppConfig::default(), Arc::new(MemorySessionStore::default()))
    }

    fn with_store(config: AppConfig, store: Arc<dyn SessionStore>) -> Self {
        let token = store.load_token();
        let has_token = token.is_some();
        let client = NagiClient::new(&config.base_url, token);
        let auth_server = TextEdit::new(&config.base_url);
        let (tx, rx) = mpsc::channel();

        Self {
            config,
            store,
            client,
            demo_mode: false,
            sidebar: PaneState::new(228.0).range(190.0, 300.0),
            route: Route::Feed,
            back_stack: Vec::new(),

            viewer: None,
            restoring_session: has_token,
            auth_mode: AuthMode::SignIn,
            auth_email: TextEdit::new(""),
            auth_password: TextEdit::new(""),
            auth_password_confirm: TextEdit::new(""),
            auth_username: TextEdit::new(""),
            auth_name: TextEdit::new(""),
            auth_server,
            show_server_field: false,
            auth_loading: false,
            auth_error: None,
            auth_notice: None,

            feed: Vec::new(),
            feed_loading: false,
            feed_loaded: false,
            carousel_index: HashMap::new(),
            detail_post: None,
            detail_loading: false,

            share_dialog_post_id: None,
            share_dialog_url: None,
            share_busy: false,
            delete_dialog_post_id: None,
            delete_busy: false,

            search_input: TextEdit::new(""),
            search_results: Vec::new(),
            search_loading: false,
            search_has_run: false,
            search_seq: 0,

            create_photos: Vec::new(),
            create_caption: TextEdit::new(""),
            create_location: TextEdit::new(""),
            create_drop_hover: false,
            create_uploading: false,
            create_error: None,

            activity: None,
            activity_loading: false,
            activity_busy_id: None,

            my_profile: None,
            my_profile_loading: false,
            profile_layout: ProfileLayout::Grid,
            editing_profile: false,
            edit_name: TextEdit::new(""),
            edit_bio: TextEdit::new(""),
            saving_profile: false,
            uploading_avatar: false,

            other_profile: None,
            other_profile_loading: false,
            follow_busy_ids: HashSet::new(),

            followers: None,
            following: Vec::new(),
            social_list_loading: false,

            toast: None,

            tx,
            rx,
            waker: None,
            images: None,
            logo_image: None,
            loaded_media: HashMap::new(),
            pending_media: HashSet::new(),
            failed_media: HashSet::new(),
            demo_media: HashMap::new(),
        }
    }

    pub fn setup_runtime(&mut self, waker: Waker) {
        self.waker = Some(waker.clone());
        let cache = ImageCache::new(waker);
        self.logo_image = Some(cache.svg(NAGI_LOGO_SVG, 64.0, 2.0));
        // Decode any preloaded demo media immediately so headless snapshots show crisp art.
        for (key, bytes) in &self.demo_media {
            let img = cache.load(Arc::clone(bytes));
            let _ = img.wait();
            self.loaded_media.insert(key.clone(), img.clone());
            self.loaded_media.insert(format!("{key}-thumb"), img);
        }
        self.images = Some(cache);
    }

    pub fn load_demo_scene(&mut self, route: Route, theme: ThemeMode) {
        let world = fixtures::demo_world();
        self.demo_mode = true;
        self.config.theme = theme;
        self.restoring_session = false;
        self.viewer = Some(world.viewer);
        self.feed = world.feed;
        self.feed_loaded = true;
        self.activity = Some(world.activity);
        self.my_profile = Some(world.my_profile);
        self.other_profile = Some(world.other_profile);
        self.search_results = world.search_results;
        self.search_has_run = true;
        self.search_input = TextEdit::new("a");
        self.demo_media = world.media;
        self.route = route;
        if let Some(cache) = &self.images {
            for (key, bytes) in &self.demo_media {
                let img = cache.load(Arc::clone(bytes));
                let _ = img.wait();
                self.loaded_media.insert(key.clone(), img.clone());
                self.loaded_media.insert(format!("{key}-thumb"), img);
            }
        }
    }

    fn spawn_job<F>(&self, f: F)
    where
        F: FnOnce(NagiClient, Sender<AsyncEvent>, Option<Waker>) + Send + 'static,
    {
        let client = self.client.clone();
        let tx = self.tx.clone();
        let waker = self.waker.clone();
        std::thread::spawn(move || {
            f(client, tx, waker);
        });
    }

    pub fn restore_session(&mut self) {
        if self.demo_mode {
            return;
        }
        if self.client.token().is_none() {
            self.restoring_session = false;
            return;
        }
        self.restoring_session = true;
        self.spawn_job(|client, tx, waker| {
            let res = client.get_viewer();
            let _ = tx.send(AsyncEvent::SessionRestored(res));
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn submit_auth(&mut self) {
        if self.auth_loading {
            return;
        }
        let server = normalize_base_url(&self.auth_server.text);
        if server != self.config.base_url {
            self.config.base_url = server.clone();
            self.client = self.client.with_base_url(&server);
            let _ = self.config.save();
        }

        self.auth_error = None;
        self.auth_notice = None;

        match self.auth_mode {
            AuthMode::SignIn => {
                let email = self.auth_email.text.trim().to_string();
                let password = self.auth_password.text.clone();
                if email.is_empty() || password.is_empty() {
                    self.auth_error = Some("Enter both your email and password.".into());
                    return;
                }
                self.auth_loading = true;
                self.spawn_job(move |client, tx, waker| {
                    let ev = match client.sign_in(&email, &password) {
                        Ok(resp) => AsyncEvent::SignedIn {
                            token: resp.token,
                            requires_verification: resp.requires_verification,
                            user: resp.user,
                        },
                        Err(e) => AsyncEvent::AuthFailed(e.to_string()),
                    };
                    let _ = tx.send(ev);
                    if let Some(w) = waker {
                        w();
                    }
                });
            }
            AuthMode::SignUp => {
                let username = self.auth_username.text.trim().to_string();
                let name = self.auth_name.text.trim().to_string();
                let email = self.auth_email.text.trim().to_string();
                let password = self.auth_password.text.clone();
                let confirm = self.auth_password_confirm.text.clone();
                if let Err(msg) = validate_sign_up(&username, &email, &password, &confirm) {
                    self.auth_error = Some(msg.into());
                    return;
                }
                self.auth_loading = true;
                self.spawn_job(move |client, tx, waker| {
                    let ev = match client.sign_up(&username, &name, &email, &password) {
                        Ok(resp) => AsyncEvent::SignedIn {
                            token: resp.token,
                            requires_verification: resp.requires_verification,
                            user: resp.user,
                        },
                        Err(e) => AsyncEvent::AuthFailed(e.to_string()),
                    };
                    let _ = tx.send(ev);
                    if let Some(w) = waker {
                        w();
                    }
                });
            }
        }
    }

    pub fn sign_out(&mut self) {
        if !self.demo_mode {
            let client = self.client.clone();
            std::thread::spawn(move || {
                let _ = client.sign_out();
            });
            let _ = self.store.clear_token();
        }
        self.client = self.client.with_token(None);
        self.viewer = None;
        self.feed.clear();
        self.feed_loaded = false;
        self.activity = None;
        self.my_profile = None;
        self.other_profile = None;
        self.detail_post = None;
        self.followers = None;
        self.following.clear();
        self.back_stack.clear();
        self.route = Route::Feed;
        self.auth_password = TextEdit::new("");
        self.auth_password_confirm = TextEdit::new("");
        self.toast = None;
    }

    pub fn navigate_tab(&mut self, route: Route) {
        self.back_stack.clear();
        self.route = route.clone();
        self.toast = None;
        self.load_route_data(&route);
    }

    pub fn push_route(&mut self, route: Route) {
        if self.route != route {
            self.back_stack.push(self.route.clone());
            self.route = route.clone();
        }
        self.toast = None;
        self.load_route_data(&route);
    }

    pub fn go_back(&mut self) {
        if let Some(prev) = self.back_stack.pop() {
            self.route = prev;
        } else {
            self.route = Route::Feed;
        }
    }

    pub fn refresh_current(&mut self) {
        let route = self.route.clone();
        self.load_route_data(&route);
        if !self.demo_mode && self.viewer.is_some() {
            self.spawn_job(|client, tx, waker| {
                if let Ok(v) = client.get_viewer() {
                    let _ = tx.send(AsyncEvent::SessionRestored(Ok(v)));
                    if let Some(w) = waker {
                        w();
                    }
                }
            });
        }
    }

    fn load_route_data(&mut self, route: &Route) {
        if self.demo_mode {
            if let Route::PostDetail(id) = route {
                self.detail_post = self
                    .feed
                    .iter()
                    .find(|p| &p.id == id)
                    .cloned()
                    .or_else(|| {
                        self.my_profile
                            .as_ref()
                            .and_then(|mp| mp.posts.iter().find(|p| &p.id == id).cloned())
                    });
            }
            return;
        }
        match route {
            Route::Feed => self.fetch_feed(),
            Route::Activity => self.fetch_activity(),
            Route::Profile | Route::Settings => self.fetch_my_profile(),
            Route::Followers => self.fetch_followers(),
            Route::Following => self.fetch_following(),
            Route::UserProfile(username) => self.fetch_user_profile(username.clone()),
            Route::PostDetail(id) => self.fetch_post_detail(id.clone()),
            Route::Search | Route::Create => {}
        }
    }

    pub fn fetch_feed(&mut self) {
        self.feed_loading = true;
        self.spawn_job(|client, tx, waker| {
            let res = client.list_feed();
            let _ = tx.send(AsyncEvent::FeedLoaded(res));
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn fetch_post_detail(&mut self, id: String) {
        self.detail_loading = true;
        if let Some(existing) = self.feed.iter().find(|p| p.id == id).cloned() {
            self.detail_post = Some(existing);
        }
        self.spawn_job(move |client, tx, waker| {
            let res = client.get_post(&id);
            let _ = tx.send(AsyncEvent::PostLoaded(res));
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn fetch_my_profile(&mut self) {
        self.my_profile_loading = true;
        self.spawn_job(|client, tx, waker| {
            let res = client.get_my_profile();
            let _ = tx.send(AsyncEvent::MyProfileLoaded(res));
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn fetch_user_profile(&mut self, username: String) {
        self.other_profile_loading = true;
        self.other_profile = None;
        self.spawn_job(move |client, tx, waker| {
            let res = client.get_user_profile(&username);
            let _ = tx.send(AsyncEvent::UserProfileLoaded {
                username,
                result: res,
            });
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn fetch_followers(&mut self) {
        self.social_list_loading = true;
        self.spawn_job(|client, tx, waker| {
            let res = client.list_followers();
            let _ = tx.send(AsyncEvent::FollowersLoaded(res));
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn fetch_following(&mut self) {
        self.social_list_loading = true;
        self.spawn_job(|client, tx, waker| {
            let res = client.list_following();
            let _ = tx.send(AsyncEvent::FollowingLoaded(res));
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn fetch_activity(&mut self) {
        self.activity_loading = true;
        self.spawn_job(|client, tx, waker| {
            let res = client.get_activity();
            let _ = tx.send(AsyncEvent::ActivityLoaded(res));
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn run_search(&mut self) {
        let query = self.search_input.text.trim().to_string();
        if query.is_empty() {
            self.search_results.clear();
            self.search_has_run = false;
            self.search_loading = false;
            return;
        }
        if self.demo_mode {
            let q = query.to_ascii_lowercase();
            let world = fixtures::demo_world();
            self.search_results = world
                .search_results
                .into_iter()
                .filter(|u| {
                    u.username.to_ascii_lowercase().contains(&q)
                        || u.name.to_ascii_lowercase().contains(&q)
                })
                .collect();
            self.search_has_run = true;
            return;
        }
        self.search_seq = self.search_seq.wrapping_add(1);
        let seq = self.search_seq;
        self.search_loading = true;
        self.search_has_run = true;
        self.spawn_job(move |client, tx, waker| {
            let res = client.search_users(&query);
            let _ = tx.send(AsyncEvent::SearchLoaded { seq, result: res });
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn toggle_like(&mut self, post_id: String) {
        let mut next = None;
        for post in self.feed.iter_mut() {
            if post.id == post_id {
                post.liked = !post.liked;
                next = Some(post.liked);
            }
        }
        if let Some(p) = &mut self.detail_post
            && p.id == post_id
        {
            p.liked = next.unwrap_or(!p.liked);
            next = Some(p.liked);
        }
        if let Some(mp) = &mut self.my_profile {
            for p in &mut mp.posts {
                if p.id == post_id {
                    p.liked = next.unwrap_or(!p.liked);
                    next = Some(p.liked);
                }
            }
        }
        if let Some(op) = &mut self.other_profile {
            for p in &mut op.posts {
                if p.id == post_id {
                    p.liked = next.unwrap_or(!p.liked);
                    next = Some(p.liked);
                }
            }
        }
        let Some(liked) = next else { return };
        if self.demo_mode {
            return;
        }
        self.spawn_job(move |client, tx, waker| {
            if let Err(e) = client.set_post_like(&post_id, liked) {
                let _ = tx.send(AsyncEvent::LikeReverted {
                    post_id,
                    liked: !liked,
                    error: e.to_string(),
                });
                if let Some(w) = waker {
                    w();
                }
            }
        });
    }

    pub fn open_share_dialog(&mut self, post_id: String) {
        let existing_token = self
            .find_post(&post_id)
            .and_then(|p| p.share_token.clone());
        let base = self.client.base_url().trim_end_matches('/').to_string();
        self.share_dialog_post_id = Some(post_id);
        self.share_dialog_url = existing_token.map(|tok| format!("{base}/s/{tok}"));
        self.share_busy = false;
    }

    pub fn enable_share_for_dialog(&mut self) {
        let Some(post_id) = self.share_dialog_post_id.clone() else {
            return;
        };
        if self.demo_mode {
            let tok = "DemoShareLink1234".to_string();
            let url = format!("{}/s/{tok}", self.client.base_url());
            self.set_post_share_token(&post_id, Some(tok));
            self.share_dialog_url = Some(url);
            return;
        }
        self.share_busy = true;
        self.spawn_job(move |client, tx, waker| {
            let ev = match client.enable_post_sharing(&post_id) {
                Ok(resp) => AsyncEvent::ShareUpdated {
                    post_id,
                    share_token: Some(resp.share_token),
                    share_url: Some(resp.share_url),
                    error: None,
                },
                Err(e) => AsyncEvent::ShareUpdated {
                    post_id,
                    share_token: None,
                    share_url: None,
                    error: Some(e.to_string()),
                },
            };
            let _ = tx.send(ev);
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn disable_share_for_dialog(&mut self) {
        let Some(post_id) = self.share_dialog_post_id.clone() else {
            return;
        };
        if self.demo_mode {
            self.set_post_share_token(&post_id, None);
            self.share_dialog_url = None;
            return;
        }
        self.share_busy = true;
        self.spawn_job(move |client, tx, waker| {
            let ev = match client.disable_post_sharing(&post_id) {
                Ok(()) => AsyncEvent::ShareUpdated {
                    post_id,
                    share_token: None,
                    share_url: None,
                    error: None,
                },
                Err(e) => AsyncEvent::ShareUpdated {
                    post_id,
                    share_token: None,
                    share_url: None,
                    error: Some(e.to_string()),
                },
            };
            let _ = tx.send(ev);
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn confirm_delete_post(&mut self) {
        let Some(post_id) = self.delete_dialog_post_id.clone() else {
            return;
        };
        if self.demo_mode {
            self.remove_post_locally(&post_id);
            self.delete_dialog_post_id = None;
            self.toast = Some("Post deleted".into());
            return;
        }
        self.delete_busy = true;
        self.spawn_job(move |client, tx, waker| {
            let result = client.delete_post(&post_id);
            let _ = tx.send(AsyncEvent::PostDeleted { post_id, result });
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn add_create_photos(&mut self, paths: Vec<PathBuf>) {
        self.create_error = None;
        let allowed = ["jpg", "jpeg", "png", "webp", "gif", "heic", "heif", "avif"];
        let mut rejected = 0usize;
        for path in paths {
            if self.create_photos.len() >= MAX_POST_IMAGES {
                self.create_error = Some(format!("Maximum {MAX_POST_IMAGES} photos per post."));
                break;
            }
            let ext_ok = path
                .extension()
                .and_then(|s| s.to_str())
                .map(|s| allowed.contains(&s.to_ascii_lowercase().as_str()))
                .unwrap_or(false);
            if !ext_ok {
                rejected += 1;
                continue;
            }
            let preview = self.images.as_ref().map(|c| c.file(&path, 160.0, 2.0));
            self.create_photos.push(PickedPhoto { path, preview });
        }
        if rejected > 0 && self.create_error.is_none() {
            self.create_error = Some(format!(
                "Skipped {rejected} unsupported file(s). Choose JPEG, PNG, WebP, GIF, or HEIC."
            ));
        }
    }

    pub fn remove_create_photo(&mut self, index: usize) {
        if index < self.create_photos.len() {
            self.create_photos.remove(index);
            if self.create_photos.is_empty() {
                self.create_error = None;
            }
        }
    }

    pub fn move_create_photo(&mut self, index: usize, delta: isize) {
        let target = index as isize + delta;
        if target >= 0 && (target as usize) < self.create_photos.len() {
            self.create_photos.swap(index, target as usize);
        }
    }

    pub fn submit_create_post(&mut self) {
        if self.create_uploading {
            return;
        }
        if self.create_photos.is_empty() {
            self.create_error = Some("Add at least one photo to share.".into());
            return;
        }
        if self.demo_mode {
            self.create_photos.clear();
            self.create_caption = TextEdit::new("");
            self.create_location = TextEdit::new("");
            self.toast = Some("Post shared".into());
            self.navigate_tab(Route::Feed);
            return;
        }
        let paths: Vec<PathBuf> = self.create_photos.iter().map(|p| p.path.clone()).collect();
        let caption = self.create_caption.text.clone();
        let location = self.create_location.text.clone();
        self.create_uploading = true;
        self.create_error = None;
        self.spawn_job(move |client, tx, waker| {
            let res = client.create_post(&paths, &caption, &location);
            let _ = tx.send(AsyncEvent::PostCreated(res));
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn upload_avatar_file(&mut self, path: PathBuf) {
        if self.uploading_avatar || self.demo_mode {
            return;
        }
        self.uploading_avatar = true;
        self.spawn_job(move |client, tx, waker| {
            let res = client.upload_avatar(&path);
            let _ = tx.send(AsyncEvent::AvatarUploaded(res));
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn save_profile_edits(&mut self) {
        if self.saving_profile {
            return;
        }
        let name = self.edit_name.text.trim().to_string();
        let bio = self.edit_bio.text.trim().to_string();
        if self.demo_mode {
            if let Some(mp) = &mut self.my_profile {
                mp.user.name = name.clone();
                mp.user.bio = bio.clone();
            }
            if let Some(v) = &mut self.viewer {
                v.user.name = name;
                v.user.bio = bio;
            }
            self.editing_profile = false;
            self.toast = Some("Profile updated".into());
            return;
        }
        self.saving_profile = true;
        self.spawn_job(move |client, tx, waker| {
            let res = client.update_profile(types::UpdateProfileRequest {
                name: Some(name),
                bio: Some(bio),
                is_public: None,
                email_new_posts: None,
            });
            let _ = tx.send(AsyncEvent::ProfileSaved(res));
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn toggle_public_profile(&mut self) {
        let next = self
            .my_profile
            .as_ref()
            .map(|p| !p.user.is_public)
            .unwrap_or(false);
        if let Some(mp) = &mut self.my_profile {
            mp.user.is_public = next;
        }
        if self.demo_mode {
            return;
        }
        self.spawn_job(move |client, tx, waker| {
            let res = client.update_profile(types::UpdateProfileRequest {
                name: None,
                bio: None,
                is_public: Some(next),
                email_new_posts: None,
            });
            let _ = tx.send(AsyncEvent::ProfileSaved(res));
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn toggle_email_new_posts(&mut self) {
        let next = self
            .my_profile
            .as_ref()
            .map(|p| !p.email_new_posts)
            .unwrap_or(true);
        if let Some(mp) = &mut self.my_profile {
            mp.email_new_posts = next;
        }
        if self.demo_mode {
            return;
        }
        self.spawn_job(move |client, tx, waker| {
            let res = client.update_profile(types::UpdateProfileRequest {
                name: None,
                bio: None,
                is_public: None,
                email_new_posts: Some(next),
            });
            let _ = tx.send(AsyncEvent::ProfileSaved(res));
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn toggle_follow(&mut self, user_id: String, currently_following_or_pending: bool) {
        if self.follow_busy_ids.contains(&user_id) {
            return;
        }
        if self.demo_mode {
            self.apply_follow_state(&user_id, if currently_following_or_pending { None } else { Some(true) });
            return;
        }
        self.follow_busy_ids.insert(user_id.clone());
        self.spawn_job(move |client, tx, waker| {
            let ev = if currently_following_or_pending {
                match client.unfollow_user(&user_id) {
                    Ok(()) => AsyncEvent::FollowUpdated {
                        user_id,
                        accepted: None,
                        error: None,
                    },
                    Err(e) => AsyncEvent::FollowUpdated {
                        user_id,
                        accepted: None,
                        error: Some(e.to_string()),
                    },
                }
            } else {
                match client.follow_user(&user_id) {
                    Ok(accepted) => AsyncEvent::FollowUpdated {
                        user_id,
                        accepted: Some(accepted),
                        error: None,
                    },
                    Err(e) => AsyncEvent::FollowUpdated {
                        user_id,
                        accepted: None,
                        error: Some(e.to_string()),
                    },
                }
            };
            let _ = tx.send(ev);
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn respond_follow_request(&mut self, follow_id: String, accept: bool) {
        if self.activity_busy_id.is_some() {
            return;
        }
        if self.demo_mode {
            if let Some(act) = &mut self.activity {
                if let Some(pos) = act.pending_requests.iter().position(|r| r.id == follow_id) {
                    let req = act.pending_requests.remove(pos);
                    if accept {
                        act.recent_follows.insert(0, req);
                    }
                }
            }
            if let Some(v) = &mut self.viewer {
                v.badge_count = (v.badge_count - 1).max(0);
            }
            return;
        }
        self.activity_busy_id = Some(follow_id.clone());
        self.spawn_job(move |client, tx, waker| {
            let res = if accept {
                client.accept_follow_request(&follow_id)
            } else {
                client.decline_follow_request(&follow_id)
            };
            let _ = tx.send(AsyncEvent::FollowRequestResponded {
                error: res.err().map(|e| e.to_string()),
            });
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn cycle_theme(&mut self) {
        self.config.theme = self.config.theme.next();
        if !self.demo_mode {
            let _ = self.config.save();
        }
    }

    pub fn carousel_step(&mut self, post_id: &str, len: usize, delta: isize) {
        if len <= 1 {
            return;
        }
        let cur = *self.carousel_index.get(post_id).unwrap_or(&0) as isize;
        let next = (cur + delta).clamp(0, (len - 1) as isize) as usize;
        self.carousel_index.insert(post_id.to_string(), next);
    }

    pub fn media_image(&self, key: &str, thumb: bool) -> Option<&Image> {
        let cache_key = if thumb {
            format!("{key}-thumb")
        } else {
            key.to_string()
        };
        self.loaded_media
            .get(&cache_key)
            .or_else(|| self.loaded_media.get(key))
    }

    fn request_media_for_user(&mut self, user: &types::UserSummary) {
        if let Some(key) = &user.image {
            self.ensure_media(key, false);
        }
    }

    fn request_media_for_posts(&mut self, posts: &[types::PostView]) {
        for post in posts {
            self.request_media_for_user(&post.user);
            for img in &post.images {
                self.ensure_media(&img.key, false);
            }
        }
    }

    pub fn ensure_media(&mut self, key: &str, thumb: bool) {
        if key.is_empty() || self.demo_mode {
            return;
        }
        let cache_key = if thumb {
            format!("{key}-thumb")
        } else {
            key.to_string()
        };
        if self.loaded_media.contains_key(&cache_key)
            || self.pending_media.contains(&cache_key)
            || self.failed_media.contains(&cache_key)
        {
            return;
        }
        self.pending_media.insert(cache_key.clone());
        let key_owned = key.to_string();
        self.spawn_job(move |client, tx, waker| {
            let ev = match client.fetch_media(&key_owned, thumb) {
                Ok(bytes) => AsyncEvent::MediaLoaded { cache_key, bytes },
                Err(_) => AsyncEvent::MediaFailed { cache_key },
            };
            let _ = tx.send(ev);
            if let Some(w) = waker {
                w();
            }
        });
    }

    pub fn poll_events(&mut self) -> bool {
        let mut changed = false;
        while let Ok(ev) = self.rx.try_recv() {
            changed = true;
            match ev {
                AsyncEvent::SessionRestored(Ok(viewer)) => {
                    self.restoring_session = false;
                    self.request_media_for_user(&viewer.user);
                    let was_signed_out = self.viewer.is_none();
                    self.viewer = Some(viewer);
                    if was_signed_out && !self.feed_loaded {
                        self.fetch_feed();
                    }
                }
                AsyncEvent::SessionRestored(Err(err)) => {
                    self.restoring_session = false;
                    if matches!(err, ApiError::Unauthorized) {
                        let _ = self.store.clear_token();
                        self.client = self.client.with_token(None);
                        self.viewer = None;
                    } else {
                        self.auth_error = Some(err.to_string());
                    }
                }
                AsyncEvent::SignedIn {
                    token,
                    requires_verification,
                    user,
                } => {
                    self.auth_loading = false;
                    if requires_verification || token.is_none() {
                        self.auth_notice = Some(
                            "Check your email to verify your account, then sign in here.".into(),
                        );
                        self.auth_mode = AuthMode::SignIn;
                    } else if let Some(tok) = token {
                        let _ = self.store.save_token(&tok);
                        self.client = self.client.with_token(Some(tok));
                        self.request_media_for_user(&user);
                        self.viewer = Some(types::ViewerResponse {
                            user,
                            badge_count: 0,
                            email_enabled: false,
                        });
                        self.auth_password = TextEdit::new("");
                        self.auth_password_confirm = TextEdit::new("");
                        self.route = Route::Feed;
                        self.fetch_feed();
                        self.restore_session();
                    }
                }
                AsyncEvent::AuthFailed(msg) => {
                    self.auth_loading = false;
                    self.auth_error = Some(msg);
                }
                AsyncEvent::FeedLoaded(Ok(posts)) => {
                    self.feed_loading = false;
                    self.feed_loaded = true;
                    self.request_media_for_posts(&posts);
                    self.feed = posts;
                }
                AsyncEvent::FeedLoaded(Err(e)) => {
                    self.feed_loading = false;
                    self.handle_api_error(e);
                }
                AsyncEvent::PostLoaded(Ok(post)) => {
                    self.detail_loading = false;
                    self.request_media_for_posts(std::slice::from_ref(&post));
                    self.detail_post = Some(post);
                }
                AsyncEvent::PostLoaded(Err(e)) => {
                    self.detail_loading = false;
                    self.handle_api_error(e);
                }
                AsyncEvent::MyProfileLoaded(Ok(profile)) => {
                    self.my_profile_loading = false;
                    self.request_media_for_user(&profile.user);
                    self.request_media_for_posts(&profile.posts);
                    if let Some(v) = &mut self.viewer {
                        v.user = profile.user.clone();
                        v.email_enabled = profile.email_enabled;
                    }
                    self.my_profile = Some(profile);
                }
                AsyncEvent::MyProfileLoaded(Err(e)) => {
                    self.my_profile_loading = false;
                    self.handle_api_error(e);
                }
                AsyncEvent::UserProfileLoaded { username, result } => {
                    self.other_profile_loading = false;
                    match result {
                        Ok(profile) => {
                            if self.route == Route::UserProfile(username) {
                                self.request_media_for_user(&profile.profile_user);
                                self.request_media_for_posts(&profile.posts);
                                self.other_profile = Some(profile);
                            }
                        }
                        Err(e) => self.handle_api_error(e),
                    }
                }
                AsyncEvent::FollowersLoaded(Ok(data)) => {
                    self.social_list_loading = false;
                    for u in &data.followers {
                        self.request_media_for_user(u);
                    }
                    self.followers = Some(data);
                }
                AsyncEvent::FollowersLoaded(Err(e)) => {
                    self.social_list_loading = false;
                    self.handle_api_error(e);
                }
                AsyncEvent::FollowingLoaded(Ok(users)) => {
                    self.social_list_loading = false;
                    for u in &users {
                        self.request_media_for_user(u);
                    }
                    self.following = users;
                }
                AsyncEvent::FollowingLoaded(Err(e)) => {
                    self.social_list_loading = false;
                    self.handle_api_error(e);
                }
                AsyncEvent::ActivityLoaded(Ok(activity)) => {
                    self.activity_loading = false;
                    let unread_likes: Vec<String> = activity
                        .recent_likes
                        .iter()
                        .filter(|l| !l.read)
                        .map(|l| l.id.clone())
                        .collect();
                    let unread_follows: Vec<String> = activity
                        .recent_follows
                        .iter()
                        .filter(|f| !f.read)
                        .map(|f| f.id.clone())
                        .collect();
                    for r in &activity.pending_requests {
                        self.request_media_for_user(&r.user);
                    }
                    for f in &activity.recent_follows {
                        self.request_media_for_user(&f.user);
                    }
                    for l in &activity.recent_likes {
                        self.request_media_for_user(&l.user);
                        if let Some(first) = l.post.images.first() {
                            self.ensure_media(&first.key, true);
                        }
                    }
                    let pending_count = activity.pending_requests.len() as i64;
                    self.activity = Some(activity);
                    if !unread_likes.is_empty() || !unread_follows.is_empty() {
                        if let Some(v) = &mut self.viewer {
                            v.badge_count = pending_count;
                        }
                        self.spawn_job(move |client, _, _| {
                            let _ = client.mark_activity_read(unread_likes, unread_follows);
                        });
                    }
                }
                AsyncEvent::ActivityLoaded(Err(e)) => {
                    self.activity_loading = false;
                    self.handle_api_error(e);
                }
                AsyncEvent::SearchLoaded { seq, result } => {
                    if seq == self.search_seq {
                        self.search_loading = false;
                        match result {
                            Ok(users) => {
                                for u in &users {
                                    self.request_media_for_user(u);
                                }
                                self.search_results = users;
                            }
                            Err(e) => self.handle_api_error(e),
                        }
                    }
                }
                AsyncEvent::LikeReverted {
                    post_id,
                    liked,
                    error,
                } => {
                    for p in &mut self.feed {
                        if p.id == post_id {
                            p.liked = liked;
                        }
                    }
                    if let Some(p) = &mut self.detail_post
                        && p.id == post_id
                    {
                        p.liked = liked;
                    }
                    self.toast = Some(error);
                }
                AsyncEvent::ShareUpdated {
                    post_id,
                    share_token,
                    share_url,
                    error,
                } => {
                    self.share_busy = false;
                    if let Some(err) = error {
                        self.toast = Some(err);
                    } else {
                        self.set_post_share_token(&post_id, share_token);
                        if self.share_dialog_post_id.as_deref() == Some(post_id.as_str()) {
                            self.share_dialog_url = share_url;
                        }
                    }
                }
                AsyncEvent::PostDeleted { post_id, result } => {
                    self.delete_busy = false;
                    self.delete_dialog_post_id = None;
                    match result {
                        Ok(()) => {
                            self.remove_post_locally(&post_id);
                            self.toast = Some("Post deleted".into());
                            if self.route == Route::PostDetail(post_id) {
                                self.go_back();
                            }
                        }
                        Err(e) => self.handle_api_error(e),
                    }
                }
                AsyncEvent::PostCreated(Ok(_)) => {
                    self.create_uploading = false;
                    self.create_photos.clear();
                    self.create_caption = TextEdit::new("");
                    self.create_location = TextEdit::new("");
                    self.toast = Some("Post shared".into());
                    self.navigate_tab(Route::Feed);
                }
                AsyncEvent::PostCreated(Err(e)) => {
                    self.create_uploading = false;
                    self.create_error = Some(e.to_string());
                }
                AsyncEvent::AvatarUploaded(Ok(key)) => {
                    self.uploading_avatar = false;
                    self.ensure_media(&key, false);
                    if let Some(v) = &mut self.viewer {
                        v.user.image = Some(key.clone());
                    }
                    if let Some(mp) = &mut self.my_profile {
                        mp.user.image = Some(key);
                    }
                    self.toast = Some("Profile photo updated".into());
                }
                AsyncEvent::AvatarUploaded(Err(e)) => {
                    self.uploading_avatar = false;
                    self.toast = Some(e.to_string());
                }
                AsyncEvent::ProfileSaved(Ok(resp)) => {
                    self.saving_profile = false;
                    self.editing_profile = false;
                    if let Some(v) = &mut self.viewer {
                        v.user = resp.user.clone();
                    }
                    if let Some(mp) = &mut self.my_profile {
                        mp.user = resp.user;
                        mp.email_new_posts = resp.email_new_posts;
                    }
                    self.toast = Some("Profile saved".into());
                }
                AsyncEvent::ProfileSaved(Err(e)) => {
                    self.saving_profile = false;
                    self.toast = Some(e.to_string());
                }
                AsyncEvent::FollowUpdated {
                    user_id,
                    accepted,
                    error,
                } => {
                    self.follow_busy_ids.remove(&user_id);
                    if let Some(err) = error {
                        self.toast = Some(err);
                    } else {
                        self.apply_follow_state(&user_id, accepted);
                        if let Route::UserProfile(u) = self.route.clone() {
                            self.fetch_user_profile(u);
                        }
                    }
                }
                AsyncEvent::FollowRequestResponded { error } => {
                    self.activity_busy_id = None;
                    if let Some(err) = error {
                        self.toast = Some(err);
                    } else {
                        self.fetch_activity();
                        self.restore_session();
                    }
                }
                AsyncEvent::MediaLoaded { cache_key, bytes } => {
                    self.pending_media.remove(&cache_key);
                    if let Some(cache) = &self.images {
                        let img = cache.load(bytes);
                        self.loaded_media.insert(cache_key, img);
                    }
                }
                AsyncEvent::MediaFailed { cache_key } => {
                    self.pending_media.remove(&cache_key);
                    self.failed_media.insert(cache_key);
                }
            }
        }
        changed
    }

    fn handle_api_error(&mut self, err: ApiError) {
        if matches!(err, ApiError::Unauthorized) {
            self.sign_out();
            self.auth_error = Some("Your session expired. Please sign in again.".into());
        } else {
            self.toast = Some(err.to_string());
        }
    }

    fn find_post(&self, post_id: &str) -> Option<&types::PostView> {
        self.feed
            .iter()
            .find(|p| p.id == post_id)
            .or_else(|| self.detail_post.as_ref().filter(|p| p.id == post_id))
            .or_else(|| {
                self.my_profile
                    .as_ref()
                    .and_then(|mp| mp.posts.iter().find(|p| p.id == post_id))
            })
    }

    fn set_post_share_token(&mut self, post_id: &str, token: Option<String>) {
        for p in &mut self.feed {
            if p.id == post_id {
                p.share_token = token.clone();
            }
        }
        if let Some(p) = &mut self.detail_post
            && p.id == post_id
        {
            p.share_token = token.clone();
        }
        if let Some(mp) = &mut self.my_profile {
            for p in &mut mp.posts {
                if p.id == post_id {
                    p.share_token = token.clone();
                }
            }
        }
    }

    fn remove_post_locally(&mut self, post_id: &str) {
        self.feed.retain(|p| p.id != post_id);
        if self
            .detail_post
            .as_ref()
            .is_some_and(|p| p.id == post_id)
        {
            self.detail_post = None;
        }
        if let Some(mp) = &mut self.my_profile {
            let before = mp.posts.len();
            mp.posts.retain(|p| p.id != post_id);
            if mp.posts.len() < before {
                mp.post_count = (mp.post_count - 1).max(0);
            }
        }
    }

    fn apply_follow_state(&mut self, user_id: &str, accepted: Option<bool>) {
        if let Some(op) = &mut self.other_profile
            && op.profile_user.id == user_id
        {
            op.follow = types::FollowState(accepted.map(|a| types::FollowStateInner { accepted: a }));
            op.can_view_posts =
                op.is_own_profile || op.profile_user.is_public || accepted == Some(true);
        }
        if let Some(act) = &mut self.activity {
            act.following_ids.retain(|id| id != user_id);
            act.pending_following_ids.retain(|id| id != user_id);
            match accepted {
                Some(true) => act.following_ids.push(user_id.to_string()),
                Some(false) => act.pending_following_ids.push(user_id.to_string()),
                None => {}
            }
        }
        if let Some(fol) = &mut self.followers {
            fol.following_ids.retain(|id| id != user_id);
            fol.pending_following_ids.retain(|id| id != user_id);
            match accepted {
                Some(true) => fol.following_ids.push(user_id.to_string()),
                Some(false) => fol.pending_following_ids.push(user_id.to_string()),
                None => {}
            }
        }
        if accepted.is_none() {
            self.following.retain(|u| u.id != user_id);
        }
    }
}
