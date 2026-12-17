use std::collections::HashMap;
use std::path::Path;
use std::sync::{Arc, Mutex, OnceLock};

use reqwest::header::{AUTHORIZATION, HeaderMap, HeaderValue};
use reqwest::multipart::{Form, Part};
use serde::Deserialize;
use thiserror::Error;

use crate::api::{Client as GeneratedClient, types};
use crate::model::{MAX_IMAGE_BYTES, MAX_POST_IMAGES, media_url, normalize_base_url};

static RUNTIME: OnceLock<tokio::runtime::Runtime> = OnceLock::new();

fn runtime() -> &'static tokio::runtime::Runtime {
    RUNTIME.get_or_init(|| {
        tokio::runtime::Builder::new_multi_thread()
            .worker_threads(2)
            .enable_all()
            .build()
            .expect("tokio runtime")
    })
}

#[derive(Debug, Error, Clone)]
pub enum ApiError {
    #[error("{0}")]
    Message(String),
    #[error("Your session expired. Sign in again.")]
    Unauthorized,
    #[error("Network error: {0}")]
    Network(String),
}

#[derive(Deserialize)]
struct ErrorPayload {
    error: Option<String>,
}

fn map_progenitor_error(err: progenitor_client::Error<types::ErrorResponse>) -> ApiError {
    match err {
        progenitor_client::Error::ErrorResponse(resp) => {
            if resp.status().as_u16() == 401 {
                let msg = resp.into_inner().error;
                if msg.is_empty() || msg == "You must be signed in" {
                    return ApiError::Unauthorized;
                }
                return ApiError::Message(msg);
            }
            ApiError::Message(resp.into_inner().error)
        }
        progenitor_client::Error::UnexpectedResponse(resp) => {
            if resp.status().as_u16() == 401 {
                return ApiError::Unauthorized;
            }
            ApiError::Message(format!("Server returned HTTP {}", resp.status().as_u16()))
        }
        progenitor_client::Error::CommunicationError(e) => ApiError::Network(e.to_string()),
        other => ApiError::Message(other.to_string()),
    }
}

#[derive(Clone)]
pub struct NagiClient {
    base_url: String,
    token: Option<String>,
    http: reqwest::Client,
    media_cache: Arc<Mutex<HashMap<String, Arc<[u8]>>>>,
}

impl NagiClient {
    pub fn new(base_url: impl AsRef<str>, token: Option<String>) -> Self {
        let base_url = normalize_base_url(base_url.as_ref());
        let http = build_http_client(token.as_deref());
        Self {
            base_url,
            token,
            http,
            media_cache: Arc::new(Mutex::new(HashMap::new())),
        }
    }

    pub fn base_url(&self) -> &str {
        &self.base_url
    }

    pub fn token(&self) -> Option<&str> {
        self.token.as_deref()
    }

    pub fn with_token(&self, token: Option<String>) -> Self {
        Self {
            base_url: self.base_url.clone(),
            http: build_http_client(token.as_deref()),
            token,
            media_cache: Arc::clone(&self.media_cache),
        }
    }

    pub fn with_base_url(&self, base_url: impl AsRef<str>) -> Self {
        let base_url = normalize_base_url(base_url.as_ref());
        Self {
            base_url,
            token: self.token.clone(),
            http: build_http_client(self.token.as_deref()),
            media_cache: Arc::clone(&self.media_cache),
        }
    }

    fn generated(&self) -> GeneratedClient {
        GeneratedClient::new_with_client(&self.base_url, self.http.clone())
    }

    pub fn sign_in(
        &self,
        email: &str,
        password: &str,
    ) -> Result<types::AuthSessionResponse, ApiError> {
        let client = self.generated();
        let body = types::SignInRequest {
            email: email.trim().to_string(),
            password: password.to_string(),
        };
        runtime().block_on(async move {
            client
                .sign_in(&body)
                .await
                .map(|r| r.into_inner())
                .map_err(map_progenitor_error)
        })
    }

    pub fn sign_up(
        &self,
        username: &str,
        name: &str,
        email: &str,
        password: &str,
    ) -> Result<types::AuthSessionResponse, ApiError> {
        let client = self.generated();
        let body = types::SignUpRequest {
            username: username.trim().to_string(),
            name: name.trim().to_string(),
            email: email.trim().to_string(),
            password: password.to_string(),
        };
        runtime().block_on(async move {
            client
                .sign_up(&body)
                .await
                .map(|r| r.into_inner())
                .map_err(map_progenitor_error)
        })
    }

