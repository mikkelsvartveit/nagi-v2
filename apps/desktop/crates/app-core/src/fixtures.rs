use std::collections::HashMap;
use std::sync::Arc;

use crate::api::types;

/// Rich offline fixtures for headless `--scene` snapshots and integration tests.
pub struct DemoWorld {
    pub viewer: types::ViewerResponse,
    pub feed: Vec<types::PostView>,
    pub activity: types::ActivityResponse,
    pub my_profile: types::MyProfileResponse,
    pub other_profile: types::UserProfileResponse,
    pub search_results: Vec<types::UserSummary>,
    pub media: HashMap<String, Arc<[u8]>>,
}

pub fn demo_world() -> DemoWorld {
    let mikkel = types::UserSummary {
        id: "u_mikkel".into(),
        username: "mikkel".into(),
        name: "Mikkel Svartveit".into(),
        image: Some("demo_avatar_mikkel".into()),
        is_public: false,
        bio: "Fjords, morning coffee, and 35mm walks around Oslo.".into(),
    };
    let astrid = types::UserSummary {
        id: "u_astrid".into(),
        username: "astrid".into(),
        name: "Astrid Lind".into(),
        image: Some("demo_avatar_astrid".into()),
        is_public: true,
        bio: "Northern light and coastal ferries.".into(),
    };
    let soren = types::UserSummary {
        id: "u_soren".into(),
        username: "soren".into(),
        name: "Soren Holm".into(),
        image: Some("demo_avatar_soren".into()),
        is_public: false,
        bio: "Architecture & quiet streets.".into(),
    };
    let hana = types::UserSummary {
        id: "u_hana".into(),
        username: "hana".into(),
        name: "Hana Sato".into(),
        image: None,
        is_public: true,
        bio: "Film photography between rainstorms.".into(),
    };

    let post_fjord = types::PostView {
        id: "post_fjord".into(),
        images: vec![
            types::PostImage {
                key: "demo_photo_fjord".into(),
                width: 960,
                height: 720,
            },
            types::PostImage {
                key: "demo_photo_dusk".into(),
                width: 960,
                height: 720,
            },
            types::PostImage {
                key: "demo_photo_pine".into(),
                width: 960,
                height: 720,
            },
        ],
        caption: "Still water before the morning ferry cut across the sound. Barely a ripple on the harbor.".into(),
        location: "Reine, Lofoten".into(),
        created_at: "2026-12-14T08:30:00.000Z".into(),
        user: astrid.clone(),
        liked: true,
        share_token: None,
    };

    let post_oslo = types::PostView {
        id: "post_oslo".into(),
        images: vec![types::PostImage {
            key: "demo_photo_dusk".into(),
            width: 960,
            height: 720,
        }],
        caption: "Blue hour reflections along Akerselva after the rain cleared.".into(),
        location: "Oslo, Norway".into(),
        created_at: "2026-12-12T16:45:00.000Z".into(),
        user: mikkel.clone(),
        liked: false,
        share_token: Some("AbCd1234EfGh5678".into()),
    };

    let post_cabin = types::PostView {
        id: "post_cabin".into(),
        images: vec![types::PostImage {
            key: "demo_photo_pine".into(),
            width: 960,
            height: 720,
        }],
        caption: "Cedar smoke and low winter sun through the pines.".into(),
        location: "Nordmarka".into(),
        created_at: "2026-12-09T14:15:00.000Z".into(),
        user: mikkel.clone(),
        liked: true,
        share_token: None,
    };

    let mut media = HashMap::new();
    media.insert(
        "demo_photo_fjord".into(),
        Arc::from(encode_scenic_svg(SceneKind::Fjord).into_bytes()),
    );
    media.insert(
        "demo_photo_dusk".into(),
        Arc::from(encode_scenic_svg(SceneKind::DuskHarbor).into_bytes()),
    );
    media.insert(
        "demo_photo_pine".into(),
        Arc::from(encode_scenic_svg(SceneKind::WinterPine).into_bytes()),
    );
    media.insert(
        "demo_avatar_mikkel".into(),
        Arc::from(encode_avatar_svg("#0B7FA3", "#3FC0DC", "M").into_bytes()),
    );
    media.insert(
        "demo_avatar_astrid".into(),
        Arc::from(encode_avatar_svg("#2B6E8C", "#88C7D6", "A").into_bytes()),
    );
    media.insert(
        "demo_avatar_soren".into(),
        Arc::from(encode_avatar_svg("#495A66", "#9DB2BF", "S").into_bytes()),
    );

    let activity = types::ActivityResponse {
        pending_requests: vec![types::ActivityFollowItem {
            id: "req_1".into(),
            read: false,
            created_at: "2026-12-16T11:20:00.000Z".into(),
            user: soren.clone(),
        }],
        recent_follows: vec![types::ActivityFollowItem {
            id: "fol_1".into(),
            read: false,
            created_at: "2026-12-15T18:05:00.000Z".into(),
            user: hana.clone(),
        }],
        recent_likes: vec![types::ActivityLikeItem {
            id: "like_1".into(),
            read: true,
            created_at: "2026-12-15T09:12:00.000Z".into(),
            user: astrid.clone(),
            post: types::ActivityLikePost {
                id: post_oslo.id.clone(),
                images: post_oslo.images.clone(),
            },
        }],
        following_ids: vec![astrid.id.clone()],
        pending_following_ids: vec![],
    };

    let my_profile = types::MyProfileResponse {
        user: mikkel.clone(),
        email_new_posts: true,
        email_enabled: true,
        post_count: 2,
        followers_count: 14,
        following_count: 11,
        posts: vec![post_oslo.clone(), post_cabin.clone()],
    };

    let other_profile = types::UserProfileResponse {
        profile_user: astrid.clone(),
        is_own_profile: false,
        follow: types::FollowState(Some(types::FollowStateInner { accepted: true })),
        can_view_posts: true,
        post_count: 1,
        posts: vec![post_fjord.clone()],
    };

    DemoWorld {
        viewer: types::ViewerResponse {
            user: mikkel,
            badge_count: 2,
            email_enabled: true,
        },
        feed: vec![post_fjord, post_oslo, post_cabin],
        activity,
        my_profile,
        other_profile,
        search_results: vec![astrid, soren, hana],
        media,
    }
}

