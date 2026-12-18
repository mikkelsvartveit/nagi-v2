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

            Tab("Activity", systemImage: "bell", value: MainTab.activity) {
                ActivityView()
            }
            .badge(app.badgeCount)

            Tab("Profile", systemImage: "person.crop.circle", value: MainTab.profile) {
                ProfileView()
            }

            Tab("Search", systemImage: "magnifyingglass", value: MainTab.search, role: .search) {
                SearchView()
            }
        }
        .sheet(isPresented: $app.isComposerPresented) {
            CreatePostSheet()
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
