import AppCore
import SwiftUI

struct ActivityView: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    var isSheet: Bool = false

    @State private var path = NavigationPath()
    @State private var busyFollowIds: Set<String> = []
    @State private var busyFollowUserIds: Set<String> = []

    private enum RecentEntry: Identifiable {
        case follow(ActivityFollowItem)
        case like(ActivityLikeItem)

        var id: String {
            switch self {
            case let .follow(item): "follow-\(item.id)"
            case let .like(item): "like-\(item.id)"
            }
        }

        var createdAt: String {
            switch self {
            case let .follow(item): item.createdAt
            case let .like(item): item.createdAt
            }
        }
    }

    var body: some View {
        NavigationStack(path: $path) {
            Group {
                if app.isActivityLoading && app.activity == nil {
                    ProgressView()
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if let error = app.activityError, app.activity == nil {
                    ContentUnavailableView {
                        Label("Couldn't Load Activity", systemImage: "bell.slash")
                    } description: {
                        Text(error)
                    } actions: {
                        Button("Try Again") {
                            Task { await app.refreshActivity() }
                        }
                        .buttonStyle(.borderedProminent)
                    }
                } else if let activity = app.activity, !activity.isEmpty {
                    activityList(activity)
                } else {
                    ContentUnavailableView(
                        "No Activity Yet",
                        systemImage: "bell",
                        description: Text("Follow requests, new followers, and likes on your posts appear here.")
                    )
                }
            }
            .navigationTitle("Activity")
            .navigationBarTitleDisplayMode(isSheet ? .inline : .large)
            .toolbar {
                if isSheet {
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Done") { dismiss() }
                    }
                }
            }
            .task {
                await app.refreshActivity(markRead: true)
            }
            .navigationDestination(for: UserRoute.self) { route in
                UserProfileView(username: route.username)
            }
            .navigationDestination(for: PostRoute.self) { route in
                PostDetailView(route: route)
            }
        }
    }

    private func activityList(_ activity: ActivityFeed) -> some View {
        let recentEntries: [RecentEntry] = (
            activity.recentFollows.map { RecentEntry.follow($0) }
                + activity.recentLikes.map { RecentEntry.like($0) }
        ).sorted { lhs, rhs in
            let lDate = NagiFormatters.parseISODate(lhs.createdAt) ?? .distantPast
            let rDate = NagiFormatters.parseISODate(rhs.createdAt) ?? .distantPast
            return lDate > rDate
        }

        return List {
            if !activity.pendingRequests.isEmpty {
                Section("Follow Requests") {
                    ForEach(activity.pendingRequests) { request in
                        followRequestRow(request)
                    }
                }
            }

            if !recentEntries.isEmpty {
                Section("Recent") {
                    ForEach(recentEntries) { entry in
                        switch entry {
                        case let .follow(item):
                            followEventRow(item, activity: activity)
                        case let .like(item):
                            likeEventRow(item)
                        }
                    }
                }
            }
        }
        .listStyle(.insetGrouped)
        .refreshable {
            await app.refreshActivity(markRead: true)
        }
    }

    private func followRequestRow(_ request: ActivityFollowItem) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Button {
                path.append(UserRoute(username: request.user.username))
            } label: {
                HStack(spacing: 12) {
                    AvatarView(user: request.user, size: 42)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(request.user.displayName)
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(.primary)
                        Text("@\(request.user.username) · \(NagiFormatters.shortDate(from: request.createdAt))")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                    Spacer()
                    Image(systemName: "chevron.right")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(.tertiary)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)

            HStack(spacing: 8) {
                Button {
                    Task { await respond(request.id, accept: true) }
                } label: {
                    Text("Accept")
                        .font(.subheadline.weight(.semibold))
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(.borderedProminent)
                .controlSize(.small)
                .disabled(busyFollowIds.contains(request.id))

                Button {
                    Task { await respond(request.id, accept: false) }
                } label: {
                    Text("Decline")
                        .font(.subheadline.weight(.medium))
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(.bordered)
                .controlSize(.small)
                .disabled(busyFollowIds.contains(request.id))
            }
        }
        .padding(.vertical, 4)
    }

    private func followEventRow(_ item: ActivityFollowItem, activity: ActivityFeed) -> some View {
        let isFollowing = activity.followingIds.contains(item.user.id)
        let isPending = activity.pendingFollowingIds.contains(item.user.id)

        return HStack(spacing: 12) {
            Button {
                path.append(UserRoute(username: item.user.username))
            } label: {
                HStack(spacing: 12) {
                    AvatarView(user: item.user, size: 42)
                    VStack(alignment: .leading, spacing: 2) {
                        (Text(item.user.displayName).fontWeight(.semibold) + Text(" started following you"))
                            .font(.subheadline)
                            .foregroundStyle(.primary)
                            .lineLimit(2)
                        Text(NagiFormatters.shortDate(from: item.createdAt))
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                    Spacer(minLength: 4)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)

            FollowBackPill(
                isFollowing: isFollowing,
                isPending: isPending,
                isLoading: busyFollowUserIds.contains(item.user.id)
            ) {
                Task { await toggleFollow(userId: item.user.id, currentlyFollowing: isFollowing || isPending) }
            }
        }
        .padding(.vertical, 2)
    }

    private func likeEventRow(_ item: ActivityLikeItem) -> some View {
        HStack(spacing: 12) {
            Button {
                path.append(UserRoute(username: item.user.username))
            } label: {
                HStack(spacing: 12) {
                    AvatarView(user: item.user, size: 42)
                    VStack(alignment: .leading, spacing: 2) {
                        (Text(item.user.displayName).fontWeight(.semibold) + Text(" liked your post"))
                            .font(.subheadline)
                            .foregroundStyle(.primary)
                            .lineLimit(2)
                        Text(NagiFormatters.shortDate(from: item.createdAt))
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                    Spacer(minLength: 4)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)

            Button {
                path.append(PostRoute(postId: item.post.id))
            } label: {
                Color(.tertiarySystemFill)
                    .frame(width: 44, height: 44)
                    .overlay {
                        if let first = item.post.images.first {
                            NagiImageView(key: first.key, thumb: true, contentMode: .fill)
                        } else {
                            Image(systemName: "photo")
                                .foregroundStyle(.tertiary)
                        }
                    }
                    .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
            }
            .buttonStyle(.plain)
            .accessibilityLabel("View liked post")
        }
        .padding(.vertical, 2)
    }

    private func respond(_ followId: String, accept: Bool) async {
        busyFollowIds.insert(followId)
        defer { busyFollowIds.remove(followId) }
        await app.respondToFollowRequest(followId: followId, accept: accept)
    }

    private func toggleFollow(userId: String, currentlyFollowing: Bool) async {
        busyFollowUserIds.insert(userId)
        defer { busyFollowUserIds.remove(userId) }
        do {
            if currentlyFollowing {
                try await app.client.unfollowUser(userId: userId)
            } else {
                _ = try await app.client.followUser(userId: userId)
            }
            await app.refreshActivity(markRead: false)
            await app.refreshMyProfile()
        } catch let error as NagiError where error == .unauthorized {
            app.handleUnauthorized()
        } catch {
            app.statusMessage = error.localizedDescription
        }
    }
}

struct FollowBackPill: View {
    let isFollowing: Bool
    let isPending: Bool
    let isLoading: Bool
    let action: () -> Void

    var body: some View {
        if isFollowing || isPending {
            Button(action: action) {
                Text(isFollowing ? "Following" : "Requested")
                    .font(.caption.weight(.semibold))
            }
            .buttonStyle(.bordered)
            .controlSize(.small)
            .disabled(isLoading)
        } else {
            Button(action: action) {
                Text("Follow Back")
                    .font(.caption.weight(.semibold))
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.small)
            .disabled(isLoading)
        }
    }
}