    pub fn sign_out(&self) -> Result<(), ApiError> {
        let client = self.generated();
        runtime().block_on(async move {
            let _ = client.sign_out().await;
            Ok(())
        })
    }

    pub fn get_viewer(&self) -> Result<types::ViewerResponse, ApiError> {
        let client = self.generated();
        runtime().block_on(async move {
            client
                .get_viewer()
                .await
                .map(|r| r.into_inner())
                .map_err(map_progenitor_error)
        })
    }

    pub fn list_feed(&self) -> Result<Vec<types::PostView>, ApiError> {
        let client = self.generated();
        runtime().block_on(async move {
            client
                .list_feed()
                .await
                .map(|r| r.into_inner().posts)
                .map_err(map_progenitor_error)
        })
    }

    pub fn get_post(&self, id: &str) -> Result<types::PostView, ApiError> {
        let client = self.generated();
        let id = id.to_string();
        runtime().block_on(async move {
            client
                .get_post(&id)
                .await
                .map(|r| r.into_inner())
                .map_err(map_progenitor_error)
        })
    }

    pub fn set_post_like(&self, post_id: &str, liked: bool) -> Result<bool, ApiError> {
        let client = self.generated();
        let post_id = post_id.to_string();
        let body = types::SetLikeRequest { liked };
        runtime().block_on(async move {
            client
                .set_post_like(&post_id, &body)
                .await
                .map(|r| r.into_inner().liked)
                .map_err(map_progenitor_error)
        })
    }

    pub fn delete_post(&self, post_id: &str) -> Result<(), ApiError> {
        let client = self.generated();
        let post_id = post_id.to_string();
        runtime().block_on(async move {
            client
                .delete_post(&post_id)
                .await
                .map(|_| ())
                .map_err(map_progenitor_error)
        })
    }

    pub fn enable_post_sharing(
        &self,
        post_id: &str,
    ) -> Result<types::SharePostResponse, ApiError> {
        let client = self.generated();
        let post_id = post_id.to_string();
        runtime().block_on(async move {
            client
                .enable_post_sharing(&post_id)
                .await
                .map(|r| r.into_inner())
                .map_err(map_progenitor_error)
        })
    }

    pub fn disable_post_sharing(&self, post_id: &str) -> Result<(), ApiError> {
        let client = self.generated();
        let post_id = post_id.to_string();
        runtime().block_on(async move {
            client
                .disable_post_sharing(&post_id)
                .await
                .map(|_| ())
                .map_err(map_progenitor_error)
        })
    }

    pub fn get_my_profile(&self) -> Result<types::MyProfileResponse, ApiError> {
        let client = self.generated();
        runtime().block_on(async move {
            client
                .get_my_profile()
                .await
                .map(|r| r.into_inner())
                .map_err(map_progenitor_error)
        })
    }

    pub fn update_profile(
        &self,
        body: types::UpdateProfileRequest,
    ) -> Result<types::UpdateProfileResponse, ApiError> {
        let client = self.generated();
        runtime().block_on(async move {
            client
                .update_profile(&body)
                .await
                .map(|r| r.into_inner())
                .map_err(map_progenitor_error)
        })
    }

    pub fn list_followers(&self) -> Result<types::FollowersResponse, ApiError> {
        let client = self.generated();
        runtime().block_on(async move {
            client
                .list_followers()
                .await
                .map(|r| r.into_inner())
                .map_err(map_progenitor_error)
        })
    }

    pub fn list_following(&self) -> Result<Vec<types::UserSummary>, ApiError> {
        let client = self.generated();
        runtime().block_on(async move {
            client
                .list_following()
                .await
                .map(|r| r.into_inner().following)
                .map_err(map_progenitor_error)
        })
    }

    pub fn search_users(&self, query: &str) -> Result<Vec<types::UserSummary>, ApiError> {
        let client = self.generated();
        let q = query.trim().to_string();
        if q.is_empty() {
            return Ok(Vec::new());
        }
        runtime().block_on(async move {
            client
                .search_users(Some(&q))
                .await
                .map(|r| r.into_inner().users)
                .map_err(map_progenitor_error)
        })
    }

