import Foundation

public enum NagiConstants {
    public static let defaultBaseURL = "https://nagi.social"
    public static let maxImageBytes = 15 * 1024 * 1024
    public static let maxPostImages = 10
    public static let maxNameLength = 50
    public static let maxBioLength = 300
    public static let maxCaptionLength = 2200
    public static let maxLocationLength = 100
    public static let maxSearchLength = 50
}

public enum AppearanceMode: String, CaseIterable, Codable, Sendable, Identifiable {
    case system
    case light
    case dark

    public var id: String { rawValue }

    public var label: String {
        switch self {
        case .system: "System"
        case .light: "Light"
        case .dark: "Dark"
        }
    }
}

public struct UserSummary: Identifiable, Hashable, Codable, Sendable {
    public let id: String
    public let username: String
    public let name: String
    public let image: String?
    public let isPublic: Bool
    public let bio: String

    public init(
        id: String,
        username: String,
        name: String,
        image: String?,
        isPublic: Bool,
        bio: String
    ) {
        self.id = id
        self.username = username
        self.name = name
        self.image = image
        self.isPublic = isPublic
        self.bio = bio
    }

    public var displayName: String {
        NagiFormatters.displayName(name: name, username: username)
    }

    public var initials: String {
        NagiFormatters.initials(name: name, username: username)
    }
}

public struct PostImage: Identifiable, Hashable, Codable, Sendable {
    public var id: String { key }
    public let key: String
    public let width: Int
    public let height: Int

    public init(key: String, width: Int, height: Int) {
        self.key = key
        self.width = width
        self.height = height
    }

    public var aspectRatio: Double {
        guard width > 0, height > 0 else { return 1.0 }
        return Double(width) / Double(height)
    }
}

public struct PostView: Identifiable, Hashable, Codable, Sendable {
    public let id: String
    public let images: [PostImage]
    public let caption: String
    public let location: String
    public let createdAt: String
    public let user: UserSummary
    public var liked: Bool
    public var shareToken: String?

    public init(
        id: String,
        images: [PostImage],
        caption: String,
        location: String,
        createdAt: String,
        user: UserSummary,
        liked: Bool,
        shareToken: String?
    ) {
        self.id = id
        self.images = images
        self.caption = caption
        self.location = location
        self.createdAt = createdAt
        self.user = user
        self.liked = liked
        self.shareToken = shareToken
    }

    /// Height-to-width ratio of the tallest image, clamped to keep portrait photos comfortable on screen.
    public var tallestHeightToWidthRatio: Double {
        let raw = images
            .map { image -> Double in
                guard image.width > 0, image.height > 0 else { return 1.0 }
                return Double(image.height) / Double(image.width)
            }
            .max() ?? 1.0
        return min(max(raw, 0.56), 1.35)
    }

    public var formattedLongDate: String {
        NagiFormatters.longDate(from: createdAt)
    }
}

public struct AuthSession: Hashable, Sendable {
    public let token: String?
    public let requiresVerification: Bool
    public let user: UserSummary

    public init(token: String?, requiresVerification: Bool, user: UserSummary) {
        self.token = token
        self.requiresVerification = requiresVerification
        self.user = user
    }
}

public struct Viewer: Hashable, Sendable {
    public var user: UserSummary
    public var badgeCount: Int
    public var emailEnabled: Bool

    public init(user: UserSummary, badgeCount: Int, emailEnabled: Bool) {
        self.user = user
        self.badgeCount = badgeCount
        self.emailEnabled = emailEnabled
    }
}

public struct SharePostResult: Hashable, Sendable {
    public let shareToken: String
    public let shareURL: String

    public init(shareToken: String, shareURL: String) {
        self.shareToken = shareToken
        self.shareURL = shareURL
    }
}

public struct MyProfile: Hashable, Sendable {
    public var user: UserSummary
    public var emailNewPosts: Bool
    public var emailEnabled: Bool
    public var postCount: Int
    public var followersCount: Int
    public var followingCount: Int
    public var posts: [PostView]

    public init(
        user: UserSummary,
        emailNewPosts: Bool,
        emailEnabled: Bool,
        postCount: Int,
        followersCount: Int,
        followingCount: Int,
        posts: [PostView]
    ) {
        self.user = user
        self.emailNewPosts = emailNewPosts
        self.emailEnabled = emailEnabled
        self.postCount = postCount
        self.followersCount = followersCount
        self.followingCount = followingCount
        self.posts = posts
    }
}

