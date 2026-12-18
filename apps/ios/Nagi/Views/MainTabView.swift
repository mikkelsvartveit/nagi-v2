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

            Tab("Activity", systemImage: "bell", value: MainTab.activity) {
                ActivityView()
            }
            .badge(app.badgeCount)

            Tab("Profile", systemImage: "person.crop.circle", value: MainTab.profile) {
                ProfileView()
            }
        }
        .tabViewStyle(.sidebarAdaptable)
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

struct SettingsIconButton: View {
    @Environment(AppModel.self) private var app

    var body: some View {
        let button = Button {
            app.isSettingsPresented = true
        } label: {
            Image(systemName: "gearshape")
                .font(.system(size: 20, weight: .regular))
                .foregroundStyle(NagiTheme.accent)
                .frame(width: 44, height: 44)
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Settings")

        if #available(iOS 26.0, *) {
            button
                .glassEffect(.regular.interactive(), in: .circle)
        } else {
            button
                .background(.ultraThinMaterial, in: Circle())
                .overlay(Circle().strokeBorder(Color.primary.opacity(0.08), lineWidth: 0.5))
        }
    }
}
