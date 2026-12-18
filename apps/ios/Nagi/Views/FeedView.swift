import AppCore
import SwiftUI

struct FeedView: View {
    @Environment(AppModel.self) private var app
    @State private var isNavBarVisible = true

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
                    .hideNavBarOnScroll($isNavBarVisible)
                    .refreshable {
                        await app.refreshFeed()
                    }
                }
            }
            .background(Color(.systemBackground))
            .navigationBarTitleDisplayMode(.inline)
            .toolbarVisibility(isNavBarVisible ? .visible : .hidden, for: .navigationBar)
            .toolbar {
                leadingBrandItem
            }
            .nagiTopBarActions()
            .navigationDestination(for: UserRoute.self) { route in
                UserProfileView(username: route.username)
            }
            .navigationDestination(for: PostRoute.self) { route in
                PostDetailView(route: route)
            }
        }
    }

    @ToolbarContentBuilder
    private var leadingBrandItem: some ToolbarContent {
        let label = HStack(spacing: 8) {
            NagiLogoMark(size: 28)
            Text("Nagi")
                .font(.title3.weight(.bold))
                .foregroundStyle(.primary)
        }
        .fixedSize()
        .accessibilityElement(children: .combine)

        if #available(iOS 26.0, *) {
            ToolbarItem(placement: .topBarLeading) {
                label
            }
            .sharedBackgroundVisibility(.hidden)
        } else {
            ToolbarItem(placement: .topBarLeading) {
                label
            }
        }
    }
}
