import AppCore
import PhotosUI
import SwiftUI
import UIKit

private struct PickedPhoto: Identifiable {
    let id = UUID()
    let preview: UIImage
    let upload: UploadImage
}

struct CreatePostView: View {
    @Environment(AppModel.self) private var app

    @State private var photos: [PickedPhoto] = []
    @State private var pickerItems: [PhotosPickerItem] = []
    @State private var caption = ""
    @State private var location = ""
    @State private var isUploading = false
    @State private var uploadProgress: Double = 0
    @State private var errorMessage: String?

    private var remainingSlots: Int {
        max(0, NagiConstants.maxPostImages - photos.count)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    if !photos.isEmpty {
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 10) {
                                ForEach(Array(photos.enumerated()), id: \.element.id) { index, photo in
                                    photoTile(photo, index: index)
                                }
                            }
                            .padding(.vertical, 6)
                        }
                        .listRowInsets(EdgeInsets(top: 8, leading: 16, bottom: 8, trailing: 16))
                    }

                    if remainingSlots > 0 {
                        let count = photos.count
                        PhotosPicker(
                            selection: $pickerItems,
                            maxSelectionCount: remainingSlots,
                            matching: .images,
                            photoLibrary: .shared()
                        ) {
                            HStack(spacing: 10) {
                                Image(systemName: "photo.badge.plus")
                                    .font(.title3)
                                    .foregroundStyle(NagiTheme.accent)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(count == 0 ? "Add Photos" : "Add More Photos")
                                        .font(.body.weight(.medium))
                                        .foregroundStyle(.primary)
                                    Text("\(count) of \(NagiConstants.maxPostImages) selected")
                                        .font(.caption)
                                        .foregroundStyle(.secondary)
                                }
                                Spacer()
                            }
                            .padding(.vertical, 4)
                        }
                        .disabled(isUploading)
                    }
                } header: {
                    Text("Photos")
                }

                Section("Caption") {
                    TextField("Write a caption…", text: $caption, axis: .vertical)
                        .lineLimit(3 ... 8)
                        .onChange(of: caption) { _, newValue in
                            if newValue.count > NagiConstants.maxCaptionLength {
                                caption = String(newValue.prefix(NagiConstants.maxCaptionLength))
                            }
                        }
                }

                Section("Location") {
                    HStack(spacing: 8) {
                        Image(systemName: "mappin.and.ellipse")
                            .foregroundStyle(.secondary)
                        TextField("Add location (optional)", text: $location)
                            .onChange(of: location) { _, newValue in
                                if newValue.count > NagiConstants.maxLocationLength {
                                    location = String(newValue.prefix(NagiConstants.maxLocationLength))
                                }
                            }
                    }
                }

                if isUploading {
                    Section {
                        VStack(alignment: .leading, spacing: 8) {
                            HStack {
                                Text(uploadProgress < 1.0 ? "Uploading photos…" : "Processing…")
                                    .font(.subheadline)
                                    .foregroundStyle(.secondary)
                                Spacer()
                                Text("\(Int(uploadProgress * 100))%")
                                    .font(.subheadline.monospacedDigit().weight(.medium))
                                    .foregroundStyle(.secondary)
                            }
                            ProgressView(value: uploadProgress, total: 1.0)
                        }
                        .padding(.vertical, 4)
                    }
                }

                if let errorMessage {
                    Section {
                        Label(errorMessage, systemImage: "exclamationmark.triangle")
                            .font(.footnote)
                            .foregroundStyle(.red)
                    }
                }

                Section {
                    Button {
                        Task { await publish() }
                    } label: {
                        HStack {
                            Spacer()
                            if isUploading {
                                ProgressView()
                                    .tint(.white)
                            } else {
                                Text("Share Post")
                                    .fontWeight(.semibold)
                            }
                            Spacer()
                        }
                        .padding(.vertical, 4)
                    }
                    .buttonStyle(.borderedProminent)
                    .listRowInsets(EdgeInsets())
                    .listRowBackground(Color.clear)
                    .disabled(photos.isEmpty || isUploading)
                }
            }
            .navigationTitle("Create")
            .onChange(of: pickerItems) { _, newItems in
                guard !newItems.isEmpty else { return }
                Task { await loadPickedItems(newItems) }
            }
        }
    }

    private func photoTile(_ photo: PickedPhoto, index: Int) -> some View {
        ZStack {
            Image(uiImage: photo.preview)
                .resizable()
                .scaledToFill()
                .frame(width: 148, height: 184)
                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))

            VStack {
                HStack {
                    if photos.count > 1 {
                        HStack(spacing: 4) {
                            Button {
                                movePhoto(at: index, by: -1)
                            } label: {
                                Image(systemName: "chevron.left")
                                    .font(.caption2.weight(.bold))
                                    .foregroundStyle(.white)
                                    .frame(width: 24, height: 24)
                                    .background(.black.opacity(0.55), in: Circle())
                            }
                            .buttonStyle(.plain)
                            .disabled(index == 0 || isUploading)
                            .opacity(index == 0 ? 0.35 : 1)

                            Button {
                                movePhoto(at: index, by: 1)
                            } label: {
                                Image(systemName: "chevron.right")
                                    .font(.caption2.weight(.bold))
                                    .foregroundStyle(.white)
                                    .frame(width: 24, height: 24)
                                    .background(.black.opacity(0.55), in: Circle())
                            }
                            .buttonStyle(.plain)
                            .disabled(index == photos.count - 1 || isUploading)
                            .opacity(index == photos.count - 1 ? 0.35 : 1)
                        }
                    }

                    Spacer()

                    Button {
                        withAnimation(.snappy(duration: 0.2)) {
                            _ = photos.remove(at: index)
                        }
                    } label: {
                        Image(systemName: "xmark")
                            .font(.caption2.weight(.bold))
                            .foregroundStyle(.white)
                            .frame(width: 24, height: 24)
                            .background(.black.opacity(0.55), in: Circle())
                    }
                    .buttonStyle(.plain)
                    .disabled(isUploading)
                    .accessibilityLabel("Remove photo")
                }
                .padding(8)

                Spacer()

                HStack {
                    Text("\(index + 1) / \(photos.count)")
                        .font(.caption2.weight(.semibold).monospacedDigit())
                        .foregroundStyle(.white)
                        .padding(.horizontal, 7)
                        .padding(.vertical, 3)
                        .background(.black.opacity(0.55), in: Capsule())
                    Spacer()
                }
                .padding(8)
            }
        }
        .frame(width: 148, height: 184)
    }

    private func movePhoto(at index: Int, by delta: Int) {
        let target = index + delta
        guard photos.indices.contains(index), photos.indices.contains(target) else { return }
        withAnimation(.snappy(duration: 0.2)) {
            photos.swapAt(index, target)
        }
    }

    private func loadPickedItems(_ items: [PhotosPickerItem]) async {
        defer { pickerItems = [] }
        errorMessage = nil

        var skipped = 0
        for item in items {
            guard photos.count < NagiConstants.maxPostImages else { break }
            do {
                if let data = try await item.loadTransferable(type: Data.self),
                   let uiImage = UIImage(data: data)
                {
                    let upload = prepareUploadImage(from: data, filename: "photo-\(photos.count + 1).jpg")
                    if upload.data.count <= NagiConstants.maxImageBytes {
                        photos.append(PickedPhoto(preview: uiImage, upload: upload))
                    } else {
                        skipped += 1
                    }
                } else {
                    skipped += 1
                }
            } catch {
                skipped += 1
            }
        }
        if skipped > 0 {
            errorMessage = "\(skipped) photo(s) couldn't be loaded or exceeded 15 MB."
        }
    }

    private func publish() async {
        guard !photos.isEmpty else { return }
        isUploading = true
        uploadProgress = 0.05
        errorMessage = nil
        defer { isUploading = false }

        do {
            _ = try await app.client.createPost(
                images: photos.map(\.upload),
                caption: caption.trimmingCharacters(in: .whitespacesAndNewlines),
                location: location.trimmingCharacters(in: .whitespacesAndNewlines),
                onProgress: { value in
                    Task { @MainActor in
                        uploadProgress = value
                    }
                }
            )
            photos = []
            caption = ""
            location = ""
            await app.afterPostCreated()
            app.selectedTab = .feed
        } catch let error as NagiError where error == .unauthorized {
            app.handleUnauthorized()
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}
