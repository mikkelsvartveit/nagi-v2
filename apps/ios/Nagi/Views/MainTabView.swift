import AppCore
import SwiftUI

struct MainTabView: View {
    @Environment(AppModel.self) private var app

    var body: some View {
        @Bindable var app = app

        TabView(selection: $app.selectedTab) {
            Tab("Feed", systemImage: "house", value: MainTab.feed) {
                FeedView()
            }

            Tab("Search", systemImage: "magnifyingglass", value: MainTab.search) {
                SearchView()
            }

            Tab("Create", systemImage: "plus.app", value: MainTab.create) {
                CreatePostView()
            }

            Tab("Profile", systemImage: "person.crop.circle", value: MainTab.profile) {
                ProfileView()
            }
        }
        .tabViewStyle(.sidebarAdaptable)
        .sheet(isPresented: $app.isActivityPresented) {
            ActivityView(isSheet: true)
        }
        .sheet(isPresented: $app.isSettingsPresented) {
            SettingsSheet()
        }
        .fullScreenCover(item: $app.lightbox) { presentation in
            PhotoLightboxView(presentation: presentation)
        }
        .alert(
            "Notice",
            isPresented: Binding(
                get: { app.statusMessage != nil },
                set: { if !$0 { app.statusMessage = nil } }
            )
        ) {
            Button("OK", role: .cancel) {
                app.statusMessage = nil
            }
        } message: {
            Text(app.statusMessage ?? "")
        }
    }
}

private struct NagiTopBarActionsModifier: ViewModifier {
    @Environment(AppModel.self) private var app

    func body(content: Content) -> some View {
        content.toolbar {
            ToolbarItemGroup(placement: .topBarTrailing) {
                Button {
                    app.isActivityPresented = true
                } label: {
                    Image(systemName: app.badgeCount > 0 ? "bell.badge" : "bell")
                        .symbolRenderingMode(.palette)
                        .foregroundStyle(
                            app.badgeCount > 0 ? Color.red : NagiTheme.accent,
                            NagiTheme.accent
                        )
                }
                .accessibilityLabel(app.badgeCount > 0 ? "Activity, \(app.badgeCount) unread" : "Activity")

                Button {
                    app.isSettingsPresented = true
                } label: {
                    Image(systemName: "gearshape")
                }
                .accessibilityLabel("Settings")
            }
        }
    }
}

extension View {
    func nagiTopBarActions() -> some View {
        modifier(NagiTopBarActionsModifier())
    }
}
