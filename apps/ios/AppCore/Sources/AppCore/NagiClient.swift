import Foundation
import HTTPTypes
import OpenAPIRuntime
import OpenAPIURLSession

public struct BlockedUser: Identifiable, Sendable {
    public let id: String
    public let username: String
}

public let reportReasons = Components.Schemas.ReportRequest.ReasonPayload.allCases.map(\.rawValue)

public protocol NagiAPIClient: Sendable {
    func deleteAccount(password: String) async throws
    func reportContent(userId: String, postId: String?, reason: String) async throws
    func setBlock(userId: String, blocked: Bool) async throws
    func listBlocked() async throws -> [BlockedUser]
    func baseURL() async -> String
    func currentToken() async -> String?
    func updateConfiguration(baseURL: String?, token: String??) async

    func signIn(email: String, password: String) async throws -> AuthSession
    func signUp(username: String, name: String, email: String, password: String) async throws -> AuthSession
    func signOut() async
    func getViewer() async throws -> Viewer

    func listFeed() async throws -> [PostView]
    func getPost(id: String) async throws -> PostView
    func setPostLike(postId: String, liked: Bool) async throws -> Bool
    func deletePost(postId: String) async throws
    func enablePostSharing(postId: String) async throws -> SharePostResult
    func disablePostSharing(postId: String) async throws

    func getMyProfile() async throws -> MyProfile
    func updateProfile(_ update: ProfileUpdate) async throws -> UpdatedProfileResult
    func listFollowers() async throws -> FollowersList
    func listFollowing() async throws -> [UserSummary]

    func searchUsers(query: String) async throws -> [UserSummary]
    func getUserProfile(username: String) async throws -> UserProfile
    func followUser(userId: String) async throws -> FollowState
    func unfollowUser(userId: String) async throws

    func getActivity() async throws -> ActivityFeed
    func markActivityRead(likeIds: [String], followIds: [String]) async throws
    func acceptFollowRequest(followId: String) async throws
    func declineFollowRequest(followId: String) async throws

    func createPost(
        images: [UploadImage],
        caption: String,
        location: String,
        onProgress: (@Sendable (Double) -> Void)?
    ) async throws -> String
    func uploadAvatar(_ image: UploadImage) async throws -> String
    func fetchMediaData(key: String, thumb: Bool) async throws -> Data
}

struct BearerAuthMiddleware: ClientMiddleware {
    let token: String?

    func intercept(
        _ request: HTTPRequest,
        body: HTTPBody?,
        baseURL: URL,
        operationID: String,
        next: @Sendable (HTTPRequest, HTTPBody?, URL) async throws -> (HTTPResponse, HTTPBody?)
    ) async throws -> (HTTPResponse, HTTPBody?) {
        var request = request
        if let token = token?.trimmingCharacters(in: .whitespacesAndNewlines), !token.isEmpty {
            request.headerFields[.authorization] = "Bearer \(token)"
        }
        request.headerFields[.userAgent] = "Nagi-iOS/1.0"
        return try await next(request, body, baseURL)
    }
}

public struct MultipartFormData: Sendable {
    public let boundary: String
    public let body: Data

    public var contentTypeHeader: String {
        "multipart/form-data; boundary=\(boundary)"
    }

    public static func build(
        fields: [(name: String, value: String)],
        files: [(fieldName: String, image: UploadImage)],
        boundary: String = "NagiBoundary-\(UUID().uuidString)"
    ) -> MultipartFormData {
        var data = Data()
        let crlf = "\r\n"

        for (name, value) in fields {
            data.append("--\(boundary)\(crlf)")
            data.append("Content-Disposition: form-data; name=\"\(name)\"\(crlf)\(crlf)")
            data.append("\(value)\(crlf)")
        }

        for (fieldName, image) in files {
            let safeName = image.filename.replacingOccurrences(of: "\"", with: "_")
            data.append("--\(boundary)\(crlf)")
            data.append("Content-Disposition: form-data; name=\"\(fieldName)\"; filename=\"\(safeName)\"\(crlf)")
            data.append("Content-Type: \(image.mimeType)\(crlf)\(crlf)")
            data.append(image.data)
            data.append(crlf)
        }

        data.append("--\(boundary)--\(crlf)")
        return MultipartFormData(boundary: boundary, body: data)
    }
}

