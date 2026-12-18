import AppCore
import SwiftUI

struct FeedView: View {
    @Environment(AppModel.self) private var app

    var body: some View {
        NavigationStack {
            Group {
                if app.isFeedLoading && app.feedPosts.isEmpty {
                    VStack(spacing: 0) {
                        topHeader
                        Spacer()
                        ProgressView()
                        Spacer()
                    }
                } else if let error = app.feedError, app.feedPosts.isEmpty {
                    VStack(spacing: 0) {
                        topHeader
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
                    }
                } else if app.feedPosts.isEmpty {
                    ScrollView {
                        topHeader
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
                        .padding(.top, 48)
                    }
                    .refreshable {
                        await app.refreshFeed()
                    }
                } else {
                    ScrollView {
                        LazyVStack(alignment: .leading, spacing: 0) {
                            topHeader
                                .padding(.bottom, 12)

                            ForEach(app.feedPosts) { post in
                                PostCardView(post: post)
                                    .padding(.bottom, 28)
                                if post.id != app.feedPosts.last?.id {
                                    Divider()
                                        .padding(.horizontal, 16)
                                        .padding(.bottom, 28)
                                }
                            }
                        }
                        .padding(.bottom, 32)
                    }
                    .refreshable {
                        await app.refreshFeed()
                    }
                }
            }
            .background(Color(.systemBackground))
            .toolbar(.hidden, for: .navigationBar)
            .navigationDestination(for: UserRoute.self) { route in
                UserProfileView(username: route.username)
            }
            .navigationDestination(for: PostRoute.self) { route in
                PostDetailView(route: route)
            }
        }
    }

    private var topHeader: some View {
        HStack(spacing: 9) {
            HStack(spacing: 9) {
                NagiLogoMark(size: 30)
                Text("Nagi")
                    .font(.title2.weight(.bold))
                    .foregroundStyle(.primary)
            }
            .accessibilityElement(children: .combine)

            Spacer()

            SettingsIconButton()
        }
        .frame(height: 44)
        .padding(.horizontal, 16)
        .padding(.top, 4)
        .padding(.bottom, 4)
    }
}
