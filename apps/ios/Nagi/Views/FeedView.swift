import AppCore
import SwiftUI

struct FeedView: View {
    @Environment(AppModel.self) private var app

    var body: some View {
        NavigationStack {
            Group {
                if app.isFeedLoading && app.feedPosts.isEmpty {
                    ProgressView()
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if let error = app.feedError, app.feedPosts.isEmpty {
                    ContentUnavailableView {
                        Label("Couldn't Load Feed", systemImage: "wifi.exclamationmark")
                    } description: {
                        Text(error)
                    } actions: {
                        Button("Try Again") {
                            Task { await app.refreshFeed() }
                        }
                        .buttonStyle(.borderedProminent)
                    }
                } else if app.feedPosts.isEmpty {
                    ContentUnavailableView {
                        Label("Your Feed Is Empty", systemImage: "photo.on.rectangle.angled")
                    } description: {
                        Text("Follow friends or share your first photo to see posts here.")
                    } actions: {
                        Button("Find People") {
                            app.selectedTab = .search
                        }
                        .buttonStyle(.borderedProminent)
                    }
                } else {
                    ScrollView {
                        LazyVStack(spacing: 28) {
                            ForEach(app.feedPosts) { post in
                                PostCardView(post: post)
                                if post.id != app.feedPosts.last?.id {
                                    Divider()
                                        .padding(.horizontal, 16)
                                }
                            }
                        }
                        .padding(.top, 12)
                        .padding(.bottom, 32)
                    }
                    .refreshable {
                        await app.refreshFeed()
                    }
                }
            }
            .background(Color(.systemBackground))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .principal) {
                    HStack(spacing: 7) {
                        NagiLogoMark(size: 24)
                        Text("Nagi")
                            .font(.headline.weight(.bold))
                    }
                    .accessibilityElement(children: .combine)
                }
                ToolbarItem(placement: .primaryAction) {
                    Button {
                        app.isComposerPresented = true
                    } label: {
                        Image(systemName: "plus")
                    }
                    .accessibilityLabel("New post")
                }
            }
            .navigationDestination(for: UserRoute.self) { route in
                UserProfileView(username: route.username)
            }
            .navigationDestination(for: PostRoute.self) { route in
                PostDetailView(route: route)
            }
        }
    }
}
