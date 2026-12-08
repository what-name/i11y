/**
 * LLM Tool Definitions for Accessibility Agent
 * 
 * These tools define what actions the agent can take.
 * The agent perceives ONLY through screen reader announcements
 * and acts ONLY through these keyboard-based tools.
 */

export const TOOLS = [
  {
    type: "function",
    function: {
      name: "navigate",
      description: "Navigate using screen reader commands. Use this to move through the page.",
      parameters: {
        type: "object",
        properties: {
          command: {
            type: "string",
            enum: [
              // === BASIC NAVIGATION ===
              "next",              // Move to next item (VO+Right)
              "previous",          // Move to previous item (VO+Left)
              "act",               // Activate/click current element (VO+Space)
              "interact",          // Enter group/container (VO+Shift+Down)
              "stopInteracting",   // Exit group/container (VO+Shift+Up)
              "press",             // Press a specific key directly (Tab, Escape, Enter, etc.)

              // === JUMP BY ELEMENT TYPE (Keyboard Commands) ===
              "findNextHeading",       // Jump to next heading (VO+Cmd+H)
              "findPreviousHeading",   // Jump to previous heading (VO+Cmd+Shift+H)
              "findNextLink",          // Jump to next link (VO+Cmd+L)
              "findPreviousLink",      // Jump to previous link (VO+Cmd+Shift+L)
              "findNextVisitedLink",   // Jump to next visited link (VO+Cmd+V)
              "findNextControl",       // Jump to next form control - buttons, inputs, selects (VO+Cmd+J)
              "findPreviousControl",   // Jump to previous form control (VO+Cmd+Shift+J)
              "findNextTable",         // Jump to next table (VO+Cmd+T)
              "findNextList",          // Jump to next list (VO+Cmd+X)
              "findNextGraphic",       // Jump to next image (VO+Cmd+G)

              // === ELEMENT-SPECIFIC NAVIGATION ===
              "findNextButton",        // Jump to next button (Quick Nav: B)
              "findPreviousButton",    // Jump to previous button (Quick Nav: Shift+B)
              "findNextTextField",     // Jump to next text input (Quick Nav: E)
              "findNextCheckbox",      // Jump to next checkbox (uses findNextControl - VO+Cmd+J)
              "findNextRadioGroup",    // Jump to next radio group (uses findNextControl - VO+Cmd+J)
              // "findNextLandmark",   // DISABLED - no reliable VoiceOver command for landmarks without Rotor
              // "findPreviousLandmark", // DISABLED - no reliable VoiceOver command for landmarks without Rotor
              "findNextFrame",         // Jump to next iframe (VO+Cmd+F)

              // === PAGE NAVIGATION ===
              "jumpToTop",             // Jump to top of page (VO+Home)
              "jumpToBottom",          // Jump to bottom of page (VO+End)

              // === RECOVERY ===
              "refreshPage",           // Reload the page (Cmd+R) - nuclear option for stuck states
              "goBack",                // Go back to previous page (browser back button)

              // === ROTOR (commented out - not useful for agent) ===
              // "openRotor",          // Open VoiceOver rotor (VO+U)
            ],
            description: "The navigation command to execute",
          },
          key: {
            type: "string",
            description: 'Only used with "press" command. The key to press (e.g., "Enter", "Tab", "Escape")',
          },
        },
        required: ["command"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "type_text",
      description: "Type text into the currently focused input field",
      parameters: {
        type: "object",
        properties: {
          text: {
            type: "string",
            description: "The text to type",
          },
        },
        required: ["text"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "report_finding",
      description: "Report an accessibility finding (issue, blocker, or observation)",
      parameters: {
        type: "object",
        properties: {
          type: {
            type: "string",
            enum: ["issue", "blocker", "observation", "pass", "evidence", "barrier"],
            description: "Type of finding: issue (WCAG violation), blocker (prevents task), observation (note), pass (working correctly), evidence (defense: proves accessibility works), barrier (defense: confirms genuine obstacle)",
          },
          severity: {
            type: "string",
            enum: ["critical", "serious", "moderate", "minor"],
            description: "How severe is this for a blind user",
          },
          wcag_criterion: {
            type: "string",
            description: 'The WCAG 2.1 criterion this relates to (e.g., "4.1.2 Name, Role, Value")',
          },
          what_i_heard: {
            type: "string",
            description: "What the screen reader announced",
          },
          what_i_expected: {
            type: "string",
            description: "What should have been announced for good accessibility",
          },
          user_impact: {
            type: "string",
            description: "How this affects a blind user trying to use the site",
          },
          task_blocked: {
            type: "boolean",
            description: "Does this prevent completing the current task/goal?",
          },
        },
        required: ["type", "severity", "what_i_heard", "user_impact"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "finish_audit",
      description: "Complete the audit. Call when you have explored sufficiently or are blocked.",
      parameters: {
        type: "object",
        properties: {
          summary: {
            type: "string",
            description: "Brief summary of the accessibility status and key findings",
          },
          goal_achieved: {
            type: "boolean",
            description: "Was the audit goal (e.g., checkout, login) successfully completed?",
          },
          blocked_at: {
            type: "string",
            description: "If goal not achieved, what step/element blocked progress?",
          },
        },
        required: ["summary", "goal_achieved"],
      },
    },
  },
];

// Export tool names for type checking
export type ToolName = "navigate" | "type_text" | "report_finding" | "finish_audit";

// Navigation command type - all VoiceOver commands available
export type NavigateCommand =
  // Basic navigation
  | "next"
  | "previous"
  | "act"
  | "interact"
  | "stopInteracting"
  | "press"
  // Jump by element type (keyboard commands)
  | "findNextHeading"
  | "findPreviousHeading"
  | "findNextLink"
  | "findPreviousLink"
  | "findNextVisitedLink"
  | "findNextControl"
  | "findPreviousControl"
  | "findNextTable"
  | "findNextList"
  | "findNextGraphic"
  // Element-specific navigation
  | "findNextButton"
  | "findPreviousButton"
  | "findNextTextField"
  | "findNextCheckbox"
  | "findNextRadioGroup"
  // | "findNextLandmark"    // DISABLED
  // | "findPreviousLandmark" // DISABLED
  | "findNextFrame"
  // Page navigation
  | "jumpToTop"
  | "jumpToBottom"
  // Recovery
  | "refreshPage"
  | "goBack"
  // Rotor (commented out)
  // | "openRotor"
  ;

// Self-test when run directly (Bun)
// @ts-ignore - Bun-specific import.meta.main
if (import.meta.main) {
  console.log("Tools loaded successfully:");
  console.log(`  ${TOOLS.length} tools defined`);
  for (const tool of TOOLS) {
    console.log(`  - ${tool.function.name}: ${tool.function.description.slice(0, 50)}...`);
  }
}
