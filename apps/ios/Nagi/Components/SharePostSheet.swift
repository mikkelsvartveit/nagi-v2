import AppCore
import SwiftUI
import UIKit

struct SharePostSheet: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    let post: PostView

    @State private var shareURLString: String = ""
    @State private var token: String?
    @State private var isLoading = false
    @State private var isDisabling = false
    @State private var copied = false
    @State private var errorMessage: String?

    var body: some View {
        NavigationStack {
            List {
                Section {
                    if let errorMessage {
                        Label(errorMessage, systemImage: "exclamationmark.triangle")
                            .foregroundStyle(.red)
                    } else if isLoading && shareURLString.isEmpty {
                        HStack(spacing: 12) {
                            ProgressView()
                            Text("Creating share link…")
                                .foregroundStyle(.secondary)
                        }
                    } else if !shareURLString.isEmpty {
                        VStack(alignment: .leading, spacing: 12) {
                            Text(shareURLString)
                                .font(.footnote.monospaced())
                                .foregroundStyle(.secondary)
                                .textSelection(.enabled)
                                .lineLimit(2)

                            HStack(spacing: 10) {
                                if let url = URL(string: shareURLString) {
                                    ShareLink(item: url) {
                                        Label("Share", systemImage: "square.and.arrow.up")
                                            .frame(maxWidth: .infinity)
                                    }
                                    .buttonStyle(.borderedProminent)
                                }

                                Button {
                                    UIPasteboard.general.string = shareURLString
                                    withAnimation { copied = true }
                                    Task {
                                        try? await Task.sleep(for: .seconds(2))
                                        withAnimation { copied = false }
                                    }
                                } label: {
                                    Label(copied ? "Copied" : "Copy", systemImage: copied ? "checkmark" : "doc.on.doc")
                                        .frame(maxWidth: .infinity)
                                }
                                .buttonStyle(.bordered)
                                .sensoryFeedback(.success, trigger: copied)
                            }
                        }
                        .padding(.vertical, 4)
                    }
                } footer: {
                    Text("Anyone with this link can view this post without a Nagi account. It does not expose your profile or other posts.")
                }

                if token != nil {
                    Section {
                        Button(role: .destructive) {
                            Task { await disableLink() }
                        } label: {
                            HStack {
                                Spacer()
                                if isDisabling {
                                    ProgressView()
                                } else {
                                    Text("Turn Off Share Link")
                                }
                                Spacer()
                            }
                        }
                        .disabled(isDisabling)
                    }
                }
            }
            .navigationTitle("Share Post")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                }
            }
            .task {
                await ensureShareLink()
            }
        }
        .presentationDetents([.medium])
        .presentationDragIndicator(.visible)
    }

    private func ensureShareLink() async {
        if let existing = post.shareToken, !existing.isEmpty {
            token = existing
            shareURLString = NagiFormatters.shareURL(baseURL: app.serverURL, token: existing)
            return
        }
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            let result = try await app.client.enablePostSharing(postId: post.id)
            token = result.shareToken
            shareURLString = result.shareURL
            app.updateShareToken(postId: post.id, token: result.shareToken)
        } catch let error as NagiError where error == .unauthorized {
            app.handleUnauthorized()
            dismiss()
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    private func disableLink() async {
        isDisabling = true
        errorMessage = nil
        defer { isDisabling = false }
        do {
            try await app.client.disablePostSharing(postId: post.id)
            token = nil
            shareURLString = ""
            app.updateShareToken(postId: post.id, token: nil)
            dismiss()
        } catch let error as NagiError where error == .unauthorized {
            app.handleUnauthorized()
            dismiss()
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}
