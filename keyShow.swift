import Cocoa
import Foundation

// KeyShow: Displays keyboard commands captured from osascript shim
// Reads from: /tmp/keyshow_commands.txt
// Visualizes actual keyboard events during screen-reader sessions

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let delegate = AppDelegate()
app.delegate = delegate

class AppDelegate: NSObject, NSApplicationDelegate {
    var window: NSWindow!
    var pillView: NSView!
    var textField: NSTextField!
    var workItem: DispatchWorkItem?

    func applicationDidFinishLaunching(_ notification: Notification) {
        let winWidth: CGFloat = 1100
        let winHeight: CGFloat = 180

        window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: winWidth, height: winHeight),
            styleMask: [.borderless],
            backing: .buffered,
            defer: false
        )
        window.level = .statusBar
        window.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        window.backgroundColor = .clear
        window.isOpaque = false
        window.hasShadow = false
        window.ignoresMouseEvents = true
        window.alphaValue = 0.0

        // Centered container pill so keys pop cleanly over both light and dark pages
        let container = NSView(frame: NSRect(x: 0, y: 0, width: winWidth, height: winHeight))
        container.wantsLayer = true

        pillView = NSView(frame: NSRect(x: 200, y: 20, width: 700, height: 140))
        pillView.wantsLayer = true
        pillView.layer?.backgroundColor = NSColor(red: 0.07, green: 0.07, blue: 0.09, alpha: 0.88).cgColor
        pillView.layer?.cornerRadius = 28
        pillView.layer?.borderWidth = 2.5
        pillView.layer?.borderColor = NSColor(red: 1.0, green: 0.28, blue: 0.24, alpha: 0.9).cgColor

        textField = NSTextField(frame: NSRect(x: 0, y: 24, width: 700, height: 96))
        textField.alignment = .center
        textField.font = NSFont.systemFont(ofSize: 72, weight: .heavy)
        textField.textColor = NSColor(red: 1.0, green: 0.96, blue: 0.95, alpha: 1.0)
        textField.drawsBackground = false
        textField.isBezeled = false
        textField.isEditable = false

        pillView.addSubview(textField)
        container.addSubview(pillView)
        window.contentView = container

        // Position horizontally centered, slightly above vertical center (clear of bottom VO caption box)
        if let screen = NSScreen.main {
            let sf = screen.visibleFrame
            let x = sf.midX - winWidth / 2
            let y = sf.minY + sf.height * 0.56 - winHeight / 2
            window.setFrameOrigin(NSPoint(x: x, y: y))
        } else {
            window.center()
        }
        window.orderFrontRegardless()

        startListening()
    }

    func startListening() {
        let filePath = "/tmp/keyshow_commands.txt"

        let fileMng = FileManager.default
        if !fileMng.fileExists(atPath: filePath) {
            fileMng.createFile(atPath: filePath, contents: nil)
        }

        print("✅ KeyShow is running")
        print("📺 Monitoring: \(filePath)")
        print("🎹 Waiting for VoiceOver/Guidepup commands...")
        print("")
        print("Press Ctrl+C to quit")

        DispatchQueue.global(qos: .userInitiated).async {
            guard let fileHandle = FileHandle(forReadingAtPath: filePath) else {
                print("❌ Could not open file: \(filePath)")
                return
            }

            var lastPosition = fileHandle.seekToEndOfFile()

            while true {
                fileHandle.seek(toFileOffset: lastPosition)
                let data = fileHandle.readDataToEndOfFile()

                if data.count > 0 {
                    lastPosition = fileHandle.offsetInFile

                    if let content = String(data: data, encoding: .utf8) {
                        let lines = content.components(separatedBy: "\n")
                        for line in lines {
                            let trimmed = line.trimmingCharacters(in: .whitespacesAndNewlines)
                            if !trimmed.isEmpty {
                                DispatchQueue.main.async {
                                    self.showKey(trimmed)
                                }
                            }
                        }
                    }
                }

                usleep(50000) // Check every 50ms (20 times/sec)
            }
        }
    }

    func showKey(_ text: String) {
        self.workItem?.cancel()

        // Instantly hide current text
        NSAnimationContext.beginGrouping()
        NSAnimationContext.current.duration = 0
        self.window.animator().alphaValue = 0.0
        NSAnimationContext.endGrouping()

        // Format command symbol and dynamically fit pill width to text
        let displayText = text.replacingOccurrences(of: "Cmd", with: "⌘")
        self.textField.stringValue = displayText

        let attrs: [NSAttributedString.Key: Any] = [.font: self.textField.font!]
        let textWidth = (displayText as NSString).size(withAttributes: attrs).width
        let pillWidth = min(max(textWidth + 110, 260), 1060)
        let pillX = (self.window.frame.width - pillWidth) / 2
        self.pillView.frame = NSRect(x: pillX, y: 20, width: pillWidth, height: 140)
        self.textField.frame = NSRect(x: 0, y: 24, width: pillWidth, height: 96)

        // Quick fade IN for crisp blink on repeated commands
        NSAnimationContext.runAnimationGroup { context in
            context.duration = 0.06
            context.timingFunction = CAMediaTimingFunction(name: .easeOut)
            self.window.animator().alphaValue = 1.0
        }

        // Hold cleanly so it's readable in recordings and sped-up cuts, then fade OUT
        let task = DispatchWorkItem {
            NSAnimationContext.runAnimationGroup { context in
                context.duration = 0.35
                self.window.animator().alphaValue = 0.0
            }
        }
        self.workItem = task
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.8, execute: task)
    }
}

app.run()
