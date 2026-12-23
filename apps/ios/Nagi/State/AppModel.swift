import AppCore
import SwiftUI
import UIKit

enum MainTab: String, Hashable, CaseIterable {
    case feed
    case search
    case create
    case activity
    case profile
}

struct UserRoute: Hashable {
    let username: String
}

struct PostRoute: Hashable {
    let postId: String
    let initialPost: PostView?

    init(postId: String, initialPost: PostView? = nil) {
        self.postId = postId
        self.initialPost = initialPost
    }
}

enum FollowListKind: Hashable {
    case followers
    case following
}

@MainActor
@Observable
final class AppModel {
    enum SessionPhase: Equatable {
        case launching
        case signedOut
        case signedIn
    }

    let client: any NagiAPIClient
    let storage: any SessionStorage
    let isDemoMode: Bool

    var phase: SessionPhase = .launching
    var viewer: Viewer?
    var serverURL: String
    var appearance: AppearanceMode

    var selectedTab: MainTab = .feed
    var isSettingsPresented = false
    var navigationReset = UUID()

    // Feed
    var feedPosts: [PostView] = []
    var isFeedLoading = false
    var feedError: String?

    // Activity
    var activity: ActivityFeed?
    var isActivityLoading = false
    var activityError: String?

    // My Profile
    var myProfile: MyProfile?
    var isProfileLoading = false
    var profileError: String?

    // Toast / global alert
    var statusMessage: String?

    private let imageCache = NSCache<NSString, UIImage>()

    init(
        client: any NagiAPIClient,
        storage: any SessionStorage,
        isDemoMode: Bool = false,
        initialTab: MainTab = .feed
    ) {
        self.client = client
        self.storage = storage
        self.isDemoMode = isDemoMode
        self.serverURL = storage.loadServerURL()
        self.appearance = storage.loadAppearance()
        self.selectedTab = initialTab
        self.imageCache.countLimit = 180
    }

    var colorScheme: ColorScheme? {
        switch appearance {
        case .system: nil
        case .light: .light
        case .dark: .dark
        }
    }

    var badgeCount: Int {
        viewer?.badgeCount ?? 0
    }

    var currentUserId: String? {
        viewer?.user.id
    }

    func boot(forceSignedOut: Bool = false) async {
        if forceSignedOut {
            phase = .signedOut
            return
        }

        if isDemoMode {
            await loadSignedInSession()
            return
        }

        let token = storage.loadToken()
        await client.updateConfiguration(baseURL: serverURL, token: .some(token))
        guard token != nil else {
            phase = .signedOut
            return
        }

        await loadSignedInSession()
    }

    private func loadSignedInSession() async {
        do {
            let v = try await client.getViewer()
            viewer = v
            phase = .signedIn
            async let feedTask: Void = refreshFeed()
            async let profileTask: Void = refreshMyProfile()
            async let activityTask: Void = refreshActivity(markRead: false)
            _ = await (feedTask, profileTask, activityTask)
        } catch let error as NagiError where error == .unauthorized {
            handleUnauthorized()
        } catch {
            // If offline with a saved token, surface sign-in or error cleanly
            phase = .signedOut
            statusMessage = error.localizedDescription
        }
    }

    func setServerURL(_ raw: String) async {
        let normalized = NagiFormatters.normalizeBaseURL(raw)
        guard normalized != serverURL else { return }
        storage.saveToken(nil)
        serverURL = normalized
        storage.saveServerURL(normalized)
        imageCache.removeAllObjects()
        await client.updateConfiguration(baseURL: normalized, token: .some(nil))
    }

    func setAppearance(_ mode: AppearanceMode) {
        appearance = mode
        storage.saveAppearance(mode)
    }

    func completeAuth(_ session: AuthSession) async {
        guard let token = session.token, !token.isEmpty else { return }
        storage.saveToken(token)
        await client.updateConfiguration(baseURL: serverURL, token: .some(token))
        await loadSignedInSession()
    }

    func signOut() async {
        await client.signOut()
        await clearSession()
    }

    func clearSession() async {
        imageCache.removeAllObjects()
        URLCache.shared.removeAllCachedResponses()
        storage.saveToken(nil)
        await client.updateConfiguration(baseURL: nil, token: .some(nil))
        viewer = nil
        feedPosts = []
        activity = nil
        myProfile = nil
        isSettingsPresented = false
        selectedTab = .feed
        phase = .signedOut
    }

    func handleUnauthorized() {
        storage.saveToken(nil)
        Task { await client.updateConfiguration(baseURL: nil, token: .some(nil)) }
        viewer = nil
        feedPosts = []
        activity = nil
        myProfile = nil
        phase = .signedOut
        statusMessage = NagiError.unauthorized.localizedDescription
    }

    // MARK: - Feed

    func block(_ user: UserSummary) async throws {
        try await client.setBlock(userId: user.id, blocked: true)
        feedPosts.removeAll { $0.user.id == user.id }
        activity = nil
        navigationReset = UUID()
        statusMessage = "@\(user.username) is blocked. You can unblock them in Settings."
        async let feed: Void = refreshFeed()
        async let profile: Void = refreshMyProfile()
        async let updates: Void = refreshActivity(markRead: false)
        _ = await (feed, profile, updates)
    }

