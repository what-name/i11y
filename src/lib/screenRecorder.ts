/**
 * Screen Recorder for macOS
 *
 * Uses macOS built-in `screencapture` command for reliable screen recording,
 * then compresses with ffmpeg for smaller file sizes.
 *
 * Why this approach?
 * - screencapture works via SSH without permission issues
 * - ffmpeg provides excellent compression
 * - Combined: reliable capture + small files
 */

import { spawn, ChildProcess } from "child_process";
import fs from "fs/promises";
import * as fsSync from "fs";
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
 * Find ffmpeg path on the system
 */
function findFfmpeg(): string | null {
  const paths = [
    "/opt/homebrew/bin/ffmpeg",  // Apple Silicon
    "/usr/local/bin/ffmpeg",      // Intel Mac / Homebrew
    "/usr/bin/ffmpeg",            // System
  ];

  for (const p of paths) {
    try {
      fsSync.accessSync(p);
      return p;
    } catch {
      continue;
    }
  }
  return null;
}

/**
 * Compress a video file using ffmpeg with hardware acceleration
 * Uses VideoToolbox on macOS (Apple Silicon) for fast encoding
 * Falls back to software encoding if hardware fails
 */
async function compressVideo(
  inputPath: string,
  outputPath: string,
  ffmpegPath: string,
  fileSizeMB: number
): Promise<boolean> {
  // Try hardware acceleration first (VideoToolbox on macOS)
  const hwResult = await tryCompress(ffmpegPath, inputPath, outputPath, "videotoolbox", fileSizeMB);
  if (hwResult) return true;

  // Fallback to software encoding with ultrafast preset
  console.log("   ⚠️ Hardware encoding failed, trying software fallback...");
  const swResult = await tryCompress(ffmpegPath, inputPath, outputPath, "software", fileSizeMB);
  return swResult;
}

/**
 * Attempt compression with specified encoder
 */
async function tryCompress(
  ffmpegPath: string,
  inputPath: string,
  outputPath: string,
  mode: "videotoolbox" | "software",
  fileSizeMB: number
): Promise<boolean> {
  return new Promise((resolve) => {
    // Build ffmpeg arguments based on encoder mode
    // Use VFR (variable frame rate) to preserve actual frame timing
    // This reveals dropped frames instead of hiding them with duplicates
    const args = [
      "-y",                        // Overwrite output
      "-i", inputPath,             // Input file
      "-vf", "scale=1920:-2",      // Scale to 1080p width, maintain aspect
      "-vsync", "vfr",             // Variable frame rate - preserve original timing
    ];

    if (mode === "videotoolbox") {
      // Hardware acceleration (Apple Silicon)
      // -q:v scale: 0-100, HIGHER = better quality (opposite of CRF!)
      // Sweet spot: 45-55. Using 45 for good balance of quality and size.
      args.push(
        "-c:v", "h264_videotoolbox",
        "-q:v", "45",
        "-allow_sw", "1"           // Fallback to software if HW unavailable
      );
    } else {
      // Software fallback (ultrafast for speed)
      args.push(
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-crf", "23"               // Slightly lower quality for speed
      );
    }

    args.push(
      "-pix_fmt", "yuv420p",       // Compatibility
      "-an",                       // No audio
      outputPath
    );

    const proc = spawn(ffmpegPath, args, {
      stdio: ["pipe", "pipe", "pipe"],
    });

    let stderr = "";
    proc.stderr?.on("data", (data) => {
      stderr += data.toString();
    });

    // Timeout: 600 seconds (10 min) safety net
    // With hardware encoding, even 1.5GB files complete in ~70-90s
    // Software encoding fallback may be slower, so keep extra buffer
    const timeoutMs = 600000;
    const timeoutId = setTimeout(() => {
      if (!proc.killed) {
        console.log(`   ⚠️ ffmpeg compression timed out after 600s (${mode} mode, ${fileSizeMB.toFixed(0)}MB file)`);
        proc.kill("SIGKILL");
        resolve(false);
      }
    }, timeoutMs);

    proc.on("error", () => {
      clearTimeout(timeoutId);
      resolve(false);
    });
    proc.on("exit", (code) => {
      clearTimeout(timeoutId);
      if (code !== 0 && stderr.includes("videotoolbox")) {
        // VideoToolbox specific error, signal to try fallback
        resolve(false);
      } else {
        resolve(code === 0);
      }
    });
  });
}

/**
 * macOS screen recorder using built-in screencapture command
 * with ffmpeg post-processing for compression
 */
class MacOSScreenRecorder implements ScreenRecorder {
  private evidencePath: string;
  private process: ChildProcess | null = null;
  private rawPath: string;      // Original .mov from screencapture
  private outputPath: string;   // Final compressed .mp4

  constructor(evidencePath: string) {
    this.evidencePath = evidencePath;
    this.rawPath = path.join(evidencePath, "screen_recording_raw.mov");
    this.outputPath = path.join(evidencePath, "screen_recording.mp4");
  }

