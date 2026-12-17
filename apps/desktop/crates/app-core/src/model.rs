use chrono::{DateTime, Local, Utc};
use serde::{Deserialize, Serialize};

pub const DEFAULT_BASE_URL: &str = "https://nagi.social";
pub const MAX_IMAGE_BYTES: u64 = 15 * 1024 * 1024;
pub const MAX_POST_IMAGES: usize = 10;

pub struct Limits {
    pub name: usize,
    pub bio: usize,
    pub caption: usize,
    pub location: usize,
    pub search: usize,
}

pub const LIMITS: Limits = Limits {
    name: 50,
    bio: 300,
    caption: 2200,
    location: 100,
    search: 50,
};

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ThemeMode {
    #[default]
    System,
    Light,
    Dark,
}

impl ThemeMode {
    pub fn next(self) -> Self {
        match self {
            Self::System => Self::Light,
            Self::Light => Self::Dark,
            Self::Dark => Self::System,
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            Self::System => "System",
            Self::Light => "Light",
            Self::Dark => "Dark",
        }
    }

    pub fn is_dark(self, system_dark: bool) -> bool {
        match self {
            Self::System => system_dark,
            Self::Light => false,
            Self::Dark => true,
        }
    }
}

pub fn normalize_base_url(input: &str) -> String {
    let trimmed = input.trim().trim_end_matches('/');
    if trimmed.is_empty() {
        return DEFAULT_BASE_URL.to_string();
    }
    if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        trimmed.to_string()
    } else {
        format!("https://{trimmed}")
    }
}

pub fn media_url(base_url: &str, key: &str, thumb: bool) -> String {
    let base = normalize_base_url(base_url);
    if thumb {
        format!("{base}/media/{key}-thumb")
    } else {
        format!("{base}/media/{key}")
    }
}

pub fn display_name(name: &str, username: &str) -> String {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        username.to_string()
    } else {
        trimmed.to_string()
    }
}

pub fn initials_for(name: &str, username: &str) -> String {
    let source = if name.trim().is_empty() {
        username.trim()
    } else {
        name.trim()
    };
    let mut chars = source
        .split_whitespace()
        .filter_map(|part| part.chars().next());
    match (chars.next(), chars.next()) {
        (Some(a), Some(b)) => format!("{}{}", a.to_uppercase(), b.to_uppercase()),
        (Some(a), None) => a.to_uppercase().to_string(),
        _ => "?".to_string(),
    }
}

pub fn format_long_date(iso: &str) -> String {
    if let Ok(dt) = DateTime::parse_from_rfc3339(iso) {
        let local: DateTime<Local> = dt.with_timezone(&Local);
        return local.format("%B %-d, %Y").to_string();
    }
    if let Ok(dt) = iso.parse::<DateTime<Utc>>() {
        let local: DateTime<Local> = dt.with_timezone(&Local);
        return local.format("%B %-d, %Y").to_string();
    }
    iso.to_string()
}

pub fn format_short_date(iso: &str) -> String {
    if let Ok(dt) = DateTime::parse_from_rfc3339(iso) {
        let local: DateTime<Local> = dt.with_timezone(&Local);
        return local.format("%b %-d").to_string();
    }
    iso.to_string()
}

pub fn validate_username(value: &str) -> Result<(), &'static str> {
    if value.is_empty() {
        return Err("Username is required");
    }
    if value.len() < 3 {
        return Err("Username must be at least 3 characters");
    }
    if value.len() > 20 {
        return Err("Username must be at most 20 characters");
    }
    if !value
        .bytes()
        .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'_')
    {
        return Err("Username can only contain lowercase letters, numbers, and underscores");
    }
    Ok(())
}

pub fn validate_sign_up(
    username: &str,
    email: &str,
    password: &str,
    confirm: &str,
) -> Result<(), &'static str> {
    validate_username(username)?;
    let email = email.trim();
    if email.is_empty() || !email.contains('@') || !email.contains('.') {
        return Err("Enter a valid email address");
    }
    if password.len() < 8 {
        return Err("Password must be at least 8 characters");
    }
    if password != confirm {
        return Err("Passwords do not match");
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_server_urls() {
        assert_eq!(normalize_base_url(""), DEFAULT_BASE_URL);
        assert_eq!(normalize_base_url("https://nagi.social/"), "https://nagi.social");
        assert_eq!(normalize_base_url("nagi.social/"), "https://nagi.social");
        assert_eq!(
            normalize_base_url("http://localhost:3017/"),
            "http://localhost:3017"
        );
    }

    #[test]
    fn builds_media_urls() {
        assert_eq!(
            media_url("https://nagi.social/", "abc123", false),
            "https://nagi.social/media/abc123"
        );
        assert_eq!(
            media_url("https://nagi.social", "abc123", true),
            "https://nagi.social/media/abc123-thumb"
        );
    }

    #[test]
    fn validates_usernames_and_signup() {
        assert!(validate_username("mikkel_99").is_ok());
        assert!(validate_username("ab").is_err());
        assert!(validate_username("Alice").is_err());
        assert!(validate_username("alice-b").is_err());
        assert!(validate_sign_up("mikkel", "m@example.com", "12345678", "12345678").is_ok());
        assert!(validate_sign_up("mikkel", "m@example.com", "12345678", "different").is_err());
    }

    #[test]
    fn computes_initials_and_display_name() {
        assert_eq!(display_name("Astrid Lind", "astrid"), "Astrid Lind");
        assert_eq!(display_name("   ", "astrid"), "astrid");
        assert_eq!(initials_for("Astrid Lind", "astrid"), "AL");
        assert_eq!(initials_for("", "mikkel"), "M");
    }
}
