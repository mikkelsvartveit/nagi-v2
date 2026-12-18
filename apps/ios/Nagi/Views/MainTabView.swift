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

struct ScrollMetrics: Equatable {
    let offsetY: CGFloat
    let contentHeight: CGFloat
    let containerHeight: CGFloat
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

private struct ScrollBarVisibilityModifier: ViewModifier {
    @Binding var isVisible: Bool
    @State private var lastAnchorY: CGFloat = 0
    @State private var lastToggleDate: Date = .distantPast

    func body(content: Content) -> some View {
        content
            .onScrollGeometryChange(for: ScrollMetrics.self) { geo in
                ScrollMetrics(
                    offsetY: geo.contentOffset.y + geo.contentInsets.top,
                    contentHeight: geo.contentSize.height,
                    containerHeight: geo.containerSize.height
                )
            } action: { old, new in
                let y = new.offsetY
                if y <= 12 {
                    lastAnchorY = max(0, y)
                    if !isVisible {
                        lastToggleDate = Date()
                        withAnimation(.easeInOut(duration: 0.22)) {
                            isVisible = true
                        }
                    }
                    return
                }

                // Ignore bottom rubber-band overscroll.
                let maxScroll = max(0, new.contentHeight - new.containerHeight)
                if maxScroll > 0 && y > maxScroll + 2 {
                    return
                }

                // Cooldown prevents inset changes from the bar hiding/showing from re-triggering.
                if Date().timeIntervalSince(lastToggleDate) < 0.35 {
                    lastAnchorY = y
                    return
                }

                let delta = y - old.offsetY
                if delta > 0 {
                    if y - lastAnchorY > 18 {
                        if isVisible {
                            lastToggleDate = Date()
                            withAnimation(.easeInOut(duration: 0.22)) {
                                isVisible = false
                            }
                        }
                        lastAnchorY = y
                    }
                } else if delta < 0 {
                    if lastAnchorY - y > 12 {
                        if !isVisible {
                            lastToggleDate = Date()
                            withAnimation(.easeInOut(duration: 0.22)) {
                                isVisible = true
                            }
                        }
                        lastAnchorY = y
                    }
                }
            }
    }
}

extension View {
    func nagiTopBarActions() -> some View {
        modifier(NagiTopBarActionsModifier())
    }

    func hideNavBarOnScroll(_ isVisible: Binding<Bool>) -> some View {
        modifier(ScrollBarVisibilityModifier(isVisible: isVisible))
    }
}
