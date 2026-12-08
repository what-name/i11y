/**
 * Evidence Path and File Saving Utilities
 * 
 * Handles creation of evidence folders and saving audit results.
 */

import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface AuditState {
  activityTrail: Array<{
    step: number;
    action: string;
    heard: string;
    elementType?: string;
    thinking?: string;
  }>;
  issuesReported: Array<{
    type: string;
    severity: string;
    wcag_criterion?: string;
    what_i_heard: string;
    what_i_expected?: string;
    user_impact: string;
    task_blocked?: boolean;
  }>;
  stats: {
    headingsFound: number;
    linksVisited: number;
    formsFound: number;
    buttonsFound: number;
  };
  goal: string;
  stuckCounter: number;
  previousAnnouncement: string;
}

export interface AuditResult {
  url: string;
  goal: string;
  goal_achieved: boolean;
  blocked_at?: string;
  summary: string;
  findings: AuditState["issuesReported"];
  stats: AuditState["stats"];
  steps_taken: number;
  timestamp: string;
}

/**
 * Creates evidence directory path for this audit session
 */
export function createEvidencePath(url: string): string {
  const domain = new URL(url).hostname.replace("www.", "").replace(/\./g, "_");
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const folderName = `${domain}_${timestamp}`;
  const evidencePath = path.join(__dirname, "..", "..", "evidence", folderName);
  return evidencePath;
}

/**
 * Ensures evidence directory exists
 */
export async function ensureEvidenceDir(evidencePath: string): Promise<void> {
  await fs.mkdir(evidencePath, { recursive: true });
}

/**
 * Saves interaction log as markdown
 */
export async function saveInteractionLog(
  evidencePath: string,
  url: string,
  goal: string,
  activityTrail: AuditState["activityTrail"],
  mode?: string,
  task?: string
): Promise<void> {
  const lines: string[] = [
    `# i11y Accessibility ${mode === "defense" ? "Defense" : "Audit"} Log`,
    ``,
    `**Target:** ${url}`,
    `**Goal:** ${goal}`,
    ...(mode ? [`**Mode:** ${mode}`] : []),
    `**Date:** ${new Date().toISOString()}`,
    `**Screen Reader:** VoiceOver (macOS)`,
    ...(mode === "defense" && task ? [``, `## Task`, task] : []),
    ``,
    `---`,
    ``,
  ];

  for (const entry of activityTrail) {
    lines.push(`## Step ${entry.step}`);
    lines.push(``);
    lines.push(`### 👂 Heard`);
    lines.push(`> ${entry.heard}`);
    lines.push(``);
    if (entry.thinking) {
      lines.push(`### 🧠 Thinking`);
      lines.push(`${entry.thinking}`);
      lines.push(``);
    }
    lines.push(`### 🎹 Action`);
    lines.push(`\`${entry.action}\``);
    lines.push(``);
    lines.push(`---`);
    lines.push(``);
  }

  await fs.writeFile(path.join(evidencePath, "interaction_log.md"), lines.join("\n"));
}

/**
 * Saves findings as JSON
 */
export async function saveFindings(
  evidencePath: string,
  result: AuditResult
): Promise<void> {
  await fs.writeFile(
    path.join(evidencePath, "findings.json"),
    JSON.stringify(result, null, 2)
  );
}

/**
 * Saves full audit state for debugging
 */
export async function saveAuditState(
  evidencePath: string,
  auditState: AuditState
): Promise<void> {
  await fs.writeFile(
    path.join(evidencePath, "audit_state.json"),
    JSON.stringify(auditState, null, 2)
  );
}

/**
 * Saves all results at once
 */
export async function saveResults(
  evidencePath: string,
  url: string,
  auditState: AuditState,
  summary: string,
  goalAchieved: boolean,
  blockedAt?: string,
  mode?: string,
  task?: string
): Promise<void> {
  const result: AuditResult = {
    url,
    goal: auditState.goal,
    goal_achieved: goalAchieved,
    blocked_at: blockedAt,
    summary,
    findings: auditState.issuesReported,
    stats: auditState.stats,
    steps_taken: auditState.activityTrail.length,
    timestamp: new Date().toISOString(),
  };

  await Promise.all([
    saveInteractionLog(evidencePath, url, auditState.goal, auditState.activityTrail, mode, task),
    saveFindings(evidencePath, result),
    saveAuditState(evidencePath, auditState),
  ]);

  console.log(`📁 Evidence saved to: ${evidencePath}`);
}

/**
 * Detects element type from VoiceOver announcement
 */
export function detectElementType(announcement: string): string | null {
  const lower = announcement.toLowerCase();
  if (lower.includes("not found") || lower.startsWith("[silence]") || lower.startsWith("[no change]")) {
    return null;
  }
  if (lower.includes("heading level") || lower.includes("heading")) return "heading";
  if (lower.includes("link")) return "link";
  if (lower.includes("button")) return "button";
  if (lower.includes("text field") || lower.includes("edit text") || lower.includes("combo box") || lower.includes("pop up")) return "form";
  if (lower.includes("checkbox") || lower.includes("radio")) return "form";
  if (lower.includes("image")) return "image";
  if (lower.includes("group") || lower.includes("region") || lower.includes("landmark")) return "region";
  return null;
}

/**
 * Updates stats based on element type
 */
export function updateStats(stats: AuditState["stats"], elementType: string | null): void {
  if (elementType === "heading") stats.headingsFound++;
  if (elementType === "link") stats.linksVisited++;
  if (elementType === "button") stats.buttonsFound++;
  if (elementType === "form") stats.formsFound++;
}

// Self-test when run directly (Bun)
// @ts-ignore - Bun-specific import.meta.main
if (import.meta.main) {
  const testUrl = "https://example.com";
  const evidencePath = createEvidencePath(testUrl);
  console.log("Evidence path:", evidencePath);
  
  // Create test directory
  await ensureEvidenceDir(evidencePath);
  console.log("✅ Created evidence directory");
  
  // Test element detection
  console.log("\nElement detection tests:");
  console.log(`  "heading level 1, Hello" → ${detectElementType("heading level 1, Hello")}`);
  console.log(`  "Submit, button" → ${detectElementType("Submit, button")}`);
  console.log(`  "Email, text field" → ${detectElementType("Email, text field")}`);
  console.log(`  "Learn more, link" → ${detectElementType("Learn more, link")}`);
  
  // Clean up test directory
  await fs.rm(evidencePath, { recursive: true });
  console.log("\n✅ Cleaned up test directory");
}
