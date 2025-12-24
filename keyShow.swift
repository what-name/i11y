import Cocoa
import Foundation

// KeyShow: Displays keyboard commands captured from osascript shim
// Reads from: /tmp/keyshow_commands.pipe
// For legal evidence: Proves actual keyboard events, not DOM manipulation

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate

class AppDelegate: NSObject, NSApplicationDelegate {
    var window: NSWindow!
    var textField: NSTextField!
    var workItem: DispatchWorkItem?

    func applicationDidFinishLaunching(_ notification: Notification) {
        // Window Setup: Transparent, floating, ignores mouse events
        window = NSWindow(
            contentRect: NSRect(x: 100, y: 100, width: 800, height: 150),
            styleMask: [.borderless],
            backing: .buffered,
            defer: false
        )
        window.level = .floating
        window.backgroundColor = .clear
        window.isOpaque = false
        window.ignoresMouseEvents = true

        // Text setup
        textField = NSTextField(frame: window.contentView!.bounds)
        textField.alignment = .center
        textField.font = NSFont.systemFont(ofSize: 48, weight: .heavy)
        textField.textColor = NSColor(red: 1.0, green: 0.1, blue: 0.1, alpha: 1.0)  // Bright red
        textField.drawsBackground = false
        textField.isBezeled = false
        textField.isEditable = false

        window.contentView?.addSubview(textField)
        window.center()
        window.makeKeyAndOrderFront(nil)

        startListening()
    }

    func startListening() {
        let filePath = "/tmp/keyshow_commands.txt"

        // Create empty file if doesn't exist
        let fm = FileManager.default
        if !fm.fileExists(atPath: filePath) {
            fm.createFile(atPath: filePath, contents: nil)
        }

        print("✅ KeyShow is running")
        print("📺 Monitoring: \(filePath)")
        print("🎹 Waiting for VoiceOver/Guidepup commands...")
        print("")
        print("Press Ctrl+C to quit")

        // Monitor file for new lines (like tail -f)
        DispatchQueue.global(qos: .userInitiated).async {
            // Start at END of file to skip old commands from previous sessions
            var lastPosition: UInt64 = 0
            if let fileHandle = FileHandle(forReadingAtPath: filePath) {
                lastPosition = fileHandle.seekToEndOfFile()
                fileHandle.closeFile()
            }

            while true {
                if let fileHandle = FileHandle(forReadingAtPath: filePath) {
                    defer { fileHandle.closeFile() }

                    // Seek to last read position
                    fileHandle.seek(toFileOffset: lastPosition)

                    // Read new data
                    let data = fileHandle.readDataToEndOfFile()

                    if data.count > 0 {
                        lastPosition += UInt64(data.count)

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
                }

                usleep(10000) // Check every 10ms (100 times/sec)
            }
        }
    }

    func showKey(_ text: String) {
        // Cancel any pending fade
        self.workItem?.cancel()

        // 1. Instantly hide current text
        NSAnimationContext.beginGrouping()
        NSAnimationContext.current.duration = 0
        self.window.animator().alphaValue = 0.0
        NSAnimationContext.endGrouping()

        // 2. Update text while invisible (with command symbol)
        let displayText = text.replacingOccurrences(of: "Cmd", with: "⌘")
        self.textField.stringValue = displayText

        // 3. Quick fade IN to full opacity (0.08s) - creates "blink" for repeated commands
        NSAnimationContext.runAnimationGroup { context in
            context.duration = 0.08
            context.timingFunction = CAMediaTimingFunction(name: .easeOut)
            self.window.animator().alphaValue = 1.0
        }

        // 4. Schedule fade OUT after holding at full opacity
        let task = DispatchWorkItem {
            NSAnimationContext.runAnimationGroup { context in
                context.duration = 0.5
                self.window.animator().alphaValue = 0.0
            }
        }
        self.workItem = task
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5, execute: task)
    }
}

app.run()
