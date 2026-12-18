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

struct FloatingUtilityActions: View {
    @Environment(AppModel.self) private var app
    let isVisible: Bool

    var body: some View {
        pillContent
            .padding(.trailing, 16)
            .padding(.top, 4)
            .offset(y: isVisible ? 0 : -80)
            .opacity(isVisible ? 1 : 0)
            .allowsHitTesting(isVisible)
            .animation(.spring(response: 0.32, dampingFraction: 0.86), value: isVisible)
    }

    @ViewBuilder
    private var pillContent: some View {
        let buttons = HStack(spacing: 4) {
            Button {
                app.isActivityPresented = true
            } label: {
                Image(systemName: app.badgeCount > 0 ? "bell.badge" : "bell")
                    .font(.system(size: 20, weight: .regular))
                    .symbolRenderingMode(.palette)
                    .foregroundStyle(
                        app.badgeCount > 0 ? Color.red : NagiTheme.accent,
                        NagiTheme.accent
                    )
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(app.badgeCount > 0 ? "Activity, \(app.badgeCount) unread" : "Activity")

            Button {
                app.isSettingsPresented = true
            } label: {
                Image(systemName: "gearshape")
                    .font(.system(size: 20, weight: .regular))
                    .foregroundStyle(NagiTheme.accent)
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Settings")
        }
        .padding(.horizontal, 4)

        if #available(iOS 26.0, *) {
            buttons
                .glassEffect(.regular.interactive(), in: .capsule)
        } else {
            buttons
                .background(.ultraThinMaterial, in: Capsule())
                .overlay(Capsule().strokeBorder(Color.primary.opacity(0.08), lineWidth: 0.5))
                .shadow(color: .black.opacity(0.08), radius: 8, y: 2)
        }
    }
}

private struct ScrollChromeVisibilityModifier: ViewModifier {
    @Binding var isVisible: Bool
    @State private var lastAnchorY: CGFloat = 0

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
                    if !isVisible { isVisible = true }
                    return
                }

                // Ignore bottom rubber-band overscroll so bouncing at the end never toggles chrome.
                let maxScroll = max(0, new.contentHeight - new.containerHeight)
                if maxScroll > 0 && y > maxScroll + 2 {
                    return
                }

                let delta = y - old.offsetY
                if delta > 0 {
                    // Scrolling down
                    if y - lastAnchorY > 14 {
                        if isVisible { isVisible = false }
                        lastAnchorY = y
                    }
                } else if delta < 0 {
                    // Scrolling up
                    if lastAnchorY - y > 10 {
                        if !isVisible { isVisible = true }
                        lastAnchorY = y
                    }
                }
            }
    }
}

extension View {
    func trackTopActionsVisibility(_ isVisible: Binding<Bool>) -> some View {
        modifier(ScrollChromeVisibilityModifier(isVisible: isVisible))
    }
}
