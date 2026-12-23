import AppCore
import PhotosUI
import SwiftUI
import UIKit

enum ProfileDisplayMode: String, CaseIterable, Identifiable {
    case grid
    case stream

    var id: String { rawValue }
}

struct ProfileView: View {
    @Environment(AppModel.self) private var app
    @State private var displayMode: ProfileDisplayMode = .grid
    @State private var isEditPresented = false
    @State private var avatarPickerItem: PhotosPickerItem?
    @State private var isUploadingAvatar = false

    private let gridColumns = [
        GridItem(.flexible(), spacing: 2),
        GridItem(.flexible(), spacing: 2),
        GridItem(.flexible(), spacing: 2),
    ]

    var body: some View {
        NavigationStack {
            Group {
                if app.isProfileLoading && app.myProfile == nil {
                    ProgressView()
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if let error = app.profileError, app.myProfile == nil {
                    ContentUnavailableView {
                        Label("Couldn't Load Profile", systemImage: "person.crop.circle.badge.exclamationmark")
                    } description: {
                        Text(error)
                    } actions: {
                        Button("Try Again") {
                            Task { await app.refreshMyProfile() }
                        }
                        .buttonStyle(.borderedProminent)
                    }
                } else if let profile = app.myProfile {
                    ScrollView {
                        VStack(spacing: 0) {
                            HStack {
                                Spacer()
                                SettingsIconButton()
                            }
                            .frame(height: 44)
                            .padding(.horizontal, 16)
                            .padding(.top, 4)

                            profileHeader(profile)
                                .padding(.horizontal, 20)
                                .padding(.top, 4)
                                .padding(.bottom, 20)

                            if profile.posts.isEmpty {
                                ContentUnavailableView(
                                    "No Posts Yet",
                                    systemImage: "camera",
                                    description: Text("Photos you share appear here.")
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
                        await app.refreshMyProfile()
                    }
                }
            }
            .background(Color(.systemBackground))
            .toolbar(.hidden, for: .navigationBar)
            .sheet(isPresented: $isEditPresented) {
                if let user = app.myProfile?.user {
                    EditProfileSheet(user: user)
                }
            }
            .onChange(of: avatarPickerItem) { _, newItem in
                guard let newItem else { return }
                Task { await handleAvatarSelection(newItem) }
            }
            .navigationDestination(for: FollowListKind.self) { kind in
                switch kind {
                case .followers:
                    FollowersListView()
                case .following:
                    FollowingListView()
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

    private func profileHeader(_ profile: MyProfile) -> some View {
        VStack(spacing: 14) {
            let uploading = isUploadingAvatar
            PhotosPicker(selection: $avatarPickerItem, matching: .images) {
                ZStack(alignment: .bottomTrailing) {
                    AvatarView(user: profile.user, size: 88)
                        .overlay {
                            if uploading {
                                Circle()
                                    .fill(.black.opacity(0.45))
                                    .overlay(ProgressView().tint(.white))
                            }
                        }

                    Image(systemName: "camera.fill")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundStyle(.white)
                        .frame(width: 28, height: 28)
                        .background(NagiTheme.accent, in: Circle())
                        .overlay(Circle().stroke(Color(.systemBackground), lineWidth: 2))
                }
            }
            .buttonStyle(.plain)
            .disabled(isUploadingAvatar)
            .accessibilityLabel("Change profile photo")

            VStack(spacing: 3) {
                Text(profile.user.displayName)
                    .font(.title3.weight(.bold))
                if !profile.user.name.isEmpty {
                    Text("@\(profile.user.username)")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
            }

            if !profile.user.bio.isEmpty {
                Text(profile.user.bio)
                    .font(.subheadline)
                    .foregroundStyle(.primary)
                    .multilineTextAlignment(.center)
                    .lineSpacing(2)
                    .frame(maxWidth: 300)
            }

            HStack(spacing: 28) {
                statBlock(value: profile.postCount, label: "Posts")

                NavigationLink(value: FollowListKind.followers) {
                    statBlock(value: profile.followersCount, label: "Followers")
                }
                .buttonStyle(.plain)

                NavigationLink(value: FollowListKind.following) {
                    statBlock(value: profile.followingCount, label: "Following")
                }
                .buttonStyle(.plain)
            }
            .padding(.top, 4)

            Button {
                isEditPresented = true
            } label: {
                Text("Edit Profile")
                    .font(.subheadline.weight(.medium))
                    .padding(.horizontal, 14)
            }
            .buttonStyle(.bordered)
            .buttonBorderShape(.capsule)
            .controlSize(.small)
        }
    }

    private func statBlock(value: Int, label: String) -> some View {
        VStack(spacing: 2) {
            Text("\(value)")
                .font(.headline.monospacedDigit())
                .foregroundStyle(.primary)
            Text(label)
                .font(.caption)
                .foregroundStyle(.secondary)
        }
        .frame(minWidth: 64)
    }

    private func handleAvatarSelection(_ item: PhotosPickerItem) async {
        defer { avatarPickerItem = nil }
        isUploadingAvatar = true
        defer { isUploadingAvatar = false }

        do {
            guard let rawData = try await item.loadTransferable(type: Data.self) else { return }
            let upload = prepareUploadImage(from: rawData, filename: "avatar.jpg")
            try await app.uploadAvatar(upload)
        } catch {
            app.statusMessage = error.localizedDescription
        }
    }
}

struct PhotoGridSection: View {
    let posts: [PostView]
    let columns: [GridItem]

    var body: some View {
        LazyVGrid(columns: columns, spacing: 2) {
            ForEach(posts) { post in
                NavigationLink(value: PostRoute(postId: post.id, initialPost: post)) {
                    Color(.tertiarySystemFill)
                        .aspectRatio(1, contentMode: .fit)
                        .overlay {
                            if let first = post.images.first {
                                NagiImageView(key: first.key, thumb: true, contentMode: .fill)
                            }
                        }
                        .clipped()
                        .overlay(alignment: .topTrailing) {
                            if post.images.count > 1 {
                                Image(systemName: "square.fill.on.square.fill")
                                    .font(.caption2)
                                    .foregroundStyle(.white)
                                    .shadow(color: .black.opacity(0.45), radius: 3, y: 1)
                                    .padding(6)
                            }
                        }
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
        }
        .padding(.bottom, 32)
    }
}

struct EditProfileSheet: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    @State private var name: String
    @State private var bio: String
    @State private var isSaving = false
    @State private var errorMessage: String?

    init(user: UserSummary) {
        self._name = State(initialValue: user.name)
        self._bio = State(initialValue: user.bio)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Display Name") {
                    TextField("Display name", text: $name)
                        .textContentType(.name)
                        .onChange(of: name) { _, newValue in
                            if newValue.count > NagiConstants.maxNameLength {
                                name = String(newValue.prefix(NagiConstants.maxNameLength))
                            }
                        }
                }

                Section {
                    TextField("Write a short bio…", text: $bio, axis: .vertical)
                        .lineLimit(3 ... 6)
                        .onChange(of: bio) { _, newValue in
                            if newValue.count > NagiConstants.maxBioLength {
                                bio = String(newValue.prefix(NagiConstants.maxBioLength))
                            }
                        }
                } header: {
                    Text("Bio")
                } footer: {
                    Text("\(bio.count) / \(NagiConstants.maxBioLength)")
                        .monospacedDigit()
                }

                if let errorMessage {
                    Section {
                        Text(errorMessage)
                            .foregroundStyle(.red)
                            .font(.footnote)
                    }
                }
            }
            .navigationTitle("Edit Profile")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button {
                        Task { await save() }
                    } label: {
                        if isSaving {
                            ProgressView()
                        } else {
                            Text("Save").fontWeight(.semibold)
                        }
                    }
                    .disabled(isSaving)
                }
            }
        }
    }

    private func save() async {
        isSaving = true
        errorMessage = nil
        defer { isSaving = false }
        do {
            try await app.saveProfile(ProfileUpdate(name: name, bio: bio))
            dismiss()
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}

struct SettingsSheet: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    @State private var isPublic = false
    @State private var emailNewPosts = true
    @State private var isUpdatingPrivacy = false
    @State private var isUpdatingEmail = false
    @State private var confirmSignOut = false

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Toggle("Public Profile", isOn: Binding(
                        get: { isPublic },
                        set: { next in
                            isPublic = next
                            Task { await updatePublic(next) }
                        }
                    ))
                    .disabled(isUpdatingPrivacy)
                } header: {
                    Text("Privacy")
                } footer: {
                    Text("When turned on, anyone can follow you and view your posts without approval.")
                }

                if app.myProfile?.emailEnabled == true || app.viewer?.emailEnabled == true {
                    Section {
                        Toggle("New Post Emails", isOn: Binding(
                            get: { emailNewPosts },
                            set: { next in
                                emailNewPosts = next
                                Task { await updateEmail(next) }
                            }
                        ))
                        .disabled(isUpdatingEmail)
                    } header: {
                        Text("Notifications")
                    } footer: {
                        Text("Receive an email when someone you follow shares a new post.")
                    }
                }

                Section("Appearance") {
                    Picker("Theme", selection: Binding(
                        get: { app.appearance },
                        set: { app.setAppearance($0) }
                    )) {
                        ForEach(AppearanceMode.allCases) { mode in
                            Text(mode.label).tag(mode)
                        }
                    }
                    .pickerStyle(.segmented)
                }

                Section("Safety & Support") {
                    NavigationLink("Blocked Accounts") { BlockedAccountsView() }
                    Link("Privacy & Community Rules", destination: NagiSupport.policy)
                    Link("nagi@mikkelsvartveit.com", destination: NagiSupport.email)
                        .textSelection(.enabled)
                }

                Section("Account") {
                    LabeledContent("Server") {
                        Text(URL(string: app.serverURL)?.host ?? app.serverURL)
                            .foregroundStyle(.secondary)
                    }

                    Button("Sign Out", role: .destructive) {
                        confirmSignOut = true
                    }
                    NavigationLink {
                        DeleteAccountView()
                    } label: {
                        Text("Delete Account").foregroundStyle(.red)
                    }
                }
            }
            .navigationTitle("Settings")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                }
            }
            .onAppear {
                if let profile = app.myProfile {
                    isPublic = profile.user.isPublic
                    emailNewPosts = profile.emailNewPosts
                }
            }
            .confirmationDialog(
                "Sign out of Nagi?",
                isPresented: $confirmSignOut,
                titleVisibility: .visible
            ) {
                Button("Sign Out", role: .destructive) {
                    Task {
                        await app.signOut()
                        dismiss()
                    }
                }
                Button("Cancel", role: .cancel) {}
            }
        }
    }

    private func updatePublic(_ value: Bool) async {
        isUpdatingPrivacy = true
        defer { isUpdatingPrivacy = false }
        do {
            try await app.saveProfile(ProfileUpdate(isPublic: value))
        } catch {
            isPublic = app.myProfile?.user.isPublic ?? !value
            app.statusMessage = error.localizedDescription
        }
    }

    private func updateEmail(_ value: Bool) async {
        isUpdatingEmail = true
        defer { isUpdatingEmail = false }
        do {
            try await app.saveProfile(ProfileUpdate(emailNewPosts: value))
        } catch {
            emailNewPosts = app.myProfile?.emailNewPosts ?? !value
            app.statusMessage = error.localizedDescription
        }
    }
}

func prepareUploadImage(from data: Data, filename: String) -> UploadImage {
    if let uiImage = UIImage(data: data),
       let jpeg = uiImage.jpegData(compressionQuality: 0.88)
    {
        return UploadImage(data: jpeg, filename: filename, mimeType: "image/jpeg")
    }
    return UploadImage(data: data, filename: filename, mimeType: "image/jpeg")
}
