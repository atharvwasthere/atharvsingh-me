import Foundation
import Vision
import ImageIO
// args: list of "id<TAB>path" lines on stdin; prints id, faces, humans, max human height fraction
while let line = readLine() {
  let parts = line.split(separator: "\t", maxSplits: 1).map(String.init)
  guard parts.count == 2, let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: parts[1]) as CFURL, nil) else { print("\(parts.first ?? "?")\terror"); continue }
  let opts = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: 1600] as CFDictionary
  guard let img = CGImageSourceCreateThumbnailAtIndex(src, 0, opts) else { print("\(parts[0])\terror"); continue }
  let faces = VNDetectFaceRectanglesRequest()
  let humans = VNDetectHumanRectanglesRequest()
  humans.upperBodyOnly = false
  try? VNImageRequestHandler(cgImage: img).perform([faces, humans])
  let f = faces.results ?? []
  let h = (humans.results ?? []).filter { $0.confidence > 0.5 }
  let biggest = h.map { $0.boundingBox.height }.max() ?? 0
  print("\(parts[0])\t\(f.count)\t\(h.count)\t\(String(format: "%.2f", biggest))")
}
