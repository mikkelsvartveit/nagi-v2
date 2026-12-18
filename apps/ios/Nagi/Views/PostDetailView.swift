import AppCore
import SwiftUI

struct PostDetailView: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    let route: PostRoute

    @State private var fetchedPost: PostView?
    @State private var isLoading = false
    @State private var errorMessage: String?

    private var activePost: PostView? {
        if let fromFeed = app.feedPosts.first(where: { $0.id == route.postId }) {
            return fromFeed
        }
        if let fromProfile = app.myProfile?.posts.first(where: { $0.id == route.postId }) {
            return fromProfile
        }
        return fetchedPost ?? route.initialPost
    }

    var body: some View {
        Group {
            if let post = activePost {
                ScrollView {
                    PostCardView(post: post) {
                        dismiss()
                    }
                    .padding(.top, 12)
                    .padding(.bottom, 32)
                }
            } else if isLoading {
                ProgressView()
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                ContentUnavailableView(
                    "Post Unavailable",
                    systemImage: "photo",
                    description: Text(errorMessage ?? "This post may have been deleted.")
                )
            }
        }
        .background(Color(.systemBackground))
        .navigationTitle("Post")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.visible, for: .navigationBar)
        .task(id: route.postId) {
            if activePost == nil {
                await loadPost()
            }
        }
    }

    private func loadPost() async {
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            fetchedPost = try await app.client.getPost(id: route.postId)
        } catch let error as NagiError where error == .unauthorized {
            app.handleUnauthorized()
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}
