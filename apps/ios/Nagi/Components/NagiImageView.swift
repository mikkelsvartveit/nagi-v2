import AppCore
import SwiftUI
import UIKit

struct NagiImageView: View {
    @Environment(AppModel.self) private var app
    let key: String
    var thumb: Bool = false
    var contentMode: ContentMode = .fill
    var zoomable = false

    @State private var image: UIImage?
    @State private var failed = false

    var body: some View {
        ZStack {
            Color(.tertiarySystemFill)

            if let image {
                Group {
                    if zoomable {
                        InlineZoomPhoto(image: image)
                    } else {
                        Image(uiImage: image)
                            .resizable()
                            .aspectRatio(contentMode: contentMode)
                    }
                }
                .transition(.opacity.animation(.easeIn(duration: 0.18)))
            } else if failed {
                Image(systemName: "photo")
                    .font(.title3)
                    .foregroundStyle(.tertiary)
            }
        }
        .task(id: "\(key)-\(thumb)") {
            failed = false
            let loaded = await app.loadImage(key: key, thumb: thumb)
            if let loaded {
                image = loaded
            } else {
                failed = true
            }
        }
    }
}

struct AvatarView: View {
    let user: UserSummary
    var size: CGFloat = 36

    var body: some View {
        Group {
            if let key = user.image, !key.isEmpty {
                NagiImageView(key: key, thumb: false, contentMode: .fill)
            } else {
                ZStack {
                    LinearGradient(
                        colors: [
                            Color(.secondarySystemFill),
                            Color(.tertiarySystemFill),
                        ],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                    Text(user.initials)
                        .font(.system(size: size * 0.38, weight: .semibold, design: .rounded))
                        .foregroundStyle(.secondary)
                }
            }
        }
        .frame(width: size, height: size)
        .clipShape(Circle())
        .overlay(
            Circle()
                .strokeBorder(Color.primary.opacity(0.08), lineWidth: 0.5)
        )
    }
}
