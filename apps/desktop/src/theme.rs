use rune::{Color, Icon};
use rune_kit::{ButtonSkin, ButtonVariant, Kit, PaletteFocus, PaletteSeed};

pub const NAGI_LOGO_SVG: &[u8] = include_bytes!("../assets/nagi-icon.svg");

pub struct NagiTheme {
    pub kit: Kit,
    pub dark: bool,
    pub accent: Color,
    pub accent_soft: Color,
    pub heart: Color,
    pub photo_mat: Color,
    pub overlay_bg: Color,
    pub card_bg: Color,
    pub card_border: Color,
    pub subtle_text: Color,
}

impl NagiTheme {
    pub fn build(dark: bool) -> Self {
        let (bg, fg, accent) = if dark {
            (
                Color::srgb(0x0E1317),
                Color::srgb(0xEDF2F5),
                Color::srgb(0x2DA9C8),
            )
        } else {
            (
                Color::srgb(0xF8FAFB),
                Color::srgb(0x131B20),
                Color::srgb(0x0E8EAE),
            )
        };

        let mut kit = Kit::from_palette_focus(
            PaletteSeed { bg, fg, accent },
            PaletteFocus::Accent,
        );
        kit.radius.md = 10.0;
        kit.radius.lg = 14.0;

        let heart = if dark {
            Color::srgb(0xF25F63)
        } else {
            Color::srgb(0xE5484D)
        };

        let photo_mat = if dark {
            Color::srgb(0x090D10)
        } else {
            Color::srgb(0xEEF3F5)
        };

        let card_bg = if dark {
            Color::srgb(0x151C21)
        } else {
            Color::WHITE
        };

        let card_border = if dark {
            Color::srgb(0x232F37)
        } else {
            Color::srgb(0xE2E9ED)
        };

        let subtle_text = if dark {
            Color::srgb(0x8A9CA7)
        } else {
            Color::srgb(0x5B6B75)
        };

        Self {
            kit,
            dark,
            accent,
            accent_soft: accent.alpha(if dark { 0.18 } else { 0.12 }),
            heart,
            photo_mat,
            overlay_bg: Color::srgba_u8(15, 23, 28, 174),
            card_bg,
            card_border,
            subtle_text,
        }
    }

    pub fn primary_skin(&self) -> ButtonSkin {
        let fill = if self.dark {
            Color::srgb(0x168AA8)
        } else {
            self.accent
        };
        ButtonSkin::for_variant(&self.kit, ButtonVariant::Contrast)
            .fill(fill)
            .ink(Color::WHITE)
            .icon(Color::WHITE)
    }
}

pub static ICON_HOME: Icon = Icon {
    name: "nagi-home",
    view: 20.0,
    body: r#"<path d="M3.5 9.2L10 3.8L16.5 9.2V16.2H12.2V11.8H7.8V16.2H3.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" fill="none"/>"#,
};

pub static ICON_SEARCH: Icon = Icon {
    name: "nagi-search",
    view: 20.0,
    body: r#"<circle cx="9" cy="9" r="5" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M12.8 12.8L16.5 16.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>"#,
};

pub static ICON_PLUS: Icon = Icon {
    name: "nagi-plus",
    view: 20.0,
    body: r#"<rect x="3.5" y="3.5" width="13" height="13" rx="3" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M10 6.8V13.2M6.8 10H13.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>"#,
};

pub static ICON_BELL: Icon = Icon {
    name: "nagi-bell",
    view: 20.0,
    body: r#"<path d="M5.5 13.5H14.5L13.5 11.8V8.5C13.5 6.4 12 4.8 10 4.8C8 4.8 6.5 6.4 6.5 8.5V11.8L5.5 13.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" fill="none"/><path d="M8.5 15.2C8.8 16 9.3 16.4 10 16.4C10.7 16.4 11.2 16 11.5 15.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/>"#,
};

pub static ICON_USER: Icon = Icon {
    name: "nagi-user",
    view: 20.0,
    body: r#"<circle cx="10" cy="7.2" r="3" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M4.5 16.2C5.2 13.4 7.3 12 10 12C12.7 12 14.8 13.4 15.5 16.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/>"#,
};

pub static ICON_HEART: Icon = Icon {
    name: "nagi-heart",
    view: 20.0,
    body: r#"<path d="M10 16.5C10 16.5 3.5 12.4 3.5 7.6C3.5 5.4 5.2 3.8 7.2 3.8C8.4 3.8 9.4 4.4 10 5.3C10.6 4.4 11.6 3.8 12.8 3.8C14.8 3.8 16.5 5.4 16.5 7.6C16.5 12.4 10 16.5 10 16.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" fill="none"/>"#,
};

