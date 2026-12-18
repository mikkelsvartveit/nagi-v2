import AppCore
import SwiftUI

struct SearchView: View {
    @Environment(AppModel.self) private var app
    @State private var query = ""
    @State private var results: [UserSummary] = []
    @State private var isSearching = false
    @State private var hasSearched = false
    @State private var errorMessage: String?

    var body: some View {
        NavigationStack {
            Group {
                if !hasSearched && query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    ContentUnavailableView {
                        Label("Find Friends", systemImage: "magnifyingglass")
                    } description: {
                        Text("Search by username or display name to follow people on Nagi.")
                    }
                } else if isSearching && results.isEmpty {
                    ProgressView()
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if let errorMessage, results.isEmpty {
                    ContentUnavailableView(
                        "Search Failed",
                        systemImage: "exclamationmark.triangle",
                        description: Text(errorMessage)
                    )
                } else if hasSearched && results.isEmpty {
                    ContentUnavailableView.search(text: query)
                } else {
                    List(results) { user in
                        NavigationLink(value: UserRoute(username: user.username)) {
                            HStack(spacing: 12) {
                                AvatarView(user: user, size: 44)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(user.displayName)
                                        .font(.body.weight(.medium))
                                        .foregroundStyle(.primary)
                                        .lineLimit(1)
                                    Text("@\(user.username)")
                                        .font(.footnote)
                                        .foregroundStyle(.secondary)
                                        .lineLimit(1)
                                }
                                Spacer(minLength: 8)
                                if user.isPublic {
                                    Text("Public")
                                        .font(.caption2.weight(.medium))
                                        .foregroundStyle(.secondary)
                                        .padding(.horizontal, 8)
                                        .padding(.vertical, 3)
                                        .background(Color(.tertiarySystemFill), in: Capsule())
                                }
                            }
                            .padding(.vertical, 2)
                        }
                    }
                    .listStyle(.insetGrouped)
                }
            }
            .navigationTitle("Search")
            .nagiTopBarActions()
            .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: "Username or name")
            .textInputAutocapitalization(.never)
            .autocorrectionDisabled()
            .task(id: query) {
                let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
                guard !trimmed.isEmpty else {
                    results = []
                    hasSearched = false
                    errorMessage = nil
                    return
                }
                try? await Task.sleep(for: .milliseconds(250))
                guard !Task.isCancelled else { return }
                isSearching = true
                errorMessage = nil
                defer { isSearching = false }
                do {
                    results = try await app.client.searchUsers(query: trimmed)
                    hasSearched = true
                } catch let error as NagiError where error == .unauthorized {
                    app.handleUnauthorized()
                } catch {
                    if !Task.isCancelled {
                        errorMessage = error.localizedDescription
                        hasSearched = true
                    }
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
