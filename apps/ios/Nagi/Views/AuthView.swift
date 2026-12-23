import AppCore
import SwiftUI

struct AuthView: View {
    @Environment(AppModel.self) private var app

    enum Mode: Hashable {
        case signIn
        case signUp
    }

    @State private var mode: Mode = .signIn
    @State private var username = ""
    @State private var displayName = ""
    @State private var email = ""
    @State private var password = ""
    @State private var confirmPassword = ""
    @State private var isSubmitting = false
    @State private var errorMessage: String?
    @State private var verificationEmail: String?
    @State private var isServerSheetPresented = false
    @State private var agreed = false

    @FocusState private var focusedField: Field?

    private enum Field: Hashable {
        case username, displayName, email, password, confirmPassword
    }

    private var serverHostLabel: String {
        URL(string: app.serverURL)?.host ?? app.serverURL
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 28) {
                    VStack(spacing: 12) {
                        NagiLogoMark(size: 72)
                            .shadow(color: NagiTheme.accent.opacity(0.22), radius: 16, y: 8)

                        Text("Nagi")
                            .font(.largeTitle.weight(.bold))

                        Text(mode == .signIn ? "Sign in to your account" : "Create your account")
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                    }
                    .padding(.top, 32)

                    if let verificationEmail {
                        VStack(alignment: .leading, spacing: 8) {
                            Label("Check your email", systemImage: "envelope.badge")
                                .font(.headline)
                                .foregroundStyle(NagiTheme.accent)
                            Text("We sent a verification link to \(verificationEmail). Verify your address, then sign in.")
                                .font(.subheadline)
                                .foregroundStyle(.secondary)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(16)
                        .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                    }

                    VStack(spacing: 0) {
                        if mode == .signUp {
                            fieldRow {
                                TextField("Username", text: $username)
                                    .textInputAutocapitalization(.never)
                                    .autocorrectionDisabled()
                                    .textContentType(.username)
                                    .submitLabel(.next)
                                    .focused($focusedField, equals: .username)
                                    .onSubmit { focusedField = .displayName }
                            }
                            Divider().padding(.leading, 16)

                            fieldRow {
                                TextField("Display name (optional)", text: $displayName)
                                    .textContentType(.name)
                                    .submitLabel(.next)
                                    .focused($focusedField, equals: .displayName)
                                    .onSubmit { focusedField = .email }
                            }
                            Divider().padding(.leading, 16)
                        }

                        fieldRow {
                            TextField("Email", text: $email)
                                .keyboardType(.emailAddress)
                                .textInputAutocapitalization(.never)
                                .autocorrectionDisabled()
                                .textContentType(.emailAddress)
                                .submitLabel(.next)
                                .focused($focusedField, equals: .email)
                                .onSubmit { focusedField = .password }
                        }
                        Divider().padding(.leading, 16)

                        fieldRow {
                            SecureField("Password", text: $password)
                                .textContentType(mode == .signIn ? .password : .newPassword)
                                .submitLabel(mode == .signIn ? .go : .next)
                                .focused($focusedField, equals: .password)
                                .onSubmit {
                                    if mode == .signIn {
                                        Task { await submit() }
                                    } else {
                                        focusedField = .confirmPassword
                                    }
                                }
                        }

                        if mode == .signUp {
                            Divider().padding(.leading, 16)
                            fieldRow {
                                SecureField("Confirm password", text: $confirmPassword)
                                    .textContentType(.newPassword)
                                    .submitLabel(.go)
                                    .focused($focusedField, equals: .confirmPassword)
                                    .onSubmit { Task { await submit() } }
                            }
                        }
                    }
                    .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 16, style: .continuous))

                    if mode == .signUp {
                        Toggle("I agree to the community rules. No harassment, hate or explicit content.", isOn: $agreed)
                            .font(.subheadline)
                    }
                    Link("Privacy, Community Rules & Support", destination: NagiSupport.policy)
                        .font(.subheadline)

                    if let errorMessage {
                        Label(errorMessage, systemImage: "exclamationmark.circle")
                            .font(.footnote)
                            .foregroundStyle(.red)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(.horizontal, 4)
                    }