private extension Data {
    mutating func append(_ string: String) {
        if let utf8 = string.data(using: .utf8) {
            append(utf8)
        }
    }
}

public actor LiveNagiClient: NagiAPIClient {
    private var _baseURL: String
    private var _token: String?
    private let transport: any ClientTransport
    private let session: URLSession
    private var mediaCache: [String: Data] = [:]

    public init(
        baseURL: String = NagiConstants.defaultBaseURL,
        token: String? = nil,
        transport: (any ClientTransport)? = nil,
        session: URLSession = .shared
    ) {
        self._baseURL = NagiFormatters.normalizeBaseURL(baseURL)
        let trimmed = token?.trimmingCharacters(in: .whitespacesAndNewlines)
        self._token = trimmed?.isEmpty == false ? trimmed : nil
        self.session = session
        self.transport = transport ?? URLSessionTransport(configuration: .init(session: session))
    }

    public func baseURL() -> String {
        _baseURL
    }

    public func currentToken() -> String? {
        _token
    }

    public func updateConfiguration(baseURL: String?, token: String??) {
        if let baseURL {
            let normalized = NagiFormatters.normalizeBaseURL(baseURL)
            if normalized != _baseURL {
                mediaCache.removeAll()
            }
            _baseURL = normalized
        }
        if let token {
            let trimmed = token?.trimmingCharacters(in: .whitespacesAndNewlines)
            _token = trimmed?.isEmpty == false ? trimmed : nil
        }
    }

    private func makeGeneratedClient() throws -> Client {
        guard let url = URL(string: _baseURL) else {
            throw NagiError.message("Invalid server URL: \(_baseURL)")
        }
        return Client(
            serverURL: url,
            transport: transport,
            middlewares: [BearerAuthMiddleware(token: _token)]
        )
    }

    private func mapError(_ error: any Error) -> NagiError {
        if let nagiError = error as? NagiError {
            return nagiError
        }
        if let clientError = error as? ClientError {
            return .network(clientError.underlyingError.localizedDescription)
        }
        return .network(error.localizedDescription)
    }

    private func mapUnauthorized(_ payload: Components.Schemas.ErrorResponse) -> NagiError {
        let message = payload.error.trimmingCharacters(in: .whitespacesAndNewlines)
        if message.isEmpty || message == "You must be signed in" {
            return .unauthorized
        }
        return .message(message)
    }

    public func deleteAccount(password: String) async throws {
        switch try await makeGeneratedClient().deleteAccount(body: .json(.init(password: password))) {
        case .ok: return
        case .badRequest(let bad): throw NagiError.message(try bad.body.json.error)
        case .unauthorized: throw NagiError.unauthorized
        default: throw NagiError.message("Could not delete your account. Contact support for help.")
        }
    }

    public func reportContent(userId: String, postId: String?, reason: String) async throws {
        guard let category = Components.Schemas.ReportRequest.ReasonPayload(rawValue: reason) else {
            throw NagiError.message("Select a report reason.")
        }
        let body = Components.Schemas.ReportRequest(targetId: userId, postId: postId, reason: category)
        switch try await makeGeneratedClient().reportContent(body: .json(body)) {
        case .ok: return
        case .badRequest(let bad): throw NagiError.message(try bad.body.json.error)
        case .unauthorized: throw NagiError.unauthorized
        default: throw NagiError.message("Report failed. Please contact support.")
        }
    }

    public func setBlock(userId: String, blocked: Bool) async throws {
        switch try await makeGeneratedClient().setBlock(
            path: .init(userId: userId), body: .json(.init(blocked: blocked))
        ) {
        case .ok: return
        case .badRequest(let bad): throw NagiError.message(try bad.body.json.error)
        case .unauthorized: throw NagiError.unauthorized
        default: throw NagiError.message("Could not update blocked accounts.")
        }
    }

    public func listBlocked() async throws -> [BlockedUser] {
        switch try await makeGeneratedClient().listBlocked() {
        case .ok(let ok): return try ok.body.json.users.map { BlockedUser(id: $0.id, username: $0.username) }
        case .unauthorized: throw NagiError.unauthorized
        default: throw NagiError.message("Could not load blocked accounts.")
        }
    }

    public func signIn(email: String, password: String) async throws -> AuthSession {
        do {
            let client = try makeGeneratedClient()
            let response = try await client.signIn(
                body: .json(.init(
                    email: email.trimmingCharacters(in: .whitespacesAndNewlines),
                    password: password
                ))
            )
            switch response {
            case let .ok(ok):
                return try ok.body.json.toDomain()
            case let .badRequest(bad):
                throw NagiError.message(try bad.body.json.error)
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Sign in failed (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func signUp(
        username: String,
        name: String,
        email: String,
        password: String
    ) async throws -> AuthSession {
        do {
            let client = try makeGeneratedClient()
            let response = try await client.signUp(
                body: .json(.init(
                    username: username.trimmingCharacters(in: .whitespacesAndNewlines),
                    name: name.trimmingCharacters(in: .whitespacesAndNewlines),
                    email: email.trimmingCharacters(in: .whitespacesAndNewlines),
                    password: password
                ))
            )
            switch response {
            case let .created(created):
                return try created.body.json.toDomain()
            case let .badRequest(bad):
                throw NagiError.message(try bad.body.json.error)
            case let .undocumented(statusCode, _):
                throw NagiError.message("Sign up failed (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func signOut() async {
        guard let client = try? makeGeneratedClient() else { return }
        _ = try? await client.signOut()
    }

    public func getViewer() async throws -> Viewer {
        do {
            let client = try makeGeneratedClient()
            let response = try await client.getViewer()
            switch response {
            case let .ok(ok):
                let body = try ok.body.json
                return Viewer(
                    user: body.user.toDomain(),
                    badgeCount: body.badgeCount,
                    emailEnabled: body.emailEnabled
                )
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Server returned HTTP \(statusCode)")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func listFeed() async throws -> [PostView] {
        do {
            let client = try makeGeneratedClient()
            let response = try await client.listFeed()
            switch response {
            case let .ok(ok):
                return try ok.body.json.posts.map { $0.toDomain() }
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Could not load feed (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func getPost(id: String) async throws -> PostView {
        do {
            let client = try makeGeneratedClient()
            let response = try await client.getPost(path: .init(id: id))
            switch response {
            case let .ok(ok):
                return try ok.body.json.toDomain()
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .notFound(nf):
                throw NagiError.message(try nf.body.json.error)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Could not load post (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func setPostLike(postId: String, liked: Bool) async throws -> Bool {
        do {
            let client = try makeGeneratedClient()
            let response = try await client.setPostLike(
                path: .init(id: postId),
                body: .json(.init(liked: liked))
            )
            switch response {
            case let .ok(ok):
                return try ok.body.json.liked
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .notFound(nf):
                throw NagiError.message(try nf.body.json.error)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Could not update like (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func deletePost(postId: String) async throws {
        do {
            let client = try makeGeneratedClient()
            let response = try await client.deletePost(path: .init(id: postId))
            switch response {
            case .ok:
                return
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .notFound(nf):
                throw NagiError.message(try nf.body.json.error)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Could not delete post (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func enablePostSharing(postId: String) async throws -> SharePostResult {
        do {
            let client = try makeGeneratedClient()
            let response = try await client.enablePostSharing(path: .init(id: postId))
            switch response {
            case let .ok(ok):
                let body = try ok.body.json
                return SharePostResult(shareToken: body.shareToken, shareURL: body.shareUrl)
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .notFound(nf):
                throw NagiError.message(try nf.body.json.error)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Could not create share link (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func disablePostSharing(postId: String) async throws {
        do {
            let client = try makeGeneratedClient()
            let response = try await client.disablePostSharing(path: .init(id: postId))
            switch response {
            case .ok:
                return
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Could not disable share link (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func getMyProfile() async throws -> MyProfile {
        do {
            let client = try makeGeneratedClient()
            let response = try await client.getMyProfile()
            switch response {
            case let .ok(ok):
                let body = try ok.body.json
                return MyProfile(
                    user: body.user.toDomain(),
                    emailNewPosts: body.emailNewPosts,
                    emailEnabled: body.emailEnabled,
                    postCount: body.postCount,
                    followersCount: body.followersCount,
                    followingCount: body.followingCount,
                    posts: body.posts.map { $0.toDomain() }
                )
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Could not load profile (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func updateProfile(_ update: ProfileUpdate) async throws -> UpdatedProfileResult {
        do {
            let client = try makeGeneratedClient()
            let response = try await client.updateProfile(
                body: .json(.init(
                    name: update.name,
                    bio: update.bio,
                    isPublic: update.isPublic,
                    emailNewPosts: update.emailNewPosts
                ))
            )
            switch response {
            case let .ok(ok):
                let body = try ok.body.json
                return UpdatedProfileResult(
                    user: body.user.toDomain(),
                    emailNewPosts: body.emailNewPosts
                )
            case let .badRequest(bad):
                throw NagiError.message(try bad.body.json.error)
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Could not update profile (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func listFollowers() async throws -> FollowersList {
        do {
            let client = try makeGeneratedClient()
            let response = try await client.listFollowers()
            switch response {
            case let .ok(ok):
                let body = try ok.body.json
                return FollowersList(
                    followers: body.followers.map { $0.toDomain() },
                    followingIds: Set(body.followingIds),
                    pendingFollowingIds: Set(body.pendingFollowingIds)
                )
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Could not load followers (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func listFollowing() async throws -> [UserSummary] {
        do {
            let client = try makeGeneratedClient()
            let response = try await client.listFollowing()
            switch response {
            case let .ok(ok):
                return try ok.body.json.following.map { $0.toDomain() }
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Could not load following (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func searchUsers(query: String) async throws -> [UserSummary] {
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return [] }
        do {
            let client = try makeGeneratedClient()
            let response = try await client.searchUsers(query: .init(q: trimmed))
            switch response {
            case let .ok(ok):
                return try ok.body.json.users.map { $0.toDomain() }
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Search failed (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func getUserProfile(username: String) async throws -> UserProfile {
        do {
            let client = try makeGeneratedClient()
            let response = try await client.getUserProfile(path: .init(username: username))
            switch response {
            case let .ok(ok):
                let body = try ok.body.json
                return UserProfile(
                    profileUser: body.profileUser.toDomain(),
                    isOwnProfile: body.isOwnProfile,
                    follow: body.follow.map { FollowState(accepted: $0.accepted) },
                    canViewPosts: body.canViewPosts,
                    postCount: body.postCount,
                    posts: body.posts.map { $0.toDomain() }
                )
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .notFound(nf):
                throw NagiError.message(try nf.body.json.error)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Could not load profile (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func followUser(userId: String) async throws -> FollowState {
        do {
            let client = try makeGeneratedClient()
            let response = try await client.followUser(path: .init(userId: userId))
            switch response {
            case let .ok(ok):
                let state = try ok.body.json
                return FollowState(accepted: state.accepted)
            case let .badRequest(bad):
                throw NagiError.message(try bad.body.json.error)
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .notFound(nf):
                throw NagiError.message(try nf.body.json.error)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Could not follow user (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func unfollowUser(userId: String) async throws {
        do {
            let client = try makeGeneratedClient()
            let response = try await client.unfollowUser(path: .init(userId: userId))
            switch response {
            case .ok:
                return
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Could not unfollow user (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func getActivity() async throws -> ActivityFeed {
        do {
            let client = try makeGeneratedClient()
            let response = try await client.getActivity()
            switch response {
            case let .ok(ok):
                let body = try ok.body.json
                return ActivityFeed(
                    pendingRequests: body.pendingRequests.map { $0.toDomain() },
                    recentFollows: body.recentFollows.map { $0.toDomain() },
                    recentLikes: body.recentLikes.map { $0.toDomain() },
                    followingIds: Set(body.followingIds),
                    pendingFollowingIds: Set(body.pendingFollowingIds)
                )
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Could not load activity (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func markActivityRead(likeIds: [String], followIds: [String]) async throws {
        if likeIds.isEmpty && followIds.isEmpty { return }
        do {
            let client = try makeGeneratedClient()
            let response = try await client.markActivityRead(
                body: .json(.init(likeIds: likeIds, followIds: followIds))
            )
            switch response {
            case .ok:
                return
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Could not mark activity read (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func acceptFollowRequest(followId: String) async throws {
        do {
            let client = try makeGeneratedClient()
            let response = try await client.acceptFollowRequest(path: .init(followId: followId))
            switch response {
            case .ok:
                return
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Could not accept follow request (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
    }

    public func declineFollowRequest(followId: String) async throws {
        do {
            let client = try makeGeneratedClient()
            let response = try await client.declineFollowRequest(path: .init(followId: followId))
            switch response {
            case .ok:
                return
            case let .unauthorized(unauth):
                throw mapUnauthorized(try unauth.body.json)
            case let .undocumented(statusCode, _):
                throw statusCode == 401 ? NagiError.unauthorized : NagiError.message("Could not decline follow request (HTTP \(statusCode))")
            }
        } catch {
            throw mapError(error)
        }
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
        guard images.count <= NagiConstants.maxPostImages else {
            throw NagiError.message("Maximum \(NagiConstants.maxPostImages) photos allowed")
        }
        for image in images where image.data.count > NagiConstants.maxImageBytes {
            throw NagiError.message("\(image.filename) is larger than 15 MB")
        }
        guard let url = URL(string: "\(_baseURL)/api/posts") else {
            throw NagiError.message("Invalid server URL")
        }

        let form = MultipartFormData.build(
            fields: [
                ("caption", caption),
                ("location", location),
            ],
            files: images.map { ("images", $0) }
        )

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue(_baseURL, forHTTPHeaderField: "Origin")
        request.setValue(form.contentTypeHeader, forHTTPHeaderField: "Content-Type")
        request.setValue("Nagi-iOS/1.0", forHTTPHeaderField: "User-Agent")
        if let token = _token {
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }

        onProgress?(0.15)
        let (data, response): (Data, URLResponse)
        do {
            (data, response) = try await session.upload(for: request, from: form.body)
        } catch {
            throw NagiError.network(error.localizedDescription)
        }
        onProgress?(1.0)

        guard let http = response as? HTTPURLResponse else {
            throw NagiError.message("Unexpected server response")
        }
        if http.statusCode == 401 {
            throw NagiError.unauthorized
        }
        guard (200 ..< 300).contains(http.statusCode) else {
            throw NagiError.message(Self.parseErrorMessage(from: data) ?? "Upload failed (HTTP \(http.statusCode))")
        }

        struct CreatedPostResponse: Decodable { let id: String }
        do {
            return try JSONDecoder().decode(CreatedPostResponse.self, from: data).id
        } catch {
            throw NagiError.message("Invalid upload response")
        }
    }

    public func uploadAvatar(_ image: UploadImage) async throws -> String {
        guard image.data.count <= NagiConstants.maxImageBytes else {
            throw NagiError.message("Image is larger than 15 MB")
        }
        guard let url = URL(string: "\(_baseURL)/api/avatar") else {
            throw NagiError.message("Invalid server URL")
        }

        let form = MultipartFormData.build(
            fields: [],
            files: [("avatar", image)]
        )

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue(_baseURL, forHTTPHeaderField: "Origin")
        request.setValue(form.contentTypeHeader, forHTTPHeaderField: "Content-Type")
        request.setValue("Nagi-iOS/1.0", forHTTPHeaderField: "User-Agent")
        if let token = _token {
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }

        let (data, response): (Data, URLResponse)
        do {
            (data, response) = try await session.upload(for: request, from: form.body)
        } catch {
            throw NagiError.network(error.localizedDescription)
        }

        guard let http = response as? HTTPURLResponse else {
            throw NagiError.message("Unexpected server response")
        }
        if http.statusCode == 401 {
            throw NagiError.unauthorized
        }
        guard (200 ..< 300).contains(http.statusCode) else {
            throw NagiError.message(Self.parseErrorMessage(from: data) ?? "Avatar upload failed (HTTP \(http.statusCode))")
        }

        struct AvatarResponse: Decodable { let image: String }
        do {
            return try JSONDecoder().decode(AvatarResponse.self, from: data).image
        } catch {
            throw NagiError.message("Invalid avatar response")
        }
    }

    public func fetchMediaData(key: String, thumb: Bool) async throws -> Data {
        let cacheKey = thumb ? "\(key)-thumb" : key
        if let cached = mediaCache[cacheKey] {
            return cached
        }
        guard let url = NagiFormatters.mediaURL(baseURL: _baseURL, key: key, thumb: thumb) else {
            throw NagiError.message("Invalid media URL")
        }

        var request = URLRequest(url: url)
        request.setValue("Nagi-iOS/1.0", forHTTPHeaderField: "User-Agent")
        if let token = _token {
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }

        let (data, response): (Data, URLResponse)
        do {
            (data, response) = try await session.data(for: request)
        } catch {
            throw NagiError.network(error.localizedDescription)
        }

        guard let http = response as? HTTPURLResponse, (200 ..< 300).contains(http.statusCode) else {
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            throw NagiError.message("Could not load image (HTTP \(status))")
        }

        if mediaCache.count > 120 {
            mediaCache.removeAll()
        }
        mediaCache[cacheKey] = data
        return data
    }

    private static func parseErrorMessage(from data: Data) -> String? {
        struct Payload: Decodable { let error: String? }
        return try? JSONDecoder().decode(Payload.self, from: data).error
    }
}

private extension Components.Schemas.UserSummary {
    func toDomain() -> UserSummary {
        UserSummary(
            id: id,
            username: username,
            name: name,
            image: image,
            isPublic: isPublic,
            bio: bio
        )
    }
}

private extension Components.Schemas.PostImage {
    func toDomain() -> PostImage {
        PostImage(key: key, width: width, height: height)
    }
}

private extension Components.Schemas.PostView {
    func toDomain() -> PostView {
        PostView(
            id: id,
            images: images.map { $0.toDomain() },
            caption: caption,
            location: location,
            createdAt: createdAt,
            user: user.toDomain(),
            liked: liked,
            shareToken: shareToken
        )
    }
}

private extension Components.Schemas.AuthSessionResponse {
    func toDomain() -> AuthSession {
        AuthSession(
            token: token,
            requiresVerification: requiresVerification,
            user: user.toDomain()
        )
    }
}

private extension Components.Schemas.ActivityFollowItem {
    func toDomain() -> ActivityFollowItem {
        ActivityFollowItem(
            id: id,
            read: read,
            createdAt: createdAt,
            user: user.toDomain()
        )
    }
}

private extension Components.Schemas.ActivityLikeItem {
    func toDomain() -> ActivityLikeItem {
        ActivityLikeItem(
            id: id,
            read: read,
            createdAt: createdAt,
            user: user.toDomain(),
            post: ActivityLikePost(id: post.id, images: post.images.map { $0.toDomain() })
        )
    }
}
