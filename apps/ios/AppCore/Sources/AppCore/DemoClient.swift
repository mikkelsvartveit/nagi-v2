import Foundation

/// Interactive in-memory Nagi client used for SwiftUI previews, offline demos, and UI testing.
public actor DemoNagiClient: NagiAPIClient {
    private var _baseURL = NagiConstants.defaultBaseURL
    private var _token: String? = "demo-token"

    private var mikkel: UserSummary
    private var astrid: UserSummary
    private var soren: UserSummary
    private var hana: UserSummary
    private var emailNewPosts = true
    private var posts: [PostView]
    private var pendingRequests: [ActivityFollowItem]
    private var recentFollows: [ActivityFollowItem]
    private var recentLikes: [ActivityLikeItem]
    private var followingIds: Set<String>
    private var pendingFollowingIds: Set<String>
    private var followers: [UserSummary]
    private var customMedia: [String: Data] = [:]
    private var blockedUsers: [BlockedUser] = []

    public func deleteAccount(password: String) async throws {
        throw NagiError.message("Demo accounts cannot be deleted.")
    }

    public func reportContent(userId: String, postId: String?, reason: String) async throws {
        throw NagiError.message("Reports are disabled in the offline demo.")
    }

    public func listBlocked() -> [BlockedUser] { blockedUsers }

    public func setBlock(userId: String, blocked: Bool) {
        if blocked, let user = allUsers().first(where: { $0.id == userId }) {
            blockedUsers.append(BlockedUser(id: userId, username: user.username))
        } else if !blocked {
            blockedUsers.removeAll { $0.id == userId }
        }
    }

    public init() {
        let mikkel = UserSummary(
            id: "u_mikkel",
            username: "mikkel",
            name: "Mikkel Svartveit",
            image: "demo_avatar_mikkel",
            isPublic: false,
            bio: "Fjords, morning coffee, and 35mm walks around Oslo."
        )
        let astrid = UserSummary(
            id: "u_astrid",
            username: "astrid",
            name: "Astrid Lind",
            image: "demo_avatar_astrid",
            isPublic: true,
            bio: "Northern light and coastal ferries."
        )
        let soren = UserSummary(
            id: "u_soren",
            username: "soren",
            name: "Soren Holm",
            image: "demo_avatar_soren",
            isPublic: false,
            bio: "Architecture & quiet streets."
        )
        let hana = UserSummary(
            id: "u_hana",
            username: "hana",
            name: "Hana Sato",
            image: nil,
            isPublic: true,
            bio: "Film photography between rainstorms."
        )

        self.mikkel = mikkel
        self.astrid = astrid
        self.soren = soren
        self.hana = hana

        let postFjord = PostView(
            id: "post_fjord",
            images: [
                PostImage(key: "demo_photo_fjord", width: 1200, height: 960),
                PostImage(key: "demo_photo_dusk", width: 1200, height: 960),
                PostImage(key: "demo_photo_pine", width: 1200, height: 960),
            ],
            caption: "Still water before the morning ferry cut across the sound. Barely a ripple on the harbor.",
            location: "Reine, Lofoten",
            createdAt: "2026-12-14T08:30:00.000Z",
            user: astrid,
            liked: true,
            shareToken: nil
        )
        let postOslo = PostView(
            id: "post_oslo",
            images: [
                PostImage(key: "demo_photo_dusk", width: 1200, height: 1500),
            ],
            caption: "Blue hour reflections along Akerselva after the rain cleared.",
            location: "Oslo, Norway",
            createdAt: "2026-12-12T16:45:00.000Z",
            user: mikkel,
            liked: false,
            shareToken: "AbCd1234EfGh5678"
        )
        let postCabin = PostView(
            id: "post_cabin",
            images: [
                PostImage(key: "demo_photo_pine", width: 1200, height: 960),
            ],
            caption: "Cedar smoke and low winter sun through the pines.",
            location: "Nordmarka",
            createdAt: "2026-12-09T14:15:00.000Z",
            user: mikkel,
            liked: true,
            shareToken: nil
        )
        let postCoast = PostView(
            id: "post_coast",
            images: [
                PostImage(key: "demo_photo_coast", width: 1200, height: 960),
            ],
            caption: "Salt mist drifting over the boathouses just before noon.",
            location: "Bergen, Norway",
            createdAt: "2026-12-05T11:20:00.000Z",
            user: mikkel,
            liked: false,
            shareToken: nil
        )

        self.posts = [postFjord, postOslo, postCabin, postCoast]
        self.pendingRequests = [
            ActivityFollowItem(
                id: "req_1",
                read: false,
                createdAt: "2026-12-16T11:20:00.000Z",
                user: soren
            ),
        ]
        self.recentFollows = [
            ActivityFollowItem(
                id: "fol_1",
                read: false,
                createdAt: "2026-12-15T18:05:00.000Z",
                user: hana
            ),
        ]
        self.recentLikes = [
            ActivityLikeItem(
                id: "like_1",
                read: true,
                createdAt: "2026-12-15T09:12:00.000Z",
                user: astrid,
                post: ActivityLikePost(id: postOslo.id, images: postOslo.images)
            ),
        ]
        self.followingIds = [astrid.id]
        self.pendingFollowingIds = []
        self.followers = [astrid, hana]
    }

    public func baseURL() -> String { _baseURL }
    public func currentToken() -> String? { _token }

    public func updateConfiguration(baseURL: String?, token: String??) {
        if let baseURL { _baseURL = NagiFormatters.normalizeBaseURL(baseURL) }
        if let token { _token = token }
    }

    public func signIn(email: String, password: String) async throws -> AuthSession {
        _token = "demo-token"
        return AuthSession(token: _token, requiresVerification: false, user: mikkel)
    }

    public func signUp(username: String, name: String, email: String, password: String) async throws -> AuthSession {
        _token = "demo-token"
        return AuthSession(token: _token, requiresVerification: false, user: mikkel)
    }

    public func signOut() async {
        _token = nil
    }

    public func getViewer() async throws -> Viewer {
        let unread = pendingRequests.count
            + recentFollows.filter { !$0.read }.count
            + recentLikes.filter { !$0.read }.count
        return Viewer(user: mikkel, badgeCount: unread, emailEnabled: true)
    }

    public func listFeed() async throws -> [PostView] {
        posts.filter { post in !blockedUsers.contains { $0.id == post.user.id } }
    }

    public func getPost(id: String) async throws -> PostView {
        guard let post = posts.first(where: { $0.id == id }) else {
            throw NagiError.message("Post not found")
        }
        return post
    }

    public func setPostLike(postId: String, liked: Bool) async throws -> Bool {
        guard let idx = posts.firstIndex(where: { $0.id == postId }) else {
            throw NagiError.message("Post not found")
        }
        posts[idx].liked = liked
        return liked
    }

    public func deletePost(postId: String) async throws {
        posts.removeAll { $0.id == postId }
    }

    public func enablePostSharing(postId: String) async throws -> SharePostResult {
        guard let idx = posts.firstIndex(where: { $0.id == postId }) else {
            throw NagiError.message("Post not found")
        }
        let token = posts[idx].shareToken ?? "NagiDemoShare1234"
        posts[idx].shareToken = token
        return SharePostResult(
            shareToken: token,
            shareURL: NagiFormatters.shareURL(baseURL: _baseURL, token: token)
        )
    }

    public func disablePostSharing(postId: String) async throws {
        if let idx = posts.firstIndex(where: { $0.id == postId }) {
            posts[idx].shareToken = nil
        }
    }

    public func getMyProfile() async throws -> MyProfile {
        let myPosts = posts.filter { $0.user.id == mikkel.id }
        return MyProfile(
            user: mikkel,
            emailNewPosts: emailNewPosts,
            emailEnabled: true,
            postCount: myPosts.count,
            followersCount: followers.count,
            followingCount: followingIds.count,
            posts: myPosts
        )
    }

    public func updateProfile(_ update: ProfileUpdate) async throws -> UpdatedProfileResult {
        mikkel = UserSummary(
            id: mikkel.id,
            username: mikkel.username,
            name: update.name ?? mikkel.name,
            image: mikkel.image,
            isPublic: update.isPublic ?? mikkel.isPublic,
            bio: update.bio ?? mikkel.bio
        )
        if let emailNewPosts = update.emailNewPosts {
            self.emailNewPosts = emailNewPosts
        }
        posts = posts.map { post in
            guard post.user.id == mikkel.id else { return post }
            return PostView(
                id: post.id,
                images: post.images,
                caption: post.caption,
                location: post.location,
                createdAt: post.createdAt,
                user: mikkel,
                liked: post.liked,
                shareToken: post.shareToken
            )
        }
        return UpdatedProfileResult(user: mikkel, emailNewPosts: emailNewPosts)
    }

    public func listFollowers() async throws -> FollowersList {
        FollowersList(
            followers: followers,
            followingIds: followingIds,
            pendingFollowingIds: pendingFollowingIds
        )
    }

    public func listFollowing() async throws -> [UserSummary] {
        allUsers().filter { followingIds.contains($0.id) }
    }

    public func searchUsers(query: String) async throws -> [UserSummary] {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if q.isEmpty { return [] }
        return allUsers().filter {
            $0.username.lowercased().contains(q) || $0.name.lowercased().contains(q)
        }
    }

    public func getUserProfile(username: String) async throws -> UserProfile {
        guard let target = allUsers().first(where: { $0.username == username }) else {
            throw NagiError.message("User not found")
        }
        let isOwn = target.id == mikkel.id
        let follow: FollowState?
        if followingIds.contains(target.id) {
            follow = FollowState(accepted: true)
        } else if pendingFollowingIds.contains(target.id) {
            follow = FollowState(accepted: false)
        } else {
            follow = nil
        }
        let canView = isOwn || target.isPublic || follow?.accepted == true
        let userPosts = canView ? posts.filter { $0.user.id == target.id } : []
        return UserProfile(
            profileUser: target,
            isOwnProfile: isOwn,
            follow: follow,
            canViewPosts: canView,
            postCount: userPosts.count,
            posts: userPosts
        )
    }

    public func followUser(userId: String) async throws -> FollowState {
        guard let target = allUsers().first(where: { $0.id == userId }) else {
            throw NagiError.message("User not found")
        }
        if target.isPublic {
            followingIds.insert(userId)
            pendingFollowingIds.remove(userId)
            return FollowState(accepted: true)
        } else {
            pendingFollowingIds.insert(userId)
            return FollowState(accepted: false)
        }
    }

    public func unfollowUser(userId: String) async throws {
        followingIds.remove(userId)
        pendingFollowingIds.remove(userId)
    }

    public func getActivity() async throws -> ActivityFeed {
        ActivityFeed(
            pendingRequests: pendingRequests,
            recentFollows: recentFollows,
            recentLikes: recentLikes,
            followingIds: followingIds,
            pendingFollowingIds: pendingFollowingIds
        )
    }

    public func markActivityRead(likeIds: [String], followIds: [String]) async throws {
        let likeSet = Set(likeIds)
        let followSet = Set(followIds)
        for idx in recentLikes.indices where likeSet.contains(recentLikes[idx].id) {
            recentLikes[idx].read = true
        }
        for idx in recentFollows.indices where followSet.contains(recentFollows[idx].id) {
            recentFollows[idx].read = true
        }
    }

    public func acceptFollowRequest(followId: String) async throws {
        if let idx = pendingRequests.firstIndex(where: { $0.id == followId }) {
            let item = pendingRequests.remove(at: idx)
            if !followers.contains(where: { $0.id == item.user.id }) {
                followers.insert(item.user, at: 0)
            }
            recentFollows.insert(
                ActivityFollowItem(id: item.id, read: true, createdAt: item.createdAt, user: item.user),
                at: 0
            )
        }
    }

    public func declineFollowRequest(followId: String) async throws {
        pendingRequests.removeAll { $0.id == followId }
    }

    public func createPost(
        images: [UploadImage],
        caption: String,
        location: String,
        onProgress: (@Sendable (Double) -> Void)?
    ) async throws -> String {
        guard !images.isEmpty else {
            throw NagiError.message("At least one photo is required")
        }
        onProgress?(0.5)
        var postImages: [PostImage] = []
        for image in images {
            let key = "demo_upload_\(UUID().uuidString.prefix(8))"
            customMedia[key] = image.data
            postImages.append(PostImage(key: key, width: 1200, height: 960))
        }
        let id = "post_\(UUID().uuidString.prefix(8))"
        let newPost = PostView(
            id: id,
            images: postImages,
            caption: caption,
            location: location,
            createdAt: ISO8601DateFormatter().string(from: Date()),
            user: mikkel,
            liked: false,
            shareToken: nil
        )
        posts.insert(newPost, at: 0)
        onProgress?(1.0)
        return id
    }

    public func uploadAvatar(_ image: UploadImage) async throws -> String {
        let key = "demo_avatar_custom_\(UUID().uuidString.prefix(6))"
        customMedia[key] = image.data
        mikkel = UserSummary(
            id: mikkel.id,
            username: mikkel.username,
            name: mikkel.name,
            image: key,
            isPublic: mikkel.isPublic,
            bio: mikkel.bio
        )
        return key
    }

    public func fetchMediaData(key: String, thumb: Bool) async throws -> Data {
        if let data = customMedia[key] {
            return data
        }
        throw NagiError.message("Demo asset \(key) is rendered natively")
    }

    private func allUsers() -> [UserSummary] {
        [mikkel, astrid, soren, hana].filter { user in !blockedUsers.contains { $0.id == user.id } }
    }
}