pub static ICON_HEART_FILLED: Icon = Icon {
    name: "nagi-heart-filled",
    view: 20.0,
    body: r#"<path d="M10 16.5C10 16.5 3.5 12.4 3.5 7.6C3.5 5.4 5.2 3.8 7.2 3.8C8.4 3.8 9.4 4.4 10 5.3C10.6 4.4 11.6 3.8 12.8 3.8C14.8 3.8 16.5 5.4 16.5 7.6C16.5 12.4 10 16.5 10 16.5Z" fill="currentColor"/>"#,
};

pub static ICON_SHARE: Icon = Icon {
    name: "nagi-share",
    view: 20.0,
    body: r#"<path d="M10 12.5V3.8M10 3.8L6.8 7M10 3.8L13.2 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M4.5 11.5V15.2C4.5 15.8 5 16.2 5.6 16.2H14.4C15 16.2 15.5 15.8 15.5 15.2V11.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/>"#,
};

pub static ICON_TRASH: Icon = Icon {
    name: "nagi-trash",
    view: 20.0,
    body: r#"<path d="M4.5 6H15.5M7.5 6V4.5H12.5V6M6 6L6.8 15.8H13.2L14 6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>"#,
};

pub static ICON_CHEVRON_LEFT: Icon = Icon {
    name: "nagi-chevron-left",
    view: 20.0,
    body: r#"<path d="M12.2 5L7.2 10L12.2 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>"#,
};

pub static ICON_CHEVRON_RIGHT: Icon = Icon {
    name: "nagi-chevron-right",
    view: 20.0,
    body: r#"<path d="M7.8 5L12.8 10L7.8 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>"#,
};

pub static ICON_ARROW_LEFT: Icon = Icon {
    name: "nagi-arrow-left",
    view: 20.0,
    body: r#"<path d="M15.5 10H4.8M4.8 10L9.2 5.6M4.8 10L9.2 14.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>"#,
};

pub static ICON_REFRESH: Icon = Icon {
    name: "nagi-refresh",
    view: 20.0,
    body: r#"<path d="M15.5 10A5.5 5.5 0 1 1 13.8 6M15.5 4.2V6.8H12.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>"#,
};

pub static ICON_LOG_OUT: Icon = Icon {
    name: "nagi-log-out",
    view: 20.0,
    body: r#"<path d="M8.5 4.2H5.2C4.6 4.2 4.2 4.6 4.2 5.2V14.8C4.2 15.4 4.6 15.8 5.2 15.8H8.5M12.2 6.8L15.8 10L12.2 13.2M15.4 10H8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>"#,
};

pub static ICON_LOCK: Icon = Icon {
    name: "nagi-lock",
    view: 20.0,
    body: r#"<rect x="4.5" y="9" width="11" height="7.5" rx="2" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M7 9V6.8C7 5.1 8.3 3.8 10 3.8C11.7 3.8 13 5.1 13 6.8V9" stroke="currentColor" stroke-width="1.5" fill="none"/>"#,
};

pub static ICON_SUN_MOON: Icon = Icon {
    name: "nagi-theme",
    view: 20.0,
    body: r#"<circle cx="10" cy="10" r="5.5" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M10 4.5A5.5 5.5 0 0 1 10 15.5Z" fill="currentColor"/>"#,
};

pub static ICON_IMAGE_PLUS: Icon = Icon {
    name: "nagi-image-plus",
    view: 20.0,
    body: r#"<rect x="3.5" y="4.5" width="13" height="11" rx="2" stroke="currentColor" stroke-width="1.5" fill="none"/><circle cx="7.5" cy="8.2" r="1.2" fill="currentColor"/><path d="M4 13.5L7.8 10.2L10.8 12.8L13.2 10.8L16 13.5" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" fill="none"/>"#,
};

pub static ICON_X: Icon = Icon {
    name: "nagi-x",
    view: 20.0,
    body: r#"<path d="M5.5 5.5L14.5 14.5M14.5 5.5L5.5 14.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>"#,
};

pub static ICON_GRID: Icon = Icon {
    name: "nagi-grid",
    view: 20.0,
    body: r#"<rect x="3.8" y="3.8" width="5" height="5" rx="1" stroke="currentColor" stroke-width="1.4" fill="none"/><rect x="11.2" y="3.8" width="5" height="5" rx="1" stroke="currentColor" stroke-width="1.4" fill="none"/><rect x="3.8" y="11.2" width="5" height="5" rx="1" stroke="currentColor" stroke-width="1.4" fill="none"/><rect x="11.2" y="11.2" width="5" height="5" rx="1" stroke="currentColor" stroke-width="1.4" fill="none"/>"#,
};

pub static ICON_STREAM: Icon = Icon {
    name: "nagi-stream",
    view: 20.0,
    body: r#"<rect x="4" y="4" width="12" height="5" rx="1.2" stroke="currentColor" stroke-width="1.4" fill="none"/><rect x="4" y="11" width="12" height="5" rx="1.2" stroke="currentColor" stroke-width="1.4" fill="none"/>"#,
};
