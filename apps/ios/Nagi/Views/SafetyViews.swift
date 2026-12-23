import AppCore
import SwiftUI

enum NagiSupport {
    static let policy = URL(string: "https://nagi.social/privacy.html")!
    static let email = URL(string: "mailto:nagi@mikkelsvartveit.com")!
}

struct SafetyMenu: View {
    @Environment(AppModel.self) private var app
    let user: UserSummary
    var postId: String?
    @State private var reporting = false
    @State private var blocking = false
    @State private var busy = false

    var body: some View {
        Menu {
            Button(postId == nil ? "Report Account" : "Report Post", systemImage: "flag") {
                reporting = true
            }
            Button("Block @\(user.username)", systemImage: "person.slash", role: .destructive) {
                blocking = true
            }
        } label: {
            Image(systemName: "ellipsis")
                .frame(width: 44, height: 44)
                .contentShape(Rectangle())
        }
        .disabled(busy)
        .accessibilityLabel(postId == nil ? "Account options" : "Post options")
        .confirmationDialog("Why are you reporting this \(postId == nil ? "account" : "post")?",
                            isPresented: $reporting, titleVisibility: .visible) {
            ForEach(reportReasons, id: \.self) { reason in
                Button(reason) {
                    perform {
                        try await app.client.reportContent(userId: user.id, postId: postId, reason: reason)
                        app.statusMessage = "Report received for review. To hide this account, choose Block from the same menu."
                    }
                }
            }
        } message: {
            Text("Select a reason to send a report to your server’s moderator. Your identity won’t be shared with @\(user.username).")
        }
        .confirmationDialog("Block @\(user.username)?", isPresented: $blocking, titleVisibility: .visible) {
            Button("Block", role: .destructive) { perform { try await app.block(user) } }
        } message: {
            Text("You won’t see each other’s profiles or posts in Nagi. Mutual likes, follows and requests will be removed. Public links still work when signed out.")
        }
    }

    private func perform(_ action: @escaping @MainActor () async throws -> Void) {
        busy = true
        Task {
            defer { busy = false }
            do { try await action() }
            catch NagiError.unauthorized { app.handleUnauthorized() }
            catch { app.statusMessage = error.localizedDescription }
        }
    }
}

struct BlockedAccountsView: View {
    @Environment(AppModel.self) private var app
    @State private var accounts: [BlockedUser]?
    @State private var errorMessage: String?

    var body: some View {
        List {
            if let errorMessage { Text(errorMessage).foregroundStyle(.red) }
            if let accounts {
                if accounts.isEmpty {
                    ContentUnavailableView("No Blocked Accounts", systemImage: "person.slash",
                        description: Text("You can block someone from their profile or a post."))
                }
                ForEach(accounts) { account in
                    HStack {
                        Text("@\(account.username)")
                        Spacer()
                        Button("Unblock") {
                            Task {
                                do {
                                    try await app.client.setBlock(userId: account.id, blocked: false)
                                    self.accounts?.removeAll { $0.id == account.id }
                                    errorMessage = nil
                                } catch { errorMessage = error.localizedDescription }
                            }
                        }
                        .buttonStyle(.bordered)
                    }
                }
            } else if errorMessage == nil {
                ProgressView()
            }
        }
        .navigationTitle("Blocked Accounts")
        .task {
            do { accounts = try await app.client.listBlocked() }
            catch { errorMessage = error.localizedDescription }
        }
    }
}

struct DeleteAccountView: View {
    @Environment(AppModel.self) private var app
    @State private var password = ""
    @State private var confirming = false
    @State private var deleting = false
    @State private var errorMessage: String?

    var body: some View {
        Form {
            Section {
                Text("Deleting your account permanently removes your profile, photos, posts, likes and follows. Shared links stop working. You’ll be signed out on every device.")
                Text("Copies others have saved or received by email may remain.")
            }
            Section("Confirm your password") {
                SecureField("Current password", text: $password).textContentType(.password)
                if let errorMessage { Text(errorMessage).foregroundStyle(.red) }
            }
            Button("Delete Account", role: .destructive) { confirming = true }
                .disabled(password.isEmpty || deleting)
                .confirmationDialog("Permanently delete your account? This can’t be undone.",
                                    isPresented: $confirming, titleVisibility: .visible) {
                    Button("Delete Permanently", role: .destructive) {
                        deleting = true
                        Task {
                            defer { deleting = false }
                            do {
                                try await app.client.deleteAccount(password: password)
                                await app.clearSession()
                            } catch NagiError.unauthorized { app.handleUnauthorized() }
                            catch { errorMessage = error.localizedDescription }
                        }
                    }
                }
        }
        .navigationTitle("Delete Account")
        .interactiveDismissDisabled(deleting)
    }
}
