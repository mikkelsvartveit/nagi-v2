import AppCore
import SwiftUI

struct PhotoLightboxView: View {
    let presentation: LightboxPresentation
    @Environment(\.dismiss) private var dismiss
    @State private var currentIndex: Int

    init(presentation: LightboxPresentation) {
        self.presentation = presentation
        self._currentIndex = State(initialValue: presentation.initialIndex)
    }

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()

            TabView(selection: $currentIndex) {
                ForEach(Array(presentation.images.enumerated()), id: \.element.key) { index, image in
                    ZoomablePhotoSlide(imageKey: image.key)
                        .tag(index)
                }
            }
            .tabViewStyle(.page(indexDisplayMode: .never))
            .ignoresSafeArea()

            VStack {
                HStack {
                    if presentation.images.count > 1 {
                        Text("\(currentIndex + 1) / \(presentation.images.count)")
                            .font(.footnote.weight(.semibold).monospacedDigit())
                            .foregroundStyle(.white)
                            .padding(.horizontal, 12)
                            .padding(.vertical, 6)
                            .background(.ultraThinMaterial, in: Capsule())
                    }
                    Spacer()
                    Button {
                        dismiss()
                    } label: {
                        Image(systemName: "xmark")
                            .font(.body.weight(.semibold))
                            .foregroundStyle(.white)
                            .frame(width: 36, height: 36)
                            .background(.ultraThinMaterial, in: Circle())
                    }
                    .accessibilityLabel("Close photo viewer")
                }
                .padding(.horizontal, 20)
                .padding(.top, 12)

                Spacer()
            }
        }
        .preferredColorScheme(.dark)
    }
}

private struct ZoomablePhotoSlide: View {
    let imageKey: String
    @State private var scale: CGFloat = 1
    @State private var lastScale: CGFloat = 1
    @State private var offset: CGSize = .zero
    @State private var lastOffset: CGSize = .zero

    var body: some View {
        NagiImageView(key: imageKey, thumb: false, contentMode: .fit)
            .scaleEffect(scale)
            .offset(offset)
            .gesture(
                MagnifyGesture()
                    .onChanged { value in
                        let next = lastScale * value.magnification
                        scale = min(max(next, 1.0), 4.0)
                    }
                    .onEnded { _ in
                        if scale <= 1.05 {
                            resetZoom()
                        } else {
                            lastScale = scale
                        }
                    }
            )
            .simultaneousGesture(
                DragGesture(minimumDistance: scale > 1.02 ? 0 : 1000)
                    .onChanged { value in
                        guard scale > 1.02 else { return }
                        offset = CGSize(
                            width: lastOffset.width + value.translation.width,
                            height: lastOffset.height + value.translation.height
                        )
                    }
                    .onEnded { _ in
                        lastOffset = offset
                    }
            )
            .onTapGesture(count: 2) {
                withAnimation(.spring(response: 0.3, dampingFraction: 0.8)) {
                    if scale > 1.1 {
                        resetZoom()
                    } else {
                        scale = 2.4
                        lastScale = 2.4
                    }
                }
            }
    }

    private func resetZoom() {
        withAnimation(.spring(response: 0.28, dampingFraction: 0.82)) {
            scale = 1
            lastScale = 1
            offset = .zero
            lastOffset = .zero
        }
    }
}
