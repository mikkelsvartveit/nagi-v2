import AppCore
import SwiftUI

@main
struct NagiApp: App {
    @State private var appModel: AppModel
    private let launchConfig: LaunchConfig

    init() {
        let config = LaunchConfig(arguments: ProcessInfo.processInfo.arguments)
        self.launchConfig = config

        let storage: any SessionStorage
        let client: any NagiAPIClient

        if config.isDemo {
            let mem = InMemorySessionStorage(
                token: "demo-token",
                serverURL: config.serverURL ?? NagiConstants.defaultBaseURL,
                appearance: config.appearance ?? .system
            )
            storage = mem
            client = DemoNagiClient()
        } else {
            let keychain = KeychainSessionStorage()
            if let server = config.serverURL {
                keychain.saveServerURL(server)
            }
            if let appearance = config.appearance {
                keychain.saveAppearance(appearance)
            }
            storage = keychain
            client = LiveNagiClient(
                baseURL: keychain.loadServerURL(),
                token: keychain.loadToken()
            )
        }

        let model = AppModel(
            client: client,
            storage: storage,
            isDemoMode: config.isDemo,
            initialTab: config.initialTab
        )
        if config.scene == "compose" {
            model.isComposerPresented = true
        } else if config.scene == "settings" {
            model.selectedTab = .profile
            model.isSettingsPresented = true
        }
        self._appModel = State(initialValue: model)
    }

    var body: some Scene {
        WindowGroup {
            RootContainerView(forceSignedOut: launchConfig.scene == "auth")
                .environment(appModel)
                .tint(NagiTheme.accent)
                .preferredColorScheme(appModel.colorScheme)
        }
    }
}

private struct RootContainerView: View {
    @Environment(AppModel.self) private var app
    let forceSignedOut: Bool

    var body: some View {
        Group {
            switch app.phase {
            case .launching:
                ZStack {
                    Color(.systemBackground).ignoresSafeArea()
                    VStack(spacing: 14) {
                        NagiLogoMark(size: 64)
                        ProgressView()
                    }
                }
            case .signedOut:
                AuthView()
            case .signedIn:
                MainTabView()
            }
        }
        .task {
            await app.boot(forceSignedOut: forceSignedOut)
        }
    }
}

private struct LaunchConfig {
    let isDemo: Bool
    let scene: String?
    let serverURL: String?
    let appearance: AppearanceMode?

    init(arguments: [String]) {
        self.isDemo = arguments.contains("--demo")
        self.scene = Self.value(after: "--scene", in: arguments)
        self.serverURL = Self.value(after: "--server", in: arguments)
        if let rawAppearance = Self.value(after: "--appearance", in: arguments) {
            self.appearance = AppearanceMode(rawValue: rawAppearance.lowercased())
        } else {
            self.appearance = nil
        }
    }

    var initialTab: MainTab {
        switch scene {
        case "activity": .activity
        case "profile", "settings": .profile
        case "search": .search
        default: .feed
        }
    }

    private static func value(after flag: String, in arguments: [String]) -> String? {
        guard let idx = arguments.firstIndex(of: flag), arguments.indices.contains(idx + 1) else {
            return nil
        }
        return arguments[idx + 1]
    }
}
