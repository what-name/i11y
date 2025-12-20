# Screen Reader Commands Reference

Quick reference for VoiceOver (macOS), NVDA, and JAWS keyboard commands.

## VoiceOver (macOS)

VO = Control + Option (or Caps Lock if configured)

### Basic Navigation

| Command | Action |
|---------|--------|
| `VO + Right Arrow` | Next element |
| `VO + Left Arrow` | Previous element |
| `VO + Down Arrow` | Read next line (in text) |
| `VO + Up Arrow` | Read previous line (in text) |
| `VO + Space` | Activate (click) current element |
| `VO + Shift + Down Arrow` | Enter/Interact with element |
| `VO + Shift + Up Arrow` | Exit/Stop interacting |

### Quick Navigation (with Quick Nav ON)

Enable Quick Nav: `Left Arrow + Right Arrow` simultaneously

| Key | Jump To |
|-----|---------|
| `H` | Next heading |
| `Shift + H` | Previous heading |
| `1-6` | Next heading of level 1-6 |
| `L` | Next link |
| `V` | Next visited link |
| `B` | Next button |
| `F` | Next form field |
| `T` | Next table |
| `X` | Next list |
| `I` | Next list item |
| `G` | Next graphic (image) |

### Rotor Navigation

| Command | Action |
|---------|--------|
| `VO + U` | Open Rotor |
| `Left/Right Arrow` | Switch between lists (Headings, Links, etc.) |
| `Up/Down Arrow` | Navigate items in current list |
| `Enter` | Jump to selected item |
| `Escape` | Close Rotor |
| Type number (1-6) | Filter headings by level |
| Type letters | Filter items by text |

### Reading Commands

| Command | Action |
|---------|--------|
| `VO + A` | Read all from current position |
| `VO + B` | Read from top of page |
| `Control` | Stop reading |
| `VO + P` | Read current paragraph |
| `VO + S` | Read current sentence |
| `VO + W` | Read current word |
| `VO + C` | Read current character |

### Web-Specific Commands

| Command | Action |
|---------|--------|
| `VO + Cmd + L` | Next link |
| `VO + Cmd + H` | Next heading |
| `VO + Cmd + J` | Next form control |
| `VO + Cmd + T` | Next table |
| `VO + Cmd + X` | Next list |
| Add `Shift` to any above | Go to previous |

### Useful Utilities

| Command | Action |
|---------|--------|
| `VO + F3` | Open Item Chooser (all elements) |
| `VO + F5` | Open Window Chooser |
| `VO + F7` | Open VoiceOver menu |
| `VO + K` | Learn keyboard (press keys to hear what they do) |
| `VO + H H` | Open VoiceOver Help |

---

## NVDA (Windows)

NVDA key = Insert (or Caps Lock if configured)

### Modes

NVDA has two primary modes:
- **Browse Mode**: Default, keyboard shortcuts navigate content
- **Focus Mode**: Keys pass to application (for typing in fields)

Toggle: `NVDA + Space`

### Basic Navigation (Browse Mode)

| Command | Action |
|---------|--------|
| `Down Arrow` | Next line/element |
| `Up Arrow` | Previous line/element |
| `Tab` | Next focusable element |
| `Shift + Tab` | Previous focusable element |
| `Enter` or `Space` | Activate element |

### Quick Navigation (Single Keys in Browse Mode)

| Key | Jump To |
|-----|---------|
| `H` | Next heading |
| `Shift + H` | Previous heading |
| `1-6` | Next heading of level 1-6 |
| `K` | Next link |
| `Shift + K` | Previous link |
| `U` | Next unvisited link |
| `V` | Next visited link |
| `B` | Next button |
| `F` | Next form field |
| `E` | Next edit field (text input) |
| `C` | Next combo box |
| `X` | Next checkbox |
| `R` | Next radio button |
| `T` | Next table |
| `L` | Next list |
| `I` | Next list item |
| `G` | Next graphic |
| `D` | Next landmark |
| `N` | Next block of text (no link) |
| `S` | Next separator |
| `Q` | Next block quote |
| `W` | Next misspelled word |

### Elements List (NVDA's Rotor Equivalent)

| Command | Action |
|---------|--------|
| `NVDA + F7` | Open Elements List |
| `Alt + H` | Filter to headings |
| `Alt + L` | Filter to links |
| `Alt + B` | Filter to buttons |
| `Alt + F` | Filter to form fields |
| `Alt + D` | Filter to landmarks |
| Type letters | Filter by text |
| `Enter` | Go to element |
| `Escape` | Close list |

### Reading Commands