public struct ProfileUpdate: Hashable, Sendable {
    public var name: String?
    public var bio: String?
    public var isPublic: Bool?
    public var emailNewPosts: Bool?

    public init(
        name: String? = nil,
        bio: String? = nil,
        isPublic: Bool? = nil,
        emailNewPosts: Bool? = nil
    ) {
        self.name = name
        self.bio = bio
        self.isPublic = isPublic
        self.emailNewPosts = emailNewPosts
    }
}

public struct UpdatedProfileResult: Hashable, Sendable {
    public let user: UserSummary
    public let emailNewPosts: Bool

    public init(user: UserSummary, emailNewPosts: Bool) {
        self.user = user
        self.emailNewPosts = emailNewPosts
    }
}

public struct FollowersList: Hashable, Sendable {
    public var followers: [UserSummary]
    public var followingIds: Set<String>
    public var pendingFollowingIds: Set<String>

    public init(
        followers: [UserSummary],
        followingIds: Set<String>,
        pendingFollowingIds: Set<String>
    ) {
        self.followers = followers
        self.followingIds = followingIds
        self.pendingFollowingIds = pendingFollowingIds
    }
}

public struct FollowState: Hashable, Sendable {
    public let accepted: Bool

    public init(accepted: Bool) {
        self.accepted = accepted
    }
}

public struct UserProfile: Hashable, Sendable {
    public var profileUser: UserSummary
    public var isOwnProfile: Bool
    public var follow: FollowState?
    public var canViewPosts: Bool
    public var postCount: Int
    public var posts: [PostView]

    public init(
        profileUser: UserSummary,
        isOwnProfile: Bool,
        follow: FollowState?,
        canViewPosts: Bool,
        postCount: Int,
        posts: [PostView]
    ) {
        self.profileUser = profileUser
        self.isOwnProfile = isOwnProfile
        self.follow = follow
        self.canViewPosts = canViewPosts
        self.postCount = postCount
        self.posts = posts
    }
}

public struct ActivityFollowItem: Identifiable, Hashable, Sendable {
    public let id: String
    public var read: Bool
    public let createdAt: String
    public let user: UserSummary

    public init(id: String, read: Bool, createdAt: String, user: UserSummary) {
        self.id = id
        self.read = read
        self.createdAt = createdAt
        self.user = user
    }
}

public struct ActivityLikePost: Identifiable, Hashable, Sendable {
    public let id: String
    public let images: [PostImage]

    public init(id: String, images: [PostImage]) {
        self.id = id
        self.images = images
    }
}

public struct ActivityLikeItem: Identifiable, Hashable, Sendable {
    public let id: String
    public var read: Bool
    public let createdAt: String
    public let user: UserSummary
    public let post: ActivityLikePost

    public init(id: String, read: Bool, createdAt: String, user: UserSummary, post: ActivityLikePost) {
        self.id = id
        self.read = read
        self.createdAt = createdAt
        self.user = user
        self.post = post
    }
}

public struct ActivityFeed: Hashable, Sendable {
    public var pendingRequests: [ActivityFollowItem]
    public var recentFollows: [ActivityFollowItem]
    public var recentLikes: [ActivityLikeItem]
    public var followingIds: Set<String>
    public var pendingFollowingIds: Set<String>

    public init(
        pendingRequests: [ActivityFollowItem],
        recentFollows: [ActivityFollowItem],
        recentLikes: [ActivityLikeItem],
        followingIds: Set<String>,
        pendingFollowingIds: Set<String>
    ) {
        self.pendingRequests = pendingRequests
        self.recentFollows = recentFollows
        self.recentLikes = recentLikes
        self.followingIds = followingIds
        self.pendingFollowingIds = pendingFollowingIds
    }

    public var unreadLikeIds: [String] {
        recentLikes.filter { !$0.read }.map(\.id)
    }

    public var unreadFollowIds: [String] {
        recentFollows.filter { !$0.read }.map(\.id)
    }

    public var isEmpty: Bool {
        pendingRequests.isEmpty && recentFollows.isEmpty && recentLikes.isEmpty
    }
}