    pub fn get_user_profile(&self, username: &str) -> Result<types::UserProfileResponse, ApiError> {
        let client = self.generated();
        let username = username.to_string();
        runtime().block_on(async move {
            client
                .get_user_profile(&username)
                .await
                .map(|r| r.into_inner())
                .map_err(map_progenitor_error)
        })
    }

    pub fn follow_user(&self, user_id: &str) -> Result<bool, ApiError> {
        let client = self.generated();
        let user_id = user_id.to_string();
        runtime().block_on(async move {
            client
                .follow_user(&user_id)
                .await
                .map(|r| r.into_inner().0.map(|f| f.accepted).unwrap_or(false))
                .map_err(map_progenitor_error)
        })
    }

    pub fn unfollow_user(&self, user_id: &str) -> Result<(), ApiError> {
        let client = self.generated();
        let user_id = user_id.to_string();
        runtime().block_on(async move {
            client
                .unfollow_user(&user_id)
                .await
                .map(|_| ())
                .map_err(map_progenitor_error)
        })
    }

    pub fn get_activity(&self) -> Result<types::ActivityResponse, ApiError> {
        let client = self.generated();
        runtime().block_on(async move {
            client
                .get_activity()
                .await
                .map(|r| r.into_inner())
                .map_err(map_progenitor_error)
        })
    }

    pub fn mark_activity_read(
        &self,
        like_ids: Vec<String>,
        follow_ids: Vec<String>,
    ) -> Result<(), ApiError> {
        if like_ids.is_empty() && follow_ids.is_empty() {
            return Ok(());
        }
        let client = self.generated();
        let body = types::MarkActivityReadRequest {
            like_ids,
            follow_ids,
        };
        runtime().block_on(async move {
            client
                .mark_activity_read(&body)
                .await
                .map(|_| ())
                .map_err(map_progenitor_error)
        })
    }

    pub fn accept_follow_request(&self, follow_id: &str) -> Result<(), ApiError> {
        let client = self.generated();
        let follow_id = follow_id.to_string();
        runtime().block_on(async move {
            client
                .accept_follow_request(&follow_id)
                .await
                .map(|_| ())
                .map_err(map_progenitor_error)
        })
    }

    pub fn decline_follow_request(&self, follow_id: &str) -> Result<(), ApiError> {
        let client = self.generated();
        let follow_id = follow_id.to_string();
        runtime().block_on(async move {
            client
                .decline_follow_request(&follow_id)
                .await
                .map(|_| ())
                .map_err(map_progenitor_error)
        })
    }

    /// Uploads up to 10 image files as a new Nagi post via `POST /api/posts`.
    pub fn create_post(
        &self,
        paths: &[std::path::PathBuf],
        caption: &str,
        location: &str,
    ) -> Result<String, ApiError> {
        if paths.is_empty() {
            return Err(ApiError::Message("At least one photo is required".into()));
        }
        if paths.len() > MAX_POST_IMAGES {
            return Err(ApiError::Message(format!(
                "Maximum {MAX_POST_IMAGES} photos allowed"
            )));
        }

        let mut parts = Vec::with_capacity(paths.len());
        for path in paths {
            let (filename, mime, bytes) = read_image_file(path)?;
            parts.push((filename, mime, bytes));
        }

        let url = format!("{}/api/posts", self.base_url);
        let http = self.http.clone();
        let caption = caption.to_string();
        let location = location.to_string();

        runtime().block_on(async move {
            let mut form = Form::new()
                .text("caption", caption)
                .text("location", location);
            for (filename, mime, bytes) in parts {
                let part = Part::bytes(bytes)
                    .file_name(filename)
                    .mime_str(mime)
                    .map_err(|e| ApiError::Message(e.to_string()))?;
                form = form.part("images", part);
            }
            let res = http
                .post(&url)
                .multipart(form)
                .send()
                .await
                .map_err(|e| ApiError::Network(e.to_string()))?;
            let status = res.status();
            let text = res.text().await.unwrap_or_default();
            if status.as_u16() == 401 {
                return Err(ApiError::Unauthorized);
            }
            if !status.is_success() {
                let msg = serde_json::from_str::<ErrorPayload>(&text)
                    .ok()
                    .and_then(|p| p.error)
                    .unwrap_or_else(|| format!("Upload failed (HTTP {})", status.as_u16()));
                return Err(ApiError::Message(msg));
            }
            #[derive(Deserialize)]
            struct Created {
                id: String,
            }
            serde_json::from_str::<Created>(&text)
                .map(|c| c.id)
                .map_err(|e| ApiError::Message(e.to_string()))
        })
    }

