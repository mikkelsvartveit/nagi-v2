import AppCore
import SwiftUI

struct PostCardView: View {
    @Environment(AppModel.self) private var app
    let post: PostView
    var onDeleted: (() -> Void)?

    @State private var currentPage = 0
    @State private var showHeartOverlay = false
    @State private var likeBounceTrigger = 0
    @State private var isSharePresented = false
    @State private var isDeletePresented = false
    @State private var isDeleting = false

    private var isOwner: Bool {
        app.currentUserId == post.user.id
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            header
                .padding(.horizontal, 16)
                .padding(.bottom, 10)

            mediaCarousel

            actionBar
                .padding(.horizontal, 16)
                .padding(.top, 10)

            footer
                .padding(.horizontal, 16)
                .padding(.top, 6)
        }
        .sheet(isPresented: $isSharePresented) {
            SharePostSheet(post: post)
        }
        .confirmationDialog(
            "Delete this post?",
            isPresented: $isDeletePresented,
            titleVisibility: .visible
        ) {
            Button("Delete Post", role: .destructive) {
                Task {
                    isDeleting = true
                    defer { isDeleting = false }
                    do {
                        try await app.deletePost(post.id)
                        onDeleted?()
                    } catch {
                        app.statusMessage = error.localizedDescription
                    }
                }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("This permanently deletes the post and its photos.")
        }
    }

    private var header: some View {
        HStack(spacing: 10) {
            NavigationLink(value: UserRoute(username: post.user.username)) {
                HStack(spacing: 10) {
                    AvatarView(user: post.user, size: 36)
                    VStack(alignment: .leading, spacing: 1) {
                        Text(post.user.username)
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(.primary)
                            .lineLimit(1)
                        if !post.location.isEmpty {
                            Text(post.location)
                                .font(.caption)
                                .foregroundStyle(.secondary)
                                .lineLimit(1)
                        }
                    }
                }
            }
            .buttonStyle(.plain)

            Spacer(minLength: 8)

            if isOwner {
                Menu {
                    Button {
                        isSharePresented = true
                    } label: {
                        Label("Share Link", systemImage: "square.and.arrow.up")
                    }
                    Divider()
                    Button(role: .destructive) {
                        isDeletePresented = true
                    } label: {
                        Label("Delete Post", systemImage: "trash")
                    }
                } label: {
                    Image(systemName: "ellipsis")
                        .font(.subheadline.weight(.medium))
                        .foregroundStyle(.secondary)
                        .frame(width: 32, height: 32)
                        .contentShape(Rectangle())
                }
                .disabled(isDeleting)
                .accessibilityLabel("Post options")
            }
        }
    }

    private var mediaCarousel: some View {
        GeometryReader { geo in
            let width = geo.size.width
            let height = width * post.tallestHeightToWidthRatio

            ZStack {
                TabView(selection: $currentPage) {
                    ForEach(Array(post.images.enumerated()), id: \.element.key) { index, image in
                        NagiImageView(key: image.key, thumb: false, contentMode: .fit)
                            .frame(width: width, height: height)
                            .background(Color(.secondarySystemBackground))
                            .clipped()
                            .contentShape(Rectangle())
                            .onTapGesture(count: 2) {
                                triggerDoubleTapLike()
                            }
                            .onTapGesture(count: 1) {
                                app.lightbox = LightboxPresentation(
                                    images: post.images,
                                    initialIndex: index
                                )
                            }
                            .tag(index)
                    }
                }
                .tabViewStyle(.page(indexDisplayMode: .never))
                .frame(width: width, height: height)

                if showHeartOverlay {
                    Image(systemName: "heart.fill")
                        .font(.system(size: 82, weight: .semibold))
                        .foregroundStyle(.white)
                        .shadow(color: .black.opacity(0.32), radius: 14, y: 4)
                        .transition(.scale(scale: 0.4).combined(with: .opacity))
                        .allowsHitTesting(false)
                }

                if post.images.count > 1 {
                    VStack {
                        HStack {
                            Spacer()
                            Text("\(currentPage + 1) / \(post.images.count)")
                                .font(.caption2.weight(.semibold).monospacedDigit())
                                .foregroundStyle(.white)
                                .padding(.horizontal, 9)
                                .padding(.vertical, 4)
                                .background(.black.opacity(0.55), in: Capsule())
                                .padding(12)
                        }
                        Spacer()
                    }
                    .allowsHitTesting(false)
                }
            }
        }
        .aspectRatio(1.0 / post.tallestHeightToWidthRatio, contentMode: .fit)
    }

    private var actionBar: some View {
        HStack(spacing: 16) {
            Button {
                likeBounceTrigger += 1
                Task { await app.toggleLike(for: post) }
            } label: {
                Image(systemName: post.liked ? "heart.fill" : "heart")
                    .font(.system(size: 22, weight: .regular))
                    .foregroundStyle(post.liked ? NagiTheme.heart : .primary)
                    .symbolEffect(.bounce, value: likeBounceTrigger)
                    .frame(minWidth: 28, minHeight: 28)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .sensoryFeedback(.impact(weight: .light), trigger: likeBounceTrigger)
            .accessibilityLabel(post.liked ? "Unlike" : "Like")

            if isOwner {
                Button {
                    isSharePresented = true
                } label: {
                    Image(systemName: "square.and.arrow.up")
                        .font(.system(size: 21, weight: .regular))
                        .foregroundStyle(.primary)
                        .frame(minWidth: 28, minHeight: 28)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Share post")
            }

            Spacer()

            if post.images.count > 1 {
                HStack(spacing: 5) {
                    ForEach(0 ..< post.images.count, id: \.self) { index in
                        Circle()
                            .fill(index == currentPage ? NagiTheme.accent : Color.secondary.opacity(0.32))
                            .frame(width: 6, height: 6)
                            .animation(.easeInOut(duration: 0.15), value: currentPage)
                    }
                }
                .accessibilityHidden(true)
            }
        }
    }

    private var footer: some View {
        VStack(alignment: .leading, spacing: 5) {
            if !post.caption.isEmpty {
                Text(post.caption)
                    .font(.body)
                    .foregroundStyle(.primary)
                    .lineSpacing(3)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Text(post.formattedLongDate)
                .font(.footnote)
                .foregroundStyle(.secondary)
        }
    }

    private func triggerDoubleTapLike() {
        likeBounceTrigger += 1
        Task { await app.ensureLiked(for: post) }
        withAnimation(.spring(response: 0.28, dampingFraction: 0.62)) {
            showHeartOverlay = true
        }
        Task {
            try? await Task.sleep(for: .milliseconds(720))
            withAnimation(.easeOut(duration: 0.22)) {
                showHeartOverlay = false
            }
        }
    }
}
