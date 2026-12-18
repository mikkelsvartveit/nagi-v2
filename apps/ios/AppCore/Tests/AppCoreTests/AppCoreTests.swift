import Foundation
import HTTPTypes
import OpenAPIRuntime
import Testing
@testable import AppCore

private actor MockTransport: ClientTransport {
    struct RecordedRequest: Sendable {
        let method: HTTPRequest.Method
        let path: String?
        let authorization: String?
        let body: Data
    }

    private var handler: @Sendable (HTTPRequest, Data) async throws -> (HTTPResponse.Status, Data)
    private(set) var requests: [RecordedRequest] = []

    init(handler: @escaping @Sendable (HTTPRequest, Data) async throws -> (HTTPResponse.Status, Data)) {
        self.handler = handler
    }

    func send(
        _ request: HTTPRequest,
        body: HTTPBody?,
        baseURL: URL,
        operationID: String
    ) async throws -> (HTTPResponse, HTTPBody?) {
        let bodyData: Data
        if let body {
            bodyData = try await Data(collecting: body, upTo: 1024 * 1024)
        } else {
            bodyData = Data()
        }
        requests.append(
            RecordedRequest(
                method: request.method,
                path: request.path,
                authorization: request.headerFields[.authorization],
                body: bodyData
            )
        )
        let (status, responseData) = try await handler(request, bodyData)
        var headers = HTTPFields()
        headers[.contentType] = "application/json"
        return (HTTPResponse(status: status, headerFields: headers), HTTPBody(responseData))
    }
}

@Suite("Formatters & Validation")
struct FormatterTests {
    @Test func normalizesServerURLs() {
        #expect(NagiFormatters.normalizeBaseURL("") == "https://nagi.social")
        #expect(NagiFormatters.normalizeBaseURL("  ") == "https://nagi.social")
        #expect(NagiFormatters.normalizeBaseURL("https://nagi.social/") == "https://nagi.social")
        #expect(NagiFormatters.normalizeBaseURL("nagi.social/") == "https://nagi.social")
        #expect(NagiFormatters.normalizeBaseURL("http://localhost:3017/") == "http://localhost:3017")
    }

    @Test func buildsMediaAndShareURLs() {
        #expect(
            NagiFormatters.mediaURL(baseURL: "https://nagi.social/", key: "abc123", thumb: false)?.absoluteString
                == "https://nagi.social/media/abc123"
        )
        #expect(
            NagiFormatters.mediaURL(baseURL: "nagi.social", key: "abc123", thumb: true)?.absoluteString
                == "https://nagi.social/media/abc123-thumb"
        )
        #expect(
            NagiFormatters.shareURL(baseURL: "https://nagi.social/", token: "tok_99")
                == "https://nagi.social/s/tok_99"
        )
    }

    @Test func validatesUsernameAndSignUp() {
        #expect(NagiFormatters.validateUsername("mikkel_99") == nil)
        #expect(NagiFormatters.validateUsername("ab") != nil)
        #expect(NagiFormatters.validateUsername("Alice") != nil)
        #expect(NagiFormatters.validateUsername("alice-b") != nil)
        #expect(NagiFormatters.validateUsername(String(repeating: "a", count: 21)) != nil)

        #expect(
            NagiFormatters.validateSignUp(
                username: "mikkel",
                email: "mikkel@example.com",
                password: "password123",
                confirmPassword: "password123"
            ) == nil
        )
        #expect(
            NagiFormatters.validateSignUp(
                username: "mikkel",
                email: "not-an-email",
                password: "password123",
                confirmPassword: "password123"
            ) != nil
        )
        #expect(
            NagiFormatters.validateSignUp(
                username: "mikkel",
                email: "mikkel@example.com",
                password: "short",
                confirmPassword: "short"
            ) != nil
        )
        #expect(
            NagiFormatters.validateSignUp(
                username: "mikkel",
                email: "mikkel@example.com",
                password: "password123",
                confirmPassword: "different"
            ) != nil
        )
    }

    @Test func computesDisplayNameInitialsAndAspectRatio() {
        #expect(NagiFormatters.displayName(name: "Astrid Lind", username: "astrid") == "Astrid Lind")
        #expect(NagiFormatters.displayName(name: "  ", username: "astrid") == "astrid")
        #expect(NagiFormatters.initials(name: "Astrid Lind", username: "astrid") == "AL")
        #expect(NagiFormatters.initials(name: "", username: "mikkel") == "M")

        let post = PostView(
            id: "p1",
            images: [
                PostImage(key: "a", width: 1000, height: 500),
                PostImage(key: "b", width: 1000, height: 1250),
            ],
            caption: "",
            location: "",
            createdAt: "2026-12-14T08:30:00.000Z",
            user: UserSummary(id: "u1", username: "a", name: "", image: nil, isPublic: true, bio: ""),
            liked: false,
            shareToken: nil
        )
        #expect(post.tallestHeightToWidthRatio == 1.25)
    }

    @Test func formatsISODates() {
        let locale = Locale(identifier: "en_US_POSIX")
        let long = NagiFormatters.longDate(from: "2026-12-14T12:00:00.000Z", locale: locale)
        #expect(long.contains("2026"))
        #expect(long.contains("December"))
        let short = NagiFormatters.shortDate(from: "2026-12-14T12:00:00.000Z", locale: locale)
        #expect(short.contains("Dec"))
    }
}