  async start(): Promise<void> {
    // Ensure evidence directory exists
    await fs.mkdir(this.evidencePath, { recursive: true });

    // Start screencapture in video mode
    // -v = video recording mode
    // -C = capture cursor
    // The recording runs until we send SIGINT (Ctrl+C)
    this.process = spawn("/usr/sbin/screencapture", [
      "-v",           // Video recording mode
      "-C",           // Capture cursor
      this.rawPath
    ], {
      stdio: ["pipe", "pipe", "pipe"],
      detached: false,
    });

    this.process.on("error", (err) => {
      console.log(`   ⚠️ screencapture spawn error: ${err.message}`);
      this.process = null;
    });

    // Give screencapture time to initialize
    await new Promise(resolve => setTimeout(resolve, 500));

    if (this.process && !this.process.killed) {
      console.log(`   🎬 Screen recording started`);
    } else {
      console.log("   ⚠️ Screen recording failed to start");
    }
  }

  async stop(): Promise<string | null> {
    if (!this.process) {
      return null;
    }

    return new Promise((resolve) => {
      let resolved = false;
      const safeResolve = (value: string | null) => {
        if (!resolved) {
          resolved = true;
          resolve(value);
        }
      };

      // Send SIGINT to gracefully stop recording (like Ctrl+C)
      this.process!.kill("SIGINT");

      // Set a timeout in case it doesn't exit gracefully
      const timeout = setTimeout(() => {
        if (this.process && !this.process.killed) {
          console.log("   ⚠️ screencapture didn't exit gracefully after 10s, sending SIGKILL...");
          const killed = this.process.kill("SIGKILL");
          console.log(`   [debug] SIGKILL sent, result: ${killed}`);
          // If SIGKILL fails, process probably already exited - wait for "exit" event
          // The finalTimeout will handle the case where "exit" never fires
        }
      }, 10000);

      // Final fallback: if nothing happens after 20s, just resolve with raw file
      const finalTimeout = setTimeout(async () => {
        console.log("   ⚠️ Screen recording cleanup timed out, checking for raw file...");
        clearTimeout(timeout);
        try {
          await fs.stat(this.rawPath);
          console.log(`   🎬 Screen recording saved (uncompressed): screen_recording_raw.mov`);
          safeResolve(this.rawPath);
        } catch {
          safeResolve(null);
        }
      }, 20000);

      this.process!.on("exit", async (code, signal) => {
        console.log(`   [debug] screencapture exited with code=${code}, signal=${signal}`);
        clearTimeout(finalTimeout);
        clearTimeout(timeout);
        this.process = null;

        // Give filesystem time to flush
        console.log(`   [debug] waiting 500ms for filesystem flush...`);
        await new Promise(resolve => setTimeout(resolve, 500));
        console.log(`   [debug] filesystem flush done`);

        // Check if raw file exists
        let rawStats;
        try {
          rawStats = await fs.stat(this.rawPath);
          if (rawStats.size < 1000) {
            console.log("   ⚠️ Screen recording file too small - may have failed");
            safeResolve(null);
            return;
          }
        } catch {
          console.log("   ⚠️ Screen recording file not found");
          safeResolve(null);
          return;
        }

        const rawSizeMB = rawStats.size / 1024 / 1024;
        const rawSizeMBStr = rawSizeMB.toFixed(1);

        // Try to compress with ffmpeg
        const ffmpegPath = findFfmpeg();
        console.log(`   [debug] ffmpegPath: ${ffmpegPath}`);
        if (ffmpegPath) {
          console.log(`   🔄 Compressing video (${rawSizeMBStr}MB raw) with hardware acceleration...`);
          const compressed = await compressVideo(this.rawPath, this.outputPath, ffmpegPath, rawSizeMB);
          console.log(`   [debug] compression result: ${compressed}`);

          if (compressed) {
            try {
              const compressedStats = await fs.stat(this.outputPath);
              const compressedSizeMB = (compressedStats.size / 1024 / 1024).toFixed(1);
              const ratio = ((1 - compressedStats.size / rawStats.size) * 100).toFixed(0);

              // Delete the raw file to save space
              await fs.unlink(this.rawPath).catch(() => {});

              console.log(`   🎬 Screen recording saved: ${path.basename(this.outputPath)} (${compressedSizeMB}MB, ${ratio}% smaller)`);
              safeResolve(this.outputPath);
              return;
            } catch {
              // Compression output not found, fall back to raw
            }
          }
        }

        // Fallback: use raw file if compression failed or ffmpeg unavailable
        const finalPath = path.join(this.evidencePath, "screen_recording.mov");
        if (this.rawPath !== finalPath) {
          await fs.rename(this.rawPath, finalPath).catch(() => {});
        }
        console.log(`   🎬 Screen recording saved: ${path.basename(finalPath)} (${rawSizeMBStr}MB, uncompressed)`);
        safeResolve(finalPath);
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
