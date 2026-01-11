/**
 * Precise Memory Manager for Accessibility Agent
 *
 * Tracks the last N actions with their results, enabling:
 * - Stuck detection (same announcement repeating)
 * - Progress tracking (did actions produce changes?)
 * - Pattern recognition (empty content, not found responses)
 */

import type { MemoryEntry } from "./thinkingPrompt.js";

export class PreciseMemory {
  private entries: MemoryEntry[] = [];
  private maxEntries: number;

  constructor(maxEntries: number = 5) {
    this.maxEntries = maxEntries;
  }

  /**
   * Add a new memory entry
   */
  add(entry: Omit<MemoryEntry, "changed">, previousHeard: string): void {
    const changed = entry.heard !== previousHeard;

    this.entries.push({
      ...entry,
      changed,
    });

    // Keep only the most recent entries
    if (this.entries.length > this.maxEntries) {
      this.entries.shift();
    }
  }

  /**
   * Get all memory entries
   */
  getAll(): MemoryEntry[] {
    return [...this.entries];
  }

  /**
   * Get the most recent entry
   */
  getLast(): MemoryEntry | undefined {
    return this.entries[this.entries.length - 1];
  }

  /**
   * Get the last N entries
   */
  getLastN(n: number): MemoryEntry[] {
    return this.entries.slice(-n);
  }

  /**
   * Count consecutive same announcements
   */
  getRepetitionCount(): number {
    if (this.entries.length < 2) return 1;

    const lastHeard = this.entries[this.entries.length - 1].heard;
    let count = 1;

    for (let i = this.entries.length - 2; i >= 0; i--) {
      // Compare first 40 chars (enough to detect pattern, ignore minor variations)
      if (this.entries[i].heard.slice(0, 40) === lastHeard.slice(0, 40)) {
        count++;
      } else {
        break;
      }
    }

    return count;
  }

  /**
   * Count entries where announcement didn't change
   */
  getNoChangeCount(): number {
    return this.entries.filter(e => !e.changed).length;
  }

  /**
   * Check if a pattern appears in recent memory
   */
  hasPattern(pattern: string | RegExp): boolean {
    const regex = typeof pattern === "string"
      ? new RegExp(pattern, "i")
      : pattern;

    return this.entries.some(e => regex.test(e.heard));
  }

  /**
   * Count occurrences of a pattern
   */
  countPattern(pattern: string | RegExp): number {
    const regex = typeof pattern === "string"
      ? new RegExp(pattern, "i")
      : pattern;

    return this.entries.filter(e => regex.test(e.heard)).length;
  }

  /**
   * Check if stuck in a loop (same content, different commands tried)
   */
  isStuckInLoop(): boolean {
    if (this.entries.length < 3) return false;

    const last3 = this.entries.slice(-3);

    // Same announcement but different commands = stuck
    const sameHeard = last3.every(e =>
      e.heard.slice(0, 40) === last3[0].heard.slice(0, 40)
    );

    const differentCommands = new Set(last3.map(e => e.action)).size >= 2;

    return sameHeard && differentCommands;
  }

  /**
   * Get a summary of recent activity
   */
  getSummary(): string {
    if (this.entries.length === 0) {
      return "No actions taken yet.";
    }

    const successRate = this.entries.filter(e => e.changed).length / this.entries.length;
    const repetitions = this.getRepetitionCount();

    let summary = `${this.entries.length} recent actions`;

    if (successRate < 0.5) {
      summary += ` (${Math.round(successRate * 100)}% produced changes - low!)`;
    }

    if (repetitions >= 3) {
      summary += ` [STUCK: ${repetitions}x same announcement]`;
    }

    return summary;
  }

  /**
   * Clear all memory (e.g., after page refresh)
   */
  clear(): void {
    this.entries = [];
  }

  /**
   * Get memory as formatted string for thinking prompt
   */
  format(): string {
    if (this.entries.length === 0) {
      return "First step - no previous actions yet.";
    }

    return this.entries.map(m => {
      const status = m.changed ? "✓" : "✗";
      const heardShort = m.heard.length > 60
        ? m.heard.slice(0, 60) + "..."
        : m.heard;
      return `${m.step}. ${m.action} → "${heardShort}" ${status}`;
    }).join("\n");
  }
}
