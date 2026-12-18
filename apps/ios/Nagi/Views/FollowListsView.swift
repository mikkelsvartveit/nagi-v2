import AppCore
import SwiftUI

struct FollowersListView: View {
    @Environment(AppModel.self) private var app
    @State private var data: FollowersList?
    @State private var isLoading = true
    @State private var busyUserIds: Set<String> = []

    var body: some View {
        Group {
            if isLoading && data == nil {
                ProgressView()
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if let data, !data.followers.isEmpty {
                List(data.followers) { user in
                    let isFollowing = data.followingIds.contains(user.id)
                    let isPending = data.pendingFollowingIds.contains(user.id)

                    HStack(spacing: 12) {
                        HStack(spacing: 12) {
                            AvatarView(user: user, size: 42)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(user.displayName)
                                    .font(.body.weight(.medium))
                                    .foregroundStyle(.primary)
                                Text("@\(user.username)")
                                    .font(.footnote)
                                    .foregroundStyle(.secondary)
                            }
                        }
                        .background(
                            NavigationLink(value: UserRoute(username: user.username)) {
                                EmptyView()
                            }
                            .opacity(0)
                        )

                        Spacer(minLength: 8)

                        FollowBackPill(
                            isFollowing: isFollowing,
                            isPending: isPending,
                            isLoading: busyUserIds.contains(user.id)
                        ) {
                            Task { await toggleFollow(user.id, currentlyFollowing: isFollowing || isPending) }
                        }
                    }
                    .padding(.vertical, 2)
                }
                .listStyle(.insetGrouped)
                .refreshable { await load() }
            } else {
                ContentUnavailableView(
                    "No Followers Yet",
                    systemImage: "person.2",
                    description: Text("When people follow you, they'll appear here.")
                )
            }
        }
        .navigationTitle("Followers")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.visible, for: .navigationBar)
        .task { await load() }
    }

    private func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            data = try await app.client.listFollowers()
        } catch let error as NagiError where error == .unauthorized {
            app.handleUnauthorized()
        } catch {
            app.statusMessage = error.localizedDescription
        }
    }

    private func toggleFollow(_ userId: String, currentlyFollowing: Bool) async {
        busyUserIds.insert(userId)
        defer { busyUserIds.remove(userId) }
        do {
            if currentlyFollowing {
                try await app.client.unfollowUser(userId: userId)
            } else {
                _ = try await app.client.followUser(userId: userId)
            }
            await load()
            await app.refreshMyProfile()
        } catch let error as NagiError where error == .unauthorized {
            app.handleUnauthorized()
        } catch {
            app.statusMessage = error.localizedDescription
        }
    }
}

struct FollowingListView: View {
    @Environment(AppModel.self) private var app
    @State private var users: [UserSummary] = []
    @State private var isLoading = true

    var body: some View {
        Group {
            if isLoading && users.isEmpty {
                ProgressView()
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if !users.isEmpty {
                List(users) { user in
                    NavigationLink(value: UserRoute(username: user.username)) {
                        HStack(spacing: 12) {
                            AvatarView(user: user, size: 42)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(user.displayName)
                                    .font(.body.weight(.medium))
                                Text("@\(user.username)")
                                    .font(.footnote)
                                    .foregroundStyle(.secondary)
                            }
                        }
                        .padding(.vertical, 2)
                    }
                }
                .listStyle(.insetGrouped)
                .refreshable { await load() }
            } else {
                ContentUnavailableView(
                    "Not Following Anyone",
                    systemImage: "person.2",
                    description: Text("People you follow appear here.")
                )
            }
        }
        .navigationTitle("Following")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.visible, for: .navigationBar)
        .task { await load() }
    }

    private func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            users = try await app.client.listFollowing()
        } catch let error as NagiError where error == .unauthorized {
            app.handleUnauthorized()
        } catch {
            app.statusMessage = error.localizedDescription
        }
    }
}