    /// Uploads a new profile avatar via `POST /api/avatar`.
    pub fn upload_avatar(&self, path: &Path) -> Result<String, ApiError> {
        let (filename, mime, bytes) = read_image_file(path)?;
        let url = format!("{}/api/avatar", self.base_url);
        let http = self.http.clone();

        runtime().block_on(async move {
            let part = Part::bytes(bytes)
                .file_name(filename)
                .mime_str(mime)
                .map_err(|e| ApiError::Message(e.to_string()))?;
            let form = Form::new().part("avatar", part);
            let res = http
                .post(&url)
                .multipart(form)
                .send()
                .await
                .map_err(|e| ApiError::Network(e.to_string()))?;
            let status = res.status();
            let text = res.text().await.unwrap_or_default();
            if status.as_u16() == 401 {
                return Err(ApiError::Unauthorized);
            }
            if !status.is_success() {
                let msg = serde_json::from_str::<ErrorPayload>(&text)
                    .ok()
                    .and_then(|p| p.error)
                    .unwrap_or_else(|| format!("Avatar upload failed (HTTP {})", status.as_u16()));
                return Err(ApiError::Message(msg));
            }
            #[derive(Deserialize)]
            struct AvatarResp {
                image: String,
            }
            serde_json::from_str::<AvatarResp>(&text)
                .map(|r| r.image)
                .map_err(|e| ApiError::Message(e.to_string()))
        })
    }

    /// Fetches a processed media image (`/media/{key}` or `-thumb`), caching bytes in memory.
    pub fn fetch_media(&self, key: &str, thumb: bool) -> Result<Arc<[u8]>, ApiError> {
        let cache_key = if thumb {
            format!("{key}-thumb")
        } else {
            key.to_string()
        };
        if let Ok(guard) = self.media_cache.lock()
            && let Some(bytes) = guard.get(&cache_key)
        {
            return Ok(Arc::clone(bytes));
        }

        let url = media_url(&self.base_url, key, thumb);
        let http = self.http.clone();
        let bytes = runtime().block_on(async move {
            let res = http
                .get(&url)
                .send()
                .await
                .map_err(|e| ApiError::Network(e.to_string()))?;
            if !res.status().is_success() {
                return Err(ApiError::Message(format!(
                    "Could not load image (HTTP {})",
                    res.status().as_u16()
                )));
            }
            res.bytes()
                .await
                .map(|b| Arc::<[u8]>::from(b.as_ref()))
                .map_err(|e| ApiError::Network(e.to_string()))
        })?;

        if let Ok(mut guard) = self.media_cache.lock() {
            guard.insert(cache_key, Arc::clone(&bytes));
        }
        Ok(bytes)
    }
}

fn build_http_client(token: Option<&str>) -> reqwest::Client {
    let mut headers = HeaderMap::new();
    if let Some(tok) = token.filter(|t| !t.trim().is_empty())
        && let Ok(val) = HeaderValue::from_str(&format!("Bearer {}", tok.trim()))
    {
        headers.insert(AUTHORIZATION, val);
    }
    reqwest::Client::builder()
        .default_headers(headers)
        .user_agent("NagiDesktop/0.1")
        .build()
        .expect("reqwest client")
}

fn read_image_file(path: &Path) -> Result<(String, &'static str, Vec<u8>), ApiError> {
    let meta = std::fs::metadata(path)
        .map_err(|e| ApiError::Message(format!("Could not read {}: {e}", path.display())))?;
    if meta.len() > MAX_IMAGE_BYTES {
        return Err(ApiError::Message(format!(
            "{} is larger than 15 MB",
            path.file_name().unwrap_or_default().to_string_lossy()
        )));
    }
    let ext = path
        .extension()
        .and_then(|s| s.to_str())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_default();
    let mime = match ext.as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "heic" => "image/heic",
        "heif" => "image/heif",
        "avif" => "image/avif",
        _ => {
            return Err(ApiError::Message(format!(
                "{} is not a supported image format",
                path.file_name().unwrap_or_default().to_string_lossy()
            )));
        }
    };
    let filename = path
        .file_name()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| format!("photo.{ext}"));
    let bytes = std::fs::read(path)
        .map_err(|e| ApiError::Message(format!("Could not read {filename}: {e}")))?;
    Ok((filename, mime, bytes))
}