public struct UploadImage: Identifiable, Hashable, Sendable {
    public let id: UUID
    public let data: Data
    public let filename: String
    public let mimeType: String

    public init(
        id: UUID = UUID(),
        data: Data,
        filename: String = "photo.jpg",
        mimeType: String = "image/jpeg"
    ) {
        self.id = id
        self.data = data
        self.filename = filename
        self.mimeType = mimeType
    }
}

public enum NagiError: Error, LocalizedError, Equatable, Sendable {
    case unauthorized
    case message(String)
    case network(String)

    public var errorDescription: String? {
        switch self {
        case .unauthorized:
            "Your session expired. Sign in again."
        case let .message(msg):
            msg
        case let .network(msg):
            "Couldn't reach the server. \(msg)"
        }
    }
}

public enum NagiFormatters {
    public static func normalizeBaseURL(_ raw: String) -> String {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
            .trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        if trimmed.isEmpty {
            return NagiConstants.defaultBaseURL
        }
        if trimmed.hasPrefix("http://") || trimmed.hasPrefix("https://") {
            return trimmed
        }
        return "https://\(trimmed)"
    }

    public static func mediaURL(baseURL: String, key: String, thumb: Bool = false) -> URL? {
        let normalized = normalizeBaseURL(baseURL)
        let suffix = thumb ? "\(key)-thumb" : key
        return URL(string: "\(normalized)/media/\(suffix)")
    }

    public static func shareURL(baseURL: String, token: String) -> String {
        "\(normalizeBaseURL(baseURL))/s/\(token)"
    }

    public static func displayName(name: String, username: String) -> String {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? username : trimmed
    }

    public static func initials(name: String, username: String) -> String {
        let trimmedName = name.trimmingCharacters(in: .whitespacesAndNewlines)
        let source = trimmedName.isEmpty ? username.trimmingCharacters(in: .whitespacesAndNewlines) : trimmedName
        let parts = source.split(whereSeparator: \.isWhitespace)
        let letters = parts.prefix(2).compactMap { $0.first.map { String($0).uppercased() } }
        return letters.isEmpty ? "?" : letters.joined()
    }

    public static func parseISODate(_ iso: String) -> Date? {
        let withFractional = ISO8601DateFormatter()
        withFractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = withFractional.date(from: iso) {
            return date
        }
        let standard = ISO8601DateFormatter()
        standard.formatOptions = [.withInternetDateTime]
        return standard.date(from: iso)
    }

    public static func longDate(from iso: String, locale: Locale = .current) -> String {
        guard let date = parseISODate(iso) else { return iso }
        let formatter = DateFormatter()
        formatter.locale = locale
        formatter.dateStyle = .long
        formatter.timeStyle = .none
        return formatter.string(from: date)
    }

    public static func shortDate(from iso: String, locale: Locale = .current) -> String {
        guard let date = parseISODate(iso) else { return iso }
        let formatter = DateFormatter()
        formatter.locale = locale
        formatter.setLocalizedDateFormatFromTemplate("MMMd")
        return formatter.string(from: date)
    }

    public static func validateUsername(_ value: String) -> String? {
        if value.isEmpty { return "Username is required" }
        if value.count < 3 { return "Username must be at least 3 characters" }
        if value.count > 20 { return "Username must be at most 20 characters" }
        let allowed = value.unicodeScalars.allSatisfy { scalar in
            (scalar.value >= 97 && scalar.value <= 122)
                || (scalar.value >= 48 && scalar.value <= 57)
                || scalar.value == 95
        }
        if !allowed {
            return "Username can only contain lowercase letters, numbers, and underscores"
        }
        return nil
    }

    public static func validateSignUp(
        username: String,
        email: String,
        password: String,
        confirmPassword: String
    ) -> String? {
        if let usernameError = validateUsername(username) {
            return usernameError
        }
        let trimmedEmail = email.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmedEmail.isEmpty || !trimmedEmail.contains("@") || !trimmedEmail.contains(".") {
            return "Enter a valid email address"
        }
        if password.count < 8 {
            return "Password must be at least 8 characters"
        }
        if password != confirmPassword {
            return "Passwords do not match"
        }
        return nil
    }
}