@Suite("Session & Multipart")
struct StorageAndMultipartTests {
    @Test func inMemorySessionStoragePersistsValues() {
        let store = InMemorySessionStorage()
        #expect(store.loadToken() == nil)
        #expect(store.loadServerURL() == "https://nagi.social")
        #expect(store.loadAppearance() == .system)

        store.saveToken("  secret-token  ")
        #expect(store.loadToken() == "secret-token")

        store.saveServerURL("http://localhost:3017/")
        #expect(store.loadServerURL() == "http://localhost:3017")

        store.saveAppearance(.dark)
        #expect(store.loadAppearance() == .dark)

        store.saveToken("")
        #expect(store.loadToken() == nil)
    }

    @Test func buildsValidMultipartFormData() {
        let img = UploadImage(
            data: Data([0xFF, 0xD8, 0xFF]),
            filename: "fjord.jpg",
            mimeType: "image/jpeg"
        )
        let form = MultipartFormData.build(
            fields: [("caption", "Morning ferry"), ("location", "Lofoten")],
            files: [("images", img)],
            boundary: "TestBoundary"
        )
        #expect(form.contentTypeHeader == "multipart/form-data; boundary=TestBoundary")
        let text = String(decoding: form.body, as: UTF8.self)
        #expect(text.contains("--TestBoundary\r\n"))
        #expect(text.contains("name=\"caption\"\r\n\r\nMorning ferry"))
        #expect(text.contains("name=\"location\"\r\n\r\nLofoten"))
        #expect(text.contains("name=\"images\"; filename=\"fjord.jpg\""))
        #expect(text.contains("Content-Type: image/jpeg"))
        #expect(text.hasSuffix("--TestBoundary--\r\n"))
    }
}

@Suite("OpenAPI Live Client")
struct LiveClientTests {
    @Test func injectsBearerTokenAndDecodesFeed() async throws {
        let json = """
        {
          "posts": [
            {
              "id": "post_1",
              "images": [{ "key": "img_1", "width": 1200, "height": 900 }],
              "caption": "Calm water",
              "location": "Oslo",
              "createdAt": "2026-12-14T08:30:00.000Z",
              "user": {
                "id": "u_1",
                "username": "astrid",
                "name": "Astrid",
                "image": null,
                "isPublic": true,
                "bio": ""
              },
              "liked": true,
              "shareToken": null
            }
          ]
        }
        """
        let transport = MockTransport { _, _ in
            (.ok, Data(json.utf8))
        }
        let client = LiveNagiClient(
            baseURL: "http://localhost:3017",
            token: "tok_abc",
            transport: transport
        )

        let posts = try await client.listFeed()
        #expect(posts.count == 1)
        #expect(posts[0].id == "post_1")
        #expect(posts[0].liked == true)
        #expect(posts[0].user.username == "astrid")

        let recorded = await transport.requests
        #expect(recorded.count == 1)
        #expect(recorded[0].authorization == "Bearer tok_abc")
        #expect(recorded[0].path == "/api/v1/feed")
    }

    @Test func maps401ToUnauthorizedError() async throws {
        let transport = MockTransport { _, _ in
            (.unauthorized, Data(#"{"error":"You must be signed in"}"#.utf8))
        }
        let client = LiveNagiClient(
            baseURL: "http://localhost:3017",
            token: "expired",
            transport: transport
        )

        await #expect(throws: NagiError.unauthorized) {
            _ = try await client.getViewer()
        }
    }

    @Test func mapsInvalidCredentials401Message() async throws {
        let transport = MockTransport { _, _ in
            (.unauthorized, Data(#"{"error":"Invalid email or password"}"#.utf8))
        }
        let client = LiveNagiClient(baseURL: "http://localhost:3017", transport: transport)

        await #expect(throws: NagiError.message("Invalid email or password")) {
            _ = try await client.signIn(email: "a@b.com", password: "wrong")
        }
    }

    @Test func validatesCreatePostImageLimitsBeforeNetwork() async throws {
        let client = LiveNagiClient(baseURL: "http://localhost:3017", token: "tok")

        await #expect(throws: NagiError.message("At least one photo is required")) {
            _ = try await client.createPost(images: [], caption: "", location: "", onProgress: nil)
        }

        let eleven = (0 ..< 11).map { UploadImage(data: Data([1, 2, 3]), filename: "\($0).jpg") }
        await #expect(throws: NagiError.message("Maximum 10 photos allowed")) {
            _ = try await client.createPost(images: eleven, caption: "", location: "", onProgress: nil)
        }
    }

    @Test func demoClientSupportsInteractiveMutations() async throws {
        let demo = DemoNagiClient()
        let feed = try await demo.listFeed()
        #expect(feed.count == 4)

        let toggled = try await demo.setPostLike(postId: "post_oslo", liked: true)
        #expect(toggled == true)

        let share = try await demo.enablePostSharing(postId: "post_cabin")
        #expect(share.shareURL.contains("/s/"))

        try await demo.acceptFollowRequest(followId: "req_1")
        let activity = try await demo.getActivity()
        #expect(activity.pendingRequests.isEmpty)

        let updated = try await demo.updateProfile(.init(name: "Mikkel S.", bio: "Oslo"))
        #expect(updated.user.name == "Mikkel S.")
    }
}