                    Button {
                        Task { await submit() }
                    } label: {
                        Group {
                            if isSubmitting {
                                ProgressView()
                                    .tint(.white)
                            } else {
                                Text(mode == .signIn ? "Sign In" : "Create Account")
                                    .fontWeight(.semibold)
                            }
                        }
                        .frame(maxWidth: .infinity)
                        .frame(height: 24)
                    }
                    .buttonStyle(.borderedProminent)
                    .controlSize(.large)
                    .disabled(isSubmitting || !canSubmit)

                    VStack(spacing: 14) {
                        Button {
                            withAnimation(.snappy(duration: 0.25)) {
                                mode = mode == .signIn ? .signUp : .signIn
                                errorMessage = nil
                            }
                        } label: {
                            Text(mode == .signIn ? "New to Nagi? Create an account" : "Already have an account? Sign in")
                                .font(.subheadline)
                        }

                        Button {
                            isServerSheetPresented = true
                        } label: {
                            Label(serverHostLabel, systemImage: "server.rack")
                                .font(.footnote)
                                .foregroundStyle(.secondary)
                        }
                        .buttonStyle(.plain)
                    }
                    .padding(.top, 4)
                }
                .padding(.horizontal, 20)
                .padding(.bottom, 32)
            }
            .background(Color(.systemGroupedBackground))
            .scrollDismissesKeyboard(.interactively)
            .sheet(isPresented: $isServerSheetPresented) {
                ServerConfigSheet()
            }
        }
    }

    private func fieldRow<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
        content()
            .padding(.horizontal, 16)
            .padding(.vertical, 14)
    }

    private var canSubmit: Bool {
        let hasEmail = !email.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        if mode == .signIn {
            return hasEmail && !password.isEmpty
        } else {
            return agreed && !username.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                && hasEmail
                && !password.isEmpty
                && !confirmPassword.isEmpty
        }
    }

    private func submit() async {
        guard canSubmit, !isSubmitting else { return }
        errorMessage = nil
        focusedField = nil

        if mode == .signUp {
            let trimmedUser = username.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
            if let validation = NagiFormatters.validateSignUp(
                username: trimmedUser,
                email: email,
                password: password,
                confirmPassword: confirmPassword
            ) {
                errorMessage = validation
                return
            }
            isSubmitting = true
            defer { isSubmitting = false }
            do {
                let session = try await app.client.signUp(
                    username: trimmedUser,
                    name: displayName.trimmingCharacters(in: .whitespacesAndNewlines),
                    email: email.trimmingCharacters(in: .whitespacesAndNewlines),
                    password: password
                )
                if session.requiresVerification || session.token == nil {
                    verificationEmail = email.trimmingCharacters(in: .whitespacesAndNewlines)
                    password = ""
                    confirmPassword = ""
                    mode = .signIn
                } else {
                    await app.completeAuth(session)
                }
            } catch {
                errorMessage = error.localizedDescription
            }
        } else {
            isSubmitting = true
            defer { isSubmitting = false }
            do {
                let session = try await app.client.signIn(
                    email: email.trimmingCharacters(in: .whitespacesAndNewlines),
                    password: password
                )
                if session.requiresVerification || session.token == nil {
                    verificationEmail = email.trimmingCharacters(in: .whitespacesAndNewlines)
                    errorMessage = "Verify your email address before signing in."
                } else {
                    await app.completeAuth(session)
                }
            } catch {
                errorMessage = error.localizedDescription
            }
        }
    }
}

struct ServerConfigSheet: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    @State private var urlText = ""

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("https://nagi.social", text: $urlText)
                        .keyboardType(.URL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                } header: {
                    Text("Server Address")
                } footer: {
                    Text("Connect to nagi.social or your own self-hosted Nagi instance.")
                }

                Section {
                    Button("Reset to nagi.social") {
                        urlText = NagiConstants.defaultBaseURL
                    }
                }
            }
            .navigationTitle("Server")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        Task {
                            await app.setServerURL(urlText)
                            dismiss()
                        }
                    }
                }
            }
            .onAppear {
                urlText = app.serverURL
            }
        }
        .presentationDetents([.medium])
    }
}
