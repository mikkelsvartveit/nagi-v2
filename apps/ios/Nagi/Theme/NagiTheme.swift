import SwiftUI
import UIKit

enum NagiTheme {
    /// Calm coastal ocean teal drawn from Nagi's icon gradient, adapted for Light and Dark modes.
    static let accent = Color(
        uiColor: UIColor { traits in
            if traits.userInterfaceStyle == .dark {
                return UIColor(red: 0x3F / 255.0, green: 0xC0 / 255.0, blue: 0xDC / 255.0, alpha: 1)
            } else {
                return UIColor(red: 0x0B / 255.0, green: 0x7F / 255.0, blue: 0xA3 / 255.0, alpha: 1)
            }
        }
    )

    static let heart = Color(
        uiColor: UIColor { traits in
            if traits.userInterfaceStyle == .dark {
                return UIColor(red: 0xFF / 255.0, green: 0x64 / 255.0, blue: 0x69 / 255.0, alpha: 1)
            } else {
                return UIColor(red: 0xE5 / 255.0, green: 0x48 / 255.0, blue: 0x4D / 255.0, alpha: 1)
            }
        }
    )
}

/// Vector recreation of Nagi's ocean-and-gate app mark (`favicon.svg`).
struct NagiLogoMark: View {
    var size: CGFloat = 32

