import Foundation
#if canImport(Security)
import Security
#endif

public protocol SessionStorage: Sendable {
    func loadToken() -> String?
    func saveToken(_ token: String?)
    func loadServerURL() -> String
    func saveServerURL(_ url: String)
    func loadAppearance() -> AppearanceMode
    func saveAppearance(_ mode: AppearanceMode)
}

public final class KeychainSessionStorage: SessionStorage, @unchecked Sendable {
    private let service: String
    private let account: String
    private let defaults: UserDefaults
    private let serverURLKey = "nagi.serverURL"
    private let appearanceKey = "nagi.appearance"

    public init(
        service: String = "social.nagi.ios",
        account: String = "bearerToken",
        defaults: UserDefaults = .standard
    ) {
        self.service = service
        self.account = account
        self.defaults = defaults
    }

    public func loadToken() -> String? {
        #if canImport(Security)
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]
        var result: AnyObject?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        guard status == errSecSuccess, let data = result as? Data else {
            return nil
        }
        let token = String(data: data, encoding: .utf8)?.trimmingCharacters(in: .whitespacesAndNewlines)
        return token?.isEmpty == false ? token : nil
        #else
        return nil
        #endif
    }

    public func saveToken(_ token: String?) {
        #if canImport(Security)
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
        SecItemDelete(query as CFDictionary)

        guard let token = token?.trimmingCharacters(in: .whitespacesAndNewlines),
              !token.isEmpty,
              let data = token.data(using: .utf8)
        else {
            return
        }

        var addQuery = query
        addQuery[kSecValueData as String] = data
        addQuery[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(addQuery as CFDictionary, nil)
        #endif
    }

    public func loadServerURL() -> String {
        let saved = defaults.string(forKey: serverURLKey) ?? NagiConstants.defaultBaseURL
        return NagiFormatters.normalizeBaseURL(saved)
    }

    public func saveServerURL(_ url: String) {
        defaults.set(NagiFormatters.normalizeBaseURL(url), forKey: serverURLKey)
    }

    public func loadAppearance() -> AppearanceMode {
        guard let raw = defaults.string(forKey: appearanceKey),
              let mode = AppearanceMode(rawValue: raw)
        else {
            return .system
        }
        return mode
    }

    public func saveAppearance(_ mode: AppearanceMode) {
        defaults.set(mode.rawValue, forKey: appearanceKey)
    }
}

public final class InMemorySessionStorage: SessionStorage, @unchecked Sendable {
    private let lock = NSLock()
    private var token: String?
    private var serverURL: String
    private var appearance: AppearanceMode

    public init(
        token: String? = nil,
        serverURL: String = NagiConstants.defaultBaseURL,
        appearance: AppearanceMode = .system
    ) {
        self.token = token
        self.serverURL = NagiFormatters.normalizeBaseURL(serverURL)
        self.appearance = appearance
    }

    public func loadToken() -> String? {
        lock.withLock { token }
    }

    public func saveToken(_ token: String?) {
        lock.withLock {
            let trimmed = token?.trimmingCharacters(in: .whitespacesAndNewlines)
            self.token = trimmed?.isEmpty == false ? trimmed : nil
        }
    }

    public func loadServerURL() -> String {
        lock.withLock { serverURL }
    }

    public func saveServerURL(_ url: String) {
        lock.withLock {
            self.serverURL = NagiFormatters.normalizeBaseURL(url)
        }
    }

    public func loadAppearance() -> AppearanceMode {
        lock.withLock { appearance }
    }

    public func saveAppearance(_ mode: AppearanceMode) {
        lock.withLock {
            self.appearance = mode
        }
    }
}