enum SceneKind {
    Fjord,
    DuskHarbor,
    WinterPine,
}

fn encode_scenic_svg(kind: SceneKind) -> String {
    match kind {
        SceneKind::Fjord => r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 720" width="960" height="720">
  <defs>
    <linearGradient id="s" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#8FC5D6"/>
      <stop offset="52%" stop-color="#DAEBF0"/>
      <stop offset="53%" stop-color="#558CA0"/>
      <stop offset="100%" stop-color="#1E4A5C"/>
    </linearGradient>
  </defs>
  <rect width="960" height="720" fill="url(#s)"/>
  <circle cx="720" cy="170" r="54" fill="#FFFDF7" opacity="0.85"/>
  <path d="M0 390 L180 230 L340 315 L530 165 L710 295 L860 220 L960 300 L960 400 L0 400 Z" fill="#2B4B5B"/>
  <path d="M0 400 L140 310 L290 365 L490 255 L690 365 L960 285 L960 410 L0 410 Z" fill="#1D3744"/>
  <path d="M0 400 L140 490 L290 435 L490 545 L690 435 L960 515 L960 400 Z" fill="#18323F" opacity="0.35"/>
  <rect x="0" y="405" width="960" height="2" fill="#E9F5F9" opacity="0.5"/>
  <rect x="200" y="470" width="210" height="3" rx="1.5" fill="#CFE7EF" opacity="0.35"/>
  <rect x="520" y="535" width="260" height="3" rx="1.5" fill="#CFE7EF" opacity="0.28"/>
  <rect x="110" y="605" width="180" height="3" rx="1.5" fill="#CFE7EF" opacity="0.22"/>
</svg>"##
            .to_string(),
        SceneKind::DuskHarbor => r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 720" width="960" height="720">
  <defs>
    <linearGradient id="d" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1B3247"/>
      <stop offset="48%" stop-color="#4B748F"/>
      <stop offset="58%" stop-color="#D9A882"/>
      <stop offset="60%" stop-color="#223E54"/>
      <stop offset="100%" stop-color="#10202D"/>
    </linearGradient>
  </defs>
  <rect width="960" height="720" fill="url(#d)"/>
  <path d="M0 430 L0 365 L95 365 L95 330 L170 330 L170 370 L280 370 L280 315 L360 315 L360 380 L590 380 L640 340 L760 340 L800 375 L960 375 L960 430 Z" fill="#152736"/>
  <rect x="120" y="348" width="14" height="18" fill="#F5D399" opacity="0.9"/>
  <rect x="305" y="335" width="12" height="16" fill="#F5D399" opacity="0.85"/>
  <rect x="328" y="335" width="12" height="16" fill="#F5D399" opacity="0.85"/>
  <rect x="665" y="355" width="18" height="16" fill="#F5D399" opacity="0.8"/>
  <rect x="120" y="455" width="14" height="70" rx="4" fill="#F5D399" opacity="0.25"/>
  <rect x="312" y="460" width="24" height="90" rx="6" fill="#F5D399" opacity="0.22"/>
  <rect x="665" y="450" width="18" height="60" rx="4" fill="#F5D399" opacity="0.2"/>
</svg>"##
            .to_string(),
        SceneKind::WinterPine => r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 720" width="960" height="720">
  <defs>
    <linearGradient id="w" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#DCE8EC"/>
      <stop offset="55%" stop-color="#C2D5DC"/>
      <stop offset="100%" stop-color="#7B9AA6"/>
    </linearGradient>
  </defs>
  <rect width="960" height="720" fill="url(#w)"/>
  <circle cx="240" cy="180" r="64" fill="#FFF8E8" opacity="0.9"/>
  <path d="M0 540 Q260 490 520 530 T960 510 L960 720 L0 720 Z" fill="#EDF3F5"/>
  <polygon points="180,550 240,260 300,550" fill="#234147"/>
  <polygon points="360,575 435,215 510,575" fill="#1B3439"/>
  <polygon points="560,560 620,290 680,560" fill="#2C4E55"/>
  <polygon points="730,585 815,245 900,585" fill="#1A3136"/>
</svg>"##
            .to_string(),
    }
}

fn encode_avatar_svg(top: &str, bottom: &str, letter: &str) -> String {
    format!(
        r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="{top}"/>
      <stop offset="100%" stop-color="{bottom}"/>
    </linearGradient>
  </defs>
  <rect width="120" height="120" rx="60" fill="url(#g)"/>
  <text x="60" y="75" text-anchor="middle" font-family="sans-serif" font-size="48" font-weight="600" fill="#FFFFFF">{letter}</text>
</svg>"##
    )
}