    var body: some View {
        Canvas { context, canvasSize in
            let s = min(canvasSize.width, canvasSize.height) / 512.0
            let rect = CGRect(origin: .zero, size: canvasSize)
            let clip = Path(roundedRect: rect, cornerRadius: 112 * s, style: .continuous)
            context.clip(to: clip)

            let sky = Gradient(colors: [
                Color(red: 0x0B / 255.0, green: 0x7F / 255.0, blue: 0xA3 / 255.0),
                Color(red: 0x3F / 255.0, green: 0xC0 / 255.0, blue: 0xDC / 255.0),
            ])
            context.fill(
                Path(rect),
                with: .linearGradient(
                    sky,
                    startPoint: CGPoint(x: 0, y: 0),
                    endPoint: CGPoint(x: 0, y: canvasSize.height)
                )
            )

            // Cables
            var cables = Path()
            cables.move(to: CGPoint(x: 196 * s, y: 132 * s))
            cables.addQuadCurve(
                to: CGPoint(x: 24 * s, y: 330 * s),
                control: CGPoint(x: 120 * s, y: 300 * s)
            )
            cables.move(to: CGPoint(x: 316 * s, y: 132 * s))
            cables.addQuadCurve(
                to: CGPoint(x: 488 * s, y: 330 * s),
                control: CGPoint(x: 392 * s, y: 300 * s)
            )
            context.stroke(
                cables,
                with: .color(.white.opacity(0.85)),
                style: StrokeStyle(lineWidth: 10 * s, lineCap: .round)
            )

            // Twin pillars and crossbars
            let white = GraphicsContext.Shading.color(.white)
            context.fill(
                Path(roundedRect: CGRect(x: 186 * s, y: 104 * s, width: 40 * s, height: 320 * s), cornerRadius: 6 * s),
                with: white
            )
            context.fill(
                Path(roundedRect: CGRect(x: 286 * s, y: 104 * s, width: 40 * s, height: 320 * s), cornerRadius: 6 * s),
                with: white
            )
            context.fill(
                Path(CGRect(x: 186 * s, y: 150 * s, width: 140 * s, height: 28 * s)),
                with: white
            )
            context.fill(
                Path(CGRect(x: 186 * s, y: 246 * s, width: 140 * s, height: 28 * s)),
                with: white
            )

            // Back wave
            var backWave = Path()
            backWave.move(to: CGPoint(x: 0, y: 330 * s))
            backWave.addCurve(
                to: CGPoint(x: 256 * s, y: 330 * s),
                control1: CGPoint(x: 80 * s, y: 304 * s),
                control2: CGPoint(x: 150 * s, y: 350 * s)
            )
            backWave.addCurve(
                to: CGPoint(x: 512 * s, y: 330 * s),
                control1: CGPoint(x: 362 * s, y: 310 * s),
                control2: CGPoint(x: 432 * s, y: 352 * s)
            )
            backWave.addLine(to: CGPoint(x: 512 * s, y: 512 * s))
            backWave.addLine(to: CGPoint(x: 0, y: 512 * s))
            backWave.closeSubpath()
            context.fill(backWave, with: .color(.white.opacity(0.55)))

            // Front wave
            var frontWave = Path()
            frontWave.move(to: CGPoint(x: 0, y: 398 * s))
            frontWave.addCurve(
                to: CGPoint(x: 270 * s, y: 396 * s),
                control1: CGPoint(x: 96 * s, y: 372 * s),
                control2: CGPoint(x: 176 * s, y: 418 * s)
            )
            frontWave.addCurve(
                to: CGPoint(x: 512 * s, y: 394 * s),
                control1: CGPoint(x: 364 * s, y: 374 * s),
                control2: CGPoint(x: 440 * s, y: 410 * s)
            )
            frontWave.addLine(to: CGPoint(x: 512 * s, y: 512 * s))
            frontWave.addLine(to: CGPoint(x: 0, y: 512 * s))
            frontWave.closeSubpath()
            context.fill(
                frontWave,
                with: .color(Color(red: 0xDF / 255.0, green: 0xF4 / 255.0, blue: 0xF9 / 255.0))
            )
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}

/// High-resolution CoreGraphics scenic photography fixtures for `--demo` mode and SwiftUI previews.
enum DemoArtwork {
    static func image(for key: String) -> UIImage? {
        switch key {
        case "demo_photo_fjord":
            renderFjord(size: CGSize(width: 1200, height: 960))
        case "demo_photo_dusk":
            renderDuskHarbor(size: CGSize(width: 1200, height: 1500))
        case "demo_photo_pine":
            renderWinterPine(size: CGSize(width: 1200, height: 960))
        case "demo_photo_coast":
            renderCoastalMist(size: CGSize(width: 1200, height: 960))
        case "demo_avatar_mikkel":
            renderAvatar(
                top: UIColor(red: 0x0B / 255.0, green: 0x7F / 255.0, blue: 0xA3 / 255.0, alpha: 1),
                bottom: UIColor(red: 0x3F / 255.0, green: 0xC0 / 255.0, blue: 0xDC / 255.0, alpha: 1),
                initials: "MS"
            )
        case "demo_avatar_astrid":
            renderAvatar(
                top: UIColor(red: 0x2B / 255.0, green: 0x6E / 255.0, blue: 0x8C / 255.0, alpha: 1),
                bottom: UIColor(red: 0x88 / 255.0, green: 0xC7 / 255.0, blue: 0xD6 / 255.0, alpha: 1),
                initials: "AL"
            )
        case "demo_avatar_soren":
            renderAvatar(
                top: UIColor(red: 0x49 / 255.0, green: 0x5A / 255.0, blue: 0x66 / 255.0, alpha: 1),
                bottom: UIColor(red: 0x9D / 255.0, green: 0xB2 / 255.0, blue: 0xBF / 255.0, alpha: 1),
                initials: "SH"
            )
        default:
            nil
        }
    }

    private static func renderAvatar(top: UIColor, bottom: UIColor, initials: String) -> UIImage {
        let size = CGSize(width: 240, height: 240)
        let renderer = UIGraphicsImageRenderer(size: size)
        return renderer.image { ctx in
            let cg = ctx.cgContext
            let space = CGColorSpaceCreateDeviceRGB()
            if let gradient = CGGradient(
                colorsSpace: space,
                colors: [top.cgColor, bottom.cgColor] as CFArray,
                locations: [0, 1]
            ) {
                cg.drawLinearGradient(gradient, start: .zero, end: CGPoint(x: 0, y: size.height), options: [])
            }
            let attrs: [NSAttributedString.Key: Any] = [
                .font: UIFont.systemFont(ofSize: 88, weight: .semibold),
                .foregroundColor: UIColor.white,
            ]
            let str = NSAttributedString(string: initials, attributes: attrs)
            let textSize = str.size()
            str.draw(at: CGPoint(x: (size.width - textSize.width) / 2, y: (size.height - textSize.height) / 2))
        }
    }

    private static func renderFjord(size: CGSize) -> UIImage {
        let renderer = UIGraphicsImageRenderer(size: size)
        return renderer.image { ctx in
            let cg = ctx.cgContext
            let w = size.width
            let h = size.height
            let horizon = h * 0.56
            let space = CGColorSpaceCreateDeviceRGB()

            // Sky
            if let sky = CGGradient(
                colorsSpace: space,
                colors: [
                    UIColor(red: 0.45, green: 0.70, blue: 0.80, alpha: 1).cgColor,
                    UIColor(red: 0.85, green: 0.92, blue: 0.95, alpha: 1).cgColor,
                    UIColor(red: 0.96, green: 0.95, blue: 0.92, alpha: 1).cgColor,
                ] as CFArray,
                locations: [0, 0.72, 1]
            ) {
                cg.drawLinearGradient(sky, start: .zero, end: CGPoint(x: 0, y: horizon), options: [])
            }

            // Soft low sun
            cg.setFillColor(UIColor(red: 1.0, green: 0.98, blue: 0.93, alpha: 0.9).cgColor)
            cg.fillEllipse(in: CGRect(x: w * 0.72, y: h * 0.16, width: w * 0.11, height: w * 0.11))

            // Far peaks
            let far = UIBezierPath()
            far.move(to: CGPoint(x: 0, y: horizon))
            far.addLine(to: CGPoint(x: w * 0.18, y: h * 0.30))
            far.addLine(to: CGPoint(x: w * 0.35, y: h * 0.42))
            far.addLine(to: CGPoint(x: w * 0.55, y: h * 0.21))
            far.addLine(to: CGPoint(x: w * 0.74, y: h * 0.38))
            far.addLine(to: CGPoint(x: w * 0.90, y: h * 0.28))
            far.addLine(to: CGPoint(x: w, y: h * 0.38))
            far.addLine(to: CGPoint(x: w, y: horizon))
            far.close()
            UIColor(red: 0.22, green: 0.35, blue: 0.42, alpha: 1).setFill()
            far.fill()

            // Near ridge
            let near = UIBezierPath()
            near.move(to: CGPoint(x: 0, y: horizon))
            near.addLine(to: CGPoint(x: w * 0.15, y: h * 0.42))
            near.addLine(to: CGPoint(x: w * 0.32, y: h * 0.49))
            near.addLine(to: CGPoint(x: w * 0.50, y: h * 0.34))
            near.addLine(to: CGPoint(x: w * 0.70, y: h * 0.50))
            near.addLine(to: CGPoint(x: w, y: h * 0.39))
            near.addLine(to: CGPoint(x: w, y: horizon))
            near.close()
            UIColor(red: 0.12, green: 0.23, blue: 0.29, alpha: 1).setFill()
            near.fill()

            // Water
            if let water = CGGradient(
                colorsSpace: space,
                colors: [
                    UIColor(red: 0.33, green: 0.55, blue: 0.63, alpha: 1).cgColor,
                    UIColor(red: 0.10, green: 0.27, blue: 0.35, alpha: 1).cgColor,
                ] as CFArray,
                locations: [0, 1]
            ) {
                cg.saveGState()
                cg.clip(to: CGRect(x: 0, y: horizon, width: w, height: h - horizon))
                cg.drawLinearGradient(
                    water,
                    start: CGPoint(x: 0, y: horizon),
                    end: CGPoint(x: 0, y: h),
                    options: []
                )
                cg.restoreGState()
            }

            // Reflection & calm ripples
            let refl = UIBezierPath()
            refl.move(to: CGPoint(x: 0, y: horizon))
            refl.addLine(to: CGPoint(x: w * 0.15, y: horizon + h * 0.14))
            refl.addLine(to: CGPoint(x: w * 0.32, y: horizon + h * 0.07))
            refl.addLine(to: CGPoint(x: w * 0.50, y: horizon + h * 0.21))
            refl.addLine(to: CGPoint(x: w * 0.70, y: horizon + h * 0.07))
            refl.addLine(to: CGPoint(x: w, y: horizon + h * 0.16))
            refl.addLine(to: CGPoint(x: w, y: horizon))
            refl.close()
            UIColor(red: 0.08, green: 0.18, blue: 0.23, alpha: 0.42).setFill()
            refl.fill()

            UIColor(white: 1, alpha: 0.34).setFill()
            for (rx, ry, rw) in [(0.0, 0.565, 1.0), (0.20, 0.65, 0.24), (0.55, 0.74, 0.28), (0.12, 0.84, 0.22)] {
                let bar = UIBezierPath(roundedRect: CGRect(x: w * rx, y: h * ry, width: w * rw, height: 3), cornerRadius: 1.5)
                bar.fill()
            }
        }
    }

    private static func renderDuskHarbor(size: CGSize) -> UIImage {
        let renderer = UIGraphicsImageRenderer(size: size)
        return renderer.image { ctx in
            let cg = ctx.cgContext
            let w = size.width
            let h = size.height
            let horizon = h * 0.58
            let space = CGColorSpaceCreateDeviceRGB()

            if let sky = CGGradient(
                colorsSpace: space,
                colors: [
                    UIColor(red: 0.09, green: 0.18, blue: 0.29, alpha: 1).cgColor,
                    UIColor(red: 0.24, green: 0.42, blue: 0.56, alpha: 1).cgColor,
                    UIColor(red: 0.87, green: 0.65, blue: 0.49, alpha: 1).cgColor,
                ] as CFArray,
                locations: [0, 0.68, 1]
            ) {
                cg.drawLinearGradient(sky, start: .zero, end: CGPoint(x: 0, y: horizon), options: [])
            }

            if let water = CGGradient(
                colorsSpace: space,
                colors: [
                    UIColor(red: 0.16, green: 0.28, blue: 0.38, alpha: 1).cgColor,
                    UIColor(red: 0.05, green: 0.11, blue: 0.16, alpha: 1).cgColor,
                ] as CFArray,
                locations: [0, 1]
            ) {
                cg.saveGState()
                cg.clip(to: CGRect(x: 0, y: horizon, width: w, height: h - horizon))
                cg.drawLinearGradient(
                    water,
                    start: CGPoint(x: 0, y: horizon),
                    end: CGPoint(x: 0, y: h),
                    options: []
                )
                cg.restoreGState()
            }

            // Skyline
            let buildings = UIBezierPath()
            buildings.move(to: CGPoint(x: 0, y: horizon + 6))
            buildings.addLine(to: CGPoint(x: 0, y: horizon - h * 0.08))
            buildings.addLine(to: CGPoint(x: w * 0.12, y: horizon - h * 0.08))
            buildings.addLine(to: CGPoint(x: w * 0.12, y: horizon - h * 0.13))
            buildings.addLine(to: CGPoint(x: w * 0.24, y: horizon - h * 0.13))
            buildings.addLine(to: CGPoint(x: w * 0.24, y: horizon - h * 0.07))
            buildings.addLine(to: CGPoint(x: w * 0.36, y: horizon - h * 0.07))
            buildings.addLine(to: CGPoint(x: w * 0.36, y: horizon - h * 0.15))
            buildings.addLine(to: CGPoint(x: w * 0.50, y: horizon - h * 0.15))
            buildings.addLine(to: CGPoint(x: w * 0.50, y: horizon - h * 0.06))
            buildings.addLine(to: CGPoint(x: w * 0.72, y: horizon - h * 0.06))
            buildings.addLine(to: CGPoint(x: w * 0.72, y: horizon - h * 0.12))
            buildings.addLine(to: CGPoint(x: w * 0.86, y: horizon - h * 0.12))
            buildings.addLine(to: CGPoint(x: w * 0.86, y: horizon - h * 0.07))
            buildings.addLine(to: CGPoint(x: w, y: horizon - h * 0.07))
            buildings.addLine(to: CGPoint(x: w, y: horizon + 6))
            buildings.close()
            UIColor(red: 0.07, green: 0.13, blue: 0.19, alpha: 1).setFill()
            buildings.fill()

            // Warm lit windows + water shimmer
            let warm = UIColor(red: 0.98, green: 0.83, blue: 0.56, alpha: 0.92)
            let shimmer = UIColor(red: 0.98, green: 0.83, blue: 0.56, alpha: 0.26)
            for (wx, wy) in [(0.16, 0.48), (0.40, 0.46), (0.44, 0.46), (0.76, 0.49)] {
                warm.setFill()
                UIBezierPath(roundedRect: CGRect(x: w * wx, y: h * wy, width: 18, height: 24), cornerRadius: 2).fill()
                shimmer.setFill()
                UIBezierPath(roundedRect: CGRect(x: w * wx - 3, y: horizon + 34, width: 24, height: 150), cornerRadius: 10).fill()
            }
        }
    }

    private static func renderWinterPine(size: CGSize) -> UIImage {
        let renderer = UIGraphicsImageRenderer(size: size)
        return renderer.image { ctx in
            let cg = ctx.cgContext
            let w = size.width
            let h = size.height
            let space = CGColorSpaceCreateDeviceRGB()

            if let bg = CGGradient(
                colorsSpace: space,
                colors: [
                    UIColor(red: 0.87, green: 0.92, blue: 0.94, alpha: 1).cgColor,
                    UIColor(red: 0.72, green: 0.82, blue: 0.86, alpha: 1).cgColor,
                    UIColor(red: 0.49, green: 0.62, blue: 0.67, alpha: 1).cgColor,
                ] as CFArray,
                locations: [0, 0.55, 1]
            ) {
                cg.drawLinearGradient(bg, start: .zero, end: CGPoint(x: w, y: h), options: [])
            }

            UIColor(red: 1.0, green: 0.97, blue: 0.90, alpha: 0.92).setFill()
            UIBezierPath(ovalIn: CGRect(x: w * 0.18, y: h * 0.14, width: w * 0.13, height: w * 0.13)).fill()

            let snow = UIBezierPath()
            snow.move(to: CGPoint(x: 0, y: h * 0.75))
            snow.addQuadCurve(to: CGPoint(x: w * 0.54, y: h * 0.73), controlPoint: CGPoint(x: w * 0.26, y: h * 0.67))
            snow.addQuadCurve(to: CGPoint(x: w, y: h * 0.71), controlPoint: CGPoint(x: w * 0.78, y: h * 0.78))
            snow.addLine(to: CGPoint(x: w, y: h))
            snow.addLine(to: CGPoint(x: 0, y: h))
            snow.close()
            UIColor(red: 0.94, green: 0.96, blue: 0.97, alpha: 1).setFill()
            snow.fill()

            let trees: [(CGFloat, CGFloat, CGFloat, UIColor)] = [
                (0.24, 0.34, 0.78, UIColor(red: 0.14, green: 0.25, blue: 0.28, alpha: 1)),
                (0.45, 0.27, 0.81, UIColor(red: 0.10, green: 0.20, blue: 0.23, alpha: 1)),
                (0.65, 0.39, 0.79, UIColor(red: 0.17, green: 0.30, blue: 0.33, alpha: 1)),
                (0.84, 0.32, 0.82, UIColor(red: 0.10, green: 0.19, blue: 0.21, alpha: 1)),
            ]
            for (cx, topY, baseY, color) in trees {
                let tri = UIBezierPath()
                tri.move(to: CGPoint(x: w * (cx - 0.08), y: h * baseY))
                tri.addLine(to: CGPoint(x: w * cx, y: h * topY))
                tri.addLine(to: CGPoint(x: w * (cx + 0.08), y: h * baseY))
                tri.close()
                color.setFill()
                tri.fill()
            }
        }
    }

    private static func renderCoastalMist(size: CGSize) -> UIImage {
        let renderer = UIGraphicsImageRenderer(size: size)
        return renderer.image { ctx in
            let cg = ctx.cgContext
            let w = size.width
            let h = size.height
            let horizon = h * 0.62
            let space = CGColorSpaceCreateDeviceRGB()

            if let sky = CGGradient(
                colorsSpace: space,
                colors: [
                    UIColor(red: 0.76, green: 0.84, blue: 0.88, alpha: 1).cgColor,
                    UIColor(red: 0.91, green: 0.94, blue: 0.95, alpha: 1).cgColor,
                ] as CFArray,
                locations: [0, 1]
            ) {
                cg.drawLinearGradient(sky, start: .zero, end: CGPoint(x: 0, y: horizon), options: [])
            }

            if let sea = CGGradient(
                colorsSpace: space,
                colors: [
                    UIColor(red: 0.42, green: 0.56, blue: 0.62, alpha: 1).cgColor,
                    UIColor(red: 0.24, green: 0.37, blue: 0.44, alpha: 1).cgColor,
                ] as CFArray,
                locations: [0, 1]
            ) {
                cg.saveGState()
                cg.clip(to: CGRect(x: 0, y: horizon, width: w, height: h - horizon))
                cg.drawLinearGradient(sea, start: CGPoint(x: 0, y: horizon), end: CGPoint(x: 0, y: h), options: [])
                cg.restoreGState()
            }

            // Wooden boathouses
            let colors: [UIColor] = [
                UIColor(red: 0.64, green: 0.27, blue: 0.23, alpha: 1),
                UIColor(red: 0.77, green: 0.59, blue: 0.31, alpha: 1),
                UIColor(red: 0.25, green: 0.36, blue: 0.42, alpha: 1),
            ]
            for (idx, color) in colors.enumerated() {
                let x = w * (0.18 + CGFloat(idx) * 0.22)
                let bw = w * 0.19
                let bh = h * 0.18
                let roofH = h * 0.08
                let base = horizon
                color.setFill()
                UIBezierPath(rect: CGRect(x: x, y: base - bh, width: bw, height: bh)).fill()
                let roof = UIBezierPath()
                roof.move(to: CGPoint(x: x - 8, y: base - bh))
                roof.addLine(to: CGPoint(x: x + bw / 2, y: base - bh - roofH))
                roof.addLine(to: CGPoint(x: x + bw + 8, y: base - bh))
                roof.close()
                UIColor(red: 0.16, green: 0.21, blue: 0.24, alpha: 1).setFill()
                roof.fill()
            }
        }
    }
}
