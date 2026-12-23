import AppCore
import SwiftUI

struct UserProfileView: View {
    @Environment(AppModel.self) private var app
    let username: String

    @State private var profile: UserProfile?
    @State private var isLoading = true
    @State private var errorMessage: String?
    @State private var isUpdatingFollow = false
    @State private var displayMode: ProfileDisplayMode = .grid

    private let gridColumns = [
        GridItem(.flexible(), spacing: 2),
        GridItem(.flexible(), spacing: 2),
        GridItem(.flexible(), spacing: 2),
    ]

    var body: some View {
        Group {
            if isLoading && profile == nil {
                ProgressView()
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if let errorMessage, profile == nil {
                ContentUnavailableView {
                    Label("User Not Found", systemImage: "person.slash")
                } description: {
                    Text(errorMessage)
                }
            } else if let profile {
                ScrollView {
                    VStack(spacing: 0) {
                        header(profile)
                            .padding(.horizontal, 20)
                            .padding(.top, 16)
                            .padding(.bottom, 20)

                        if !profile.canViewPosts {
                            ContentUnavailableView(
                                "This Account Is Private",
                                systemImage: "lock.fill",
                                description: Text("Follow @\(profile.profileUser.username) to see their posts.")
                            )
                            .padding(.top, 24)
                        } else if profile.posts.isEmpty {
                            ContentUnavailableView(
                                "No Posts Yet",
                                systemImage: "camera",
                                description: Text("This user hasn't shared any photos yet.")
                            )
                            .padding(.top, 24)
                        } else {
                            Picker("Layout", selection: $displayMode) {
                                Image(systemName: "square.grid.3x3")
                                    .accessibilityLabel("Grid")
                                    .tag(ProfileDisplayMode.grid)
                                Image(systemName: "rectangle.grid.1x2")
                                    .accessibilityLabel("Stream")
                                    .tag(ProfileDisplayMode.stream)
                            }
                            .pickerStyle(.segmented)
                            .padding(.horizontal, 16)
                            .padding(.bottom, 16)

                            if displayMode == .grid {
                                PhotoGridSection(posts: profile.posts, columns: gridColumns)
                            } else {
                                LazyVStack(spacing: 28) {
                                    ForEach(profile.posts) { post in
                                        PostCardView(post: post)
                                        if post.id != profile.posts.last?.id {
                                            Divider().padding(.horizontal, 16)
                                        }
                                    }
                                }
                                .padding(.bottom, 32)
                            }
                        }
                    }
                }
                .refreshable {
                    await loadProfile()
                }
            }
        }
        .background(Color(.systemBackground))
        .navigationTitle("@\(username)")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.visible, for: .navigationBar)
        .toolbar {
            if let profile, !profile.isOwnProfile {
                ToolbarItem(placement: .topBarTrailing) {
                    SafetyMenu(user: profile.profileUser)
                }
            }
        }
        .task(id: username) {
            await loadProfile()
        }
    }

    private func header(_ profile: UserProfile) -> some View {
        VStack(spacing: 12) {
            AvatarView(user: profile.profileUser, size: 84)

            VStack(spacing: 3) {
                Text(profile.profileUser.displayName)
                    .font(.title3.weight(.bold))
                if !profile.profileUser.name.isEmpty {
                    Text("@\(profile.profileUser.username)")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
            }

            if !profile.profileUser.bio.isEmpty {
                Text(profile.profileUser.bio)
                    .font(.subheadline)
                    .multilineTextAlignment(.center)
                    .lineSpacing(2)
                    .frame(maxWidth: 300)
            }

            if profile.canViewPosts {
                VStack(spacing: 2) {
                    Text("\(profile.postCount)")
                        .font(.headline.monospacedDigit())
                    Text(profile.postCount == 1 ? "Post" : "Posts")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                .padding(.top, 2)
            }

            if !profile.isOwnProfile {
                followButton(for: profile)
                    .padding(.top, 4)
            }
        }
    }

    @ViewBuilder
    private func followButton(for profile: UserProfile) -> some View {
        if let follow = profile.follow {
            Button {
                Task { await toggleFollow(profile) }
            } label: {
                Text(follow.accepted ? "Following" : "Requested")
                    .font(.subheadline.weight(.semibold))
                    .padding(.horizontal, 16)
            }
            .buttonStyle(.bordered)
            .buttonBorderShape(.capsule)
            .controlSize(.small)
            .disabled(isUpdatingFollow)
        } else {
            Button {
                Task { await toggleFollow(profile) }
            } label: {
                Text("Follow")
                    .font(.subheadline.weight(.semibold))
                    .padding(.horizontal, 20)
            }
            .buttonStyle(.borderedProminent)
            .buttonBorderShape(.capsule)
            .controlSize(.small)
            .disabled(isUpdatingFollow)
        }
    }

    private func loadProfile() async {
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            profile = try await app.client.getUserProfile(username: username)
        } catch let error as NagiError where error == .unauthorized {
            app.handleUnauthorized()
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    private func toggleFollow(_ current: UserProfile) async {
        isUpdatingFollow = true
        defer { isUpdatingFollow = false }
        do {
            if current.follow != nil {
                try await app.client.unfollowUser(userId: current.profileUser.id)
            } else {
                _ = try await app.client.followUser(userId: current.profileUser.id)
            }
            await loadProfile()
            await app.refreshMyProfile()
            await app.refreshFeed()
        } catch let error as NagiError where error == .unauthorized {
            app.handleUnauthorized()
        } catch {
            app.statusMessage = error.localizedDescription
        }
    }
}
