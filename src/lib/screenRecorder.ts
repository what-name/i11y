/**
 * Screen Recorder for macOS
 *
 * Uses ffmpeg to capture full screen including VoiceOver cursor and KeyShow overlay.
 * Falls back to Playwright video if ffmpeg is unavailable or lacks permissions.
 *
 * IMPORTANT: macOS requires Screen Recording permission for ffmpeg.
 * Grant permission in: System Settings → Privacy & Security → Screen Recording → Terminal
 */

import { spawn, ChildProcess } from "child_process";
import fs from "fs/promises";
import path from "path";

export interface ScreenRecorder {
  start(): Promise<void>;
  stop(): Promise<string | null>;  // Returns path to video file
}

/**
 * Creates a screen recorder for the current platform
 */
export function createScreenRecorder(evidencePath: string): ScreenRecorder {
  if (process.platform === "darwin") {
    return new MacOSScreenRecorder(evidencePath);
  }
  // TODO: Windows support with ffmpeg gdigrab
  // TODO: Linux support with ffmpeg x11grab
  return new NoOpRecorder();
}

/**
 * macOS screen recorder using ffmpeg + avfoundation
 */
class MacOSScreenRecorder implements ScreenRecorder {
  private evidencePath: string;
  private ffmpegProcess: ChildProcess | null = null;
  private outputPath: string;
  private ffmpegPath: string;
  private recordingStarted: boolean = false;

  constructor(evidencePath: string) {
    this.evidencePath = evidencePath;
    this.outputPath = path.join(evidencePath, "screen_recording.mp4");
    // Try common ffmpeg locations
    this.ffmpegPath = process.env.FFMPEG_PATH || "/opt/homebrew/bin/ffmpeg";
  }

  async start(): Promise<void> {
    // Check if ffmpeg exists
    try {
      await fs.access(this.ffmpegPath);
    } catch {
      // Try /usr/local/bin (Intel Mac)
      this.ffmpegPath = "/usr/local/bin/ffmpeg";
      try {
        await fs.access(this.ffmpegPath);
      } catch {
        console.log("   ⚠️ ffmpeg not found, screen recording disabled");
        console.log("      Install with: brew install ffmpeg");
        return;
      }
    }

    // Ensure evidence directory exists
    await fs.mkdir(this.evidencePath, { recursive: true });

    // Track stderr for error detection
    let stderrBuffer = "";
    let hasError = false;

    // Start ffmpeg screen capture
    this.ffmpegProcess = spawn(this.ffmpegPath, [
      "-y",
      "-f", "avfoundation",
      "-capture_cursor", "1",  // Capture mouse cursor
      "-r", "30",              // 30 fps
      "-i", "0:none",          // Screen 0, no audio
      "-c:v", "libx264",
      "-preset", "ultrafast",
      "-crf", "23",
      "-pix_fmt", "yuv420p",
      this.outputPath
    ], {
      stdio: ["pipe", "pipe", "pipe"],
      detached: false,
    });

    // Capture stderr to detect errors
    this.ffmpegProcess.stderr?.on("data", (data) => {
      const msg = data.toString();
      stderrBuffer += msg;

      // Check for permission or I/O errors
      if (msg.includes("Input/output error") || msg.includes("Error opening input")) {
        hasError = true;
        console.log("   ❌ Screen recording FAILED - permission denied");
        console.log("      Grant permission: System Settings → Privacy & Security → Screen Recording → Terminal");
      } else if (msg.includes("Error") || msg.includes("error") || msg.includes("failed")) {
        console.log(`   [ffmpeg] ${msg.trim().slice(0, 100)}`);
      }
    });

    this.ffmpegProcess.on("error", (err) => {
      console.log(`   ⚠️ ffmpeg spawn error: ${err.message}`);
      this.ffmpegProcess = null;
    });

    this.ffmpegProcess.on("exit", (code) => {
      if (code !== 0 && !this.recordingStarted) {
        console.log("   ⚠️ ffmpeg exited early - recording may have failed");
      }
    });

    // Give ffmpeg time to initialize and detect errors
    await new Promise(resolve => setTimeout(resolve, 1000));

    if (hasError || !this.ffmpegProcess || this.ffmpegProcess.killed) {
      this.ffmpegProcess = null;
      return;
    }

    // Check if ffmpeg is actually capturing (look for frame= in stderr)
    if (stderrBuffer.includes("frame=") || stderrBuffer.includes("Output")) {
      this.recordingStarted = true;
      console.log(`   🎬 Screen recording started: ${path.basename(this.outputPath)}`);
    } else if (stderrBuffer.includes("Input/output error")) {
      console.log("   ⚠️ Screen recording failed - check permissions");
      this.ffmpegProcess.kill();
      this.ffmpegProcess = null;
    } else {
      // Assume it's working if no obvious errors
      this.recordingStarted = true;
      console.log(`   🎬 Screen recording started: ${path.basename(this.outputPath)}`);
    }
  }

  async stop(): Promise<string | null> {
    if (!this.ffmpegProcess) {
      return null;
    }

    return new Promise((resolve) => {
      // Send 'q' to ffmpeg stdin to gracefully stop recording
      this.ffmpegProcess!.stdin?.write("q");
      this.ffmpegProcess!.stdin?.end();

      // Set a timeout in case ffmpeg doesn't exit gracefully
      const timeout = setTimeout(() => {
        if (this.ffmpegProcess && !this.ffmpegProcess.killed) {
          console.log("   ⚠️ ffmpeg didn't exit gracefully, killing...");
          this.ffmpegProcess.kill("SIGKILL");
        }
      }, 5000);

      this.ffmpegProcess!.on("exit", async () => {
        clearTimeout(timeout);
        this.ffmpegProcess = null;

        // Verify the file exists and has content
        try {
          const stats = await fs.stat(this.outputPath);
          if (stats.size > 1000) {  // At least 1KB - a real video
            const sizeMB = (stats.size / 1024 / 1024).toFixed(1);
            console.log(`   🎬 Screen recording saved: ${path.basename(this.outputPath)} (${sizeMB}MB)`);
            resolve(this.outputPath);
          } else {
            console.log("   ⚠️ Screen recording file too small - may have failed");
            resolve(null);
          }
        } catch {
          console.log("   ⚠️ Screen recording file not found");
          resolve(null);
        }
      });
    });
  }
}

/**
 * No-op recorder for unsupported platforms
 */
class NoOpRecorder implements ScreenRecorder {
  async start(): Promise<void> {
    console.log("   ⚠️ Screen recording not available on this platform");
  }

  async stop(): Promise<string | null> {
    return null;
  }
}

/**
 * Copy Playwright's video to evidence folder
 * Use as fallback when screen recording fails
 */
export async function copyPlaywrightVideo(
  testResultsDir: string,
  evidencePath: string
): Promise<string | null> {
  try {
    // Playwright saves video to test-results/<test-name>/video.webm
    const videoPath = path.join(testResultsDir, "video.webm");
    const destPath = path.join(evidencePath, "browser_recording.webm");

    await fs.access(videoPath);
    await fs.copyFile(videoPath, destPath);

    const stats = await fs.stat(destPath);
    console.log(`   📹 Playwright video copied: browser_recording.webm (${(stats.size / 1024 / 1024).toFixed(1)}MB)`);
    return destPath;
  } catch {
    // Video not found or copy failed
    return null;
  }
}