| Command | Action |
|---------|--------|
| `NVDA + Down Arrow` | Read all from current position |
| `NVDA + Up Arrow` | Read current line |
| `NVDA + Tab` | Read current focus |
| `Control` | Stop reading |
| `NVDA + Page Up` | Read from top |
| `NVDA + Page Down` | Read to bottom |

### Focus and Forms Mode

| Command | Action |
|---------|--------|
| `NVDA + Space` | Toggle Browse/Focus mode |
| `Escape` | Exit Focus mode (return to Browse) |

**Auto-switching**: NVDA automatically enters Focus mode when tabbing into form fields (beep indicates mode change).

### Object Navigation

| Command | Action |
|---------|--------|
| `NVDA + Numpad 4` | Previous object |
| `NVDA + Numpad 6` | Next object |
| `NVDA + Numpad 2` | First child object |
| `NVDA + Numpad 8` | Parent object |
| `NVDA + Numpad Enter` | Activate object |

---

## JAWS (Windows)

Uses virtual cursor (like NVDA Browse mode).

### Basic Navigation

| Command | Action |
|---------|--------|
| `Down Arrow` | Next line |
| `Up Arrow` | Previous line |
| `Enter` | Activate link/button |
| `Tab` | Next focusable element |

### Quick Navigation

| Key | Jump To |
|-----|---------|
| `H` | Next heading |
| `Shift + H` | Previous heading |
| `1-6` | Heading of level 1-6 |
| `Tab` | Next link |
| `B` | Next button |
| `F` | Next form field |
| `E` | Next edit field |
| `T` | Next table |
| `L` | Next list |
| `R` | Next region/landmark |
| `G` | Next graphic |

### Virtual HTML Features (JAWS-specific)

| Command | Action |
|---------|--------|
| `Insert + F3` | Virtual HTML Features list |
| `Insert + F5` | Forms list |
| `Insert + F6` | Headings list |
| `Insert + F7` | Links list |
| `Insert + F9` | Frames list |

### Forms Mode

| Command | Action |
|---------|--------|
| `Enter` | Enter forms mode (on form element) |
| `Numpad Plus` | Exit forms mode |
| `F` | Next form field (in virtual cursor) |

---

## Cross-Platform Comparison

| Action | VoiceOver (macOS) | NVDA | JAWS |
|--------|-------------------|------|------|
| Next heading | `VO+Cmd+H` or `H` (Quick Nav) | `H` | `H` |
| Next link | `VO+Cmd+L` or `L` (Quick Nav) | `K` | `Tab` |
| Next button | `B` (Quick Nav) | `B` | `B` |
| Next landmark | via Rotor | `D` | `R` |
| Elements list | `VO+U` | `NVDA+F7` | `Insert+F3` |
| Activate | `VO+Space` | `Enter`/`Space` | `Enter` |
| Enter container | `VO+Shift+Down` | Automatic | Automatic |
| Exit container | `VO+Shift+Up` | `Escape` | `Numpad Plus` |
| Toggle forms mode | N/A | `NVDA+Space` | `Enter`/`Numpad Plus` |

---

## Agent Tool Mapping (i11y Project)

When VoiceOver announces hints, map to available tools:

| VoiceOver Hint | Agent Tool | Notes |
|----------------|------------|-------|
| "Press Control-Option-Space to click" | `act` | Activate current element |
| "Press Control-Option-Shift-Down to interact" | `interact` | Enter a container element |
| "Press Control-Option-Right to move" | `next` | Navigate to next element |
| "Press Escape to cancel" | Send Escape key | Exit modal/menu |

---

## Testing Tips

### VoiceOver Testing Checklist

1. Turn on: `Cmd + F5`
2. Open Safari (best compatibility)
3. Navigate to page
4. Test heading structure: Press `H` repeatedly
5. Test landmarks: Use Rotor (`VO+U`), select Landmarks
6. Test forms: Tab through, verify labels announced
7. Test links: Rotor → Links, verify text is descriptive
8. Test buttons: Verify name announced with state

### NVDA Testing Checklist

1. Open NVDA
2. Open browser (Firefox recommended)
3. Navigate to page
4. Test Browse mode: Arrow keys should navigate
5. Test heading structure: Press `H` repeatedly
6. Test landmarks: Press `D` repeatedly
7. Test forms: Tab in, verify Focus mode activates, labels announced
8. Test Elements List: `NVDA+F7`

### Common Testing Gotchas

1. **VoiceOver + Chrome**: Less reliable than Safari
2. **NVDA + Chrome**: Works well, but Firefox is reference browser
3. **Focus mode confusion**: If keys don't navigate, check mode
4. **Quick Nav off**: VoiceOver needs Quick Nav enabled for single-key nav
5. **Modifier key confusion**: VO key vs NVDA key differ
