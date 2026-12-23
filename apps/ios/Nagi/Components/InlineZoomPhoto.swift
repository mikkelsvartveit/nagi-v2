import SwiftUI
import UIKit

struct InlineZoomPhoto: UIViewRepresentable {
    let image: UIImage

    func makeUIView(context: Context) -> PhotoView {
        PhotoView()
    }

    func updateUIView(_ view: PhotoView, context: Context) {
        view.photo.image = image
    }

    static func dismantleUIView(_ view: PhotoView, coordinator: ()) {
        view.reset()
    }

    final class PhotoView: UIView {
        let photo = UIImageView()
        private var overlay: UIView?
        private var anchor = CGPoint.zero

        override init(frame: CGRect) {
            super.init(frame: frame)
            photo.contentMode = .scaleAspectFit
            addSubview(photo)
            addGestureRecognizer(UIPinchGestureRecognizer(target: self, action: #selector(pinch)))
        }

        required init?(coder: NSCoder) { fatalError() }

        override func layoutSubviews() {
            super.layoutSubviews()
            if overlay == nil { photo.frame = bounds }
        }

        @objc private func pinch(_ gesture: UIPinchGestureRecognizer) {
            switch gesture.state {
            case .began:
                guard let window else { return }
                reset()
                // Lift the image out of the pager while leaving its gesture recognizer in place.
                let layer = UIView(frame: window.bounds)
                layer.isUserInteractionEnabled = false
                window.addSubview(layer)
                overlay = layer
                photo.frame = convert(bounds, to: layer)
                layer.addSubview(photo)
                let focus = gesture.location(in: layer)
                anchor = CGPoint(x: focus.x - photo.center.x, y: focus.y - photo.center.y)
                fallthrough
            case .changed:
                guard let overlay else { return }
                let scale = min(max(gesture.scale, 1), 5)
                let focus = gesture.location(in: overlay)
                photo.transform = CGAffineTransform(scaleX: scale, y: scale)
                photo.center = CGPoint(x: focus.x - anchor.x * scale, y: focus.y - anchor.y * scale)
                overlay.backgroundColor = .black.withAlphaComponent(min(0.6, scale - 1))
            case .ended, .cancelled, .failed:
                guard let overlay else { return }
                let target = convert(bounds, to: overlay)
                UIView.animate(withDuration: UIAccessibility.isReduceMotionEnabled ? 0 : 0.24,
                               delay: 0, options: [.curveEaseOut, .allowUserInteraction]) {
                    self.photo.transform = .identity
                    self.photo.frame = target
                    overlay.backgroundColor = .clear
                } completion: { _ in
                    if self.overlay === overlay { self.reset() }
                }
            default:
                break
            }
        }

        func reset() {
            guard let overlay else { return }
            self.overlay = nil
            photo.layer.removeAllAnimations()
            photo.transform = .identity
            addSubview(photo)
            photo.frame = bounds
            overlay.removeFromSuperview()
        }
    }
}