    func refreshFeed() async {
        isFeedLoading = true
        feedError = nil
        defer { isFeedLoading = false }
        do {
            async let postsTask = client.listFeed()
            async let viewerTask = client.getViewer()
            let (posts, v) = try await (postsTask, viewerTask)
            feedPosts = posts
            viewer = v
        } catch let error as NagiError where error == .unauthorized {
            handleUnauthorized()
        } catch {
            feedError = error.localizedDescription
        }
    }

    func toggleLike(for post: PostView) async {
        let targetLiked = !post.liked
        applyPostUpdate(postId: post.id) { $0.liked = targetLiked }
        do {
            let confirmed = try await client.setPostLike(postId: post.id, liked: targetLiked)
            applyPostUpdate(postId: post.id) { $0.liked = confirmed }
        } catch let error as NagiError where error == .unauthorized {
            handleUnauthorized()
        } catch {
            applyPostUpdate(postId: post.id) { $0.liked = post.liked }
            statusMessage = error.localizedDescription
        }
    }

    func ensureLiked(for post: PostView) async {
        guard !post.liked else { return }
        await toggleLike(for: post)
    }

    func deletePost(_ postId: String) async throws {
        do {
            try await client.deletePost(postId: postId)
            feedPosts.removeAll { $0.id == postId }
            if var profile = myProfile {
                profile.posts.removeAll { $0.id == postId }
                profile.postCount = max(0, profile.postCount - 1)
                myProfile = profile
            }
        } catch let error as NagiError where error == .unauthorized {
            handleUnauthorized()
            throw error
        }
    }

    func updateShareToken(postId: String, token: String?) {
        applyPostUpdate(postId: postId) { $0.shareToken = token }
    }

    private func applyPostUpdate(postId: String, mutate: (inout PostView) -> Void) {
        if let idx = feedPosts.firstIndex(where: { $0.id == postId }) {
            mutate(&feedPosts[idx])
        }
        if var profile = myProfile, let idx = profile.posts.firstIndex(where: { $0.id == postId }) {
            mutate(&profile.posts[idx])
            myProfile = profile
        }
    }

    // MARK: - Activity

    func refreshActivity(markRead: Bool = true) async {
        isActivityLoading = true
        activityError = nil
        defer { isActivityLoading = false }
        do {
            let fetched = try await client.getActivity()
            activity = fetched
            if markRead {
                let unreadLikes = fetched.unreadLikeIds
                let unreadFollows = fetched.unreadFollowIds
                if !unreadLikes.isEmpty || !unreadFollows.isEmpty {
                    try? await client.markActivityRead(likeIds: unreadLikes, followIds: unreadFollows)
                    if let v = try? await client.getViewer() {
                        viewer = v
                    }
                }
            }
        } catch let error as NagiError where error == .unauthorized {
            handleUnauthorized()
        } catch {
            activityError = error.localizedDescription
        }
    }

    func respondToFollowRequest(followId: String, accept: Bool) async {
        do {
            if accept {
                try await client.acceptFollowRequest(followId: followId)
            } else {
                try await client.declineFollowRequest(followId: followId)
            }
            async let act: Void = refreshActivity(markRead: false)
            async let prof: Void = refreshMyProfile()
            async let v = try? client.getViewer()
            _ = await (act, prof)
            if let updatedViewer = await v {
                viewer = updatedViewer
            }
        } catch let error as NagiError where error == .unauthorized {
            handleUnauthorized()
        } catch {
            statusMessage = error.localizedDescription
        }
    }

    // MARK: - Profile

    func refreshMyProfile() async {
        isProfileLoading = true
        profileError = nil
        defer { isProfileLoading = false }
        do {
            let profile = try await client.getMyProfile()
            myProfile = profile
            if var v = viewer {
                v.user = profile.user
                viewer = v
            }
        } catch let error as NagiError where error == .unauthorized {
            handleUnauthorized()
        } catch {
            profileError = error.localizedDescription
        }
    }

    func saveProfile(_ update: ProfileUpdate) async throws {
        do {
            let result = try await client.updateProfile(update)
            if var profile = myProfile {
                profile.user = result.user
                profile.emailNewPosts = result.emailNewPosts
                myProfile = profile
            }
            if var v = viewer {
                v.user = result.user
                viewer = v
            }
        } catch let error as NagiError where error == .unauthorized {
            handleUnauthorized()
            throw error
        }
    }

    func uploadAvatar(_ image: UploadImage) async throws {
        do {
            _ = try await client.uploadAvatar(image)
            await refreshMyProfile()
            await refreshFeed()
        } catch let error as NagiError where error == .unauthorized {
            handleUnauthorized()
            throw error
        }
    }

    func afterPostCreated() async {
        await refreshFeed()
        await refreshMyProfile()
    }

    // MARK: - Media loading

    func loadImage(key: String, thumb: Bool) async -> UIImage? {
        let cacheKey = (thumb ? "\(key)-thumb" : key) as NSString
        if let cached = imageCache.object(forKey: cacheKey) {
            return cached
        }
        if key.hasPrefix("demo_"), let artwork = DemoArtwork.image(for: key) {
            imageCache.setObject(artwork, forKey: cacheKey)
            return artwork
        }
        do {
            let data = try await client.fetchMediaData(key: key, thumb: thumb)
            if let img = UIImage(data: data) {
                imageCache.setObject(img, forKey: cacheKey)
                return img
            }
        } catch {
            return nil
        }
        return nil
    }
}
