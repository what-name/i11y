# Headless Mac Mini Setup Guide

Complete guide for running an Apple Silicon Mac Mini as a headless server with VNC remote access, based on real troubleshooting.

## Working Configuration

| Component | Setting | Notes |
|-----------|---------|-------|
| **Remote Access** | Remote Management (ARD) | NOT Screen Sharing - see below |
| **Display** | HDMI Dummy Plug | Required for GPU activation + VoiceOver |
| **FileVault** | OFF | Cannot use with auto-login |
| **Auto-Login** | ON | Required for headless boot |
| **Tailscale** | Installed (System Extension) | May help with TCC permissions |
| **Physical Keyboard** | Not required | Works without any USB dongles |

---

## Remote Management vs Screen Sharing

**Use Remote Management, NOT Screen Sharing.**

| Aspect | Screen Sharing | Remote Management (ARD) |
|--------|---------------|------------------------|
| Protocol | VNC (basic) | VNC + Apple extensions |
| Configuration | GUI toggle only | GUI or MDM |
| Headless support | Fragile | Designed for it |
| Used by | Home users | AWS EC2, MacStadium, enterprises |

### How to Enable Remote Management

**Must be done via GUI** - the `kickstart` command has been broken since macOS 12.1 (December 2021).

1. System Settings → General → Sharing
2. Enable **Remote Management** (not Screen Sharing)
3. Click the **ⓘ** info button
4. Select allowed users or "All users"
5. Check all permission boxes (Observe, Control, etc.)

### Connecting

From another Mac:
- Finder → Go → Connect to Server → `vnc://192.168.x.x`
- Or use any VNC client

---

## Why Kickstart Doesn't Work Anymore

Apple disabled command-line Remote Management configuration in macOS Monterey 12.1+ for security:

```bash
# This DOES NOT WORK on macOS 12.1+
sudo /System/Library/CoreServices/RemoteManagement/ARDAgent.app/Contents/Resources/kickstart \
  -activate -configure -access -on -privs -all
```

**Error you'll see:**
```
Screen recording might be disabled. Screen Sharing or Remote Management must be enabled from System Settings or via MDM.
```

**Solutions:**
1. Enable via GUI (recommended for personal use)
2. Use MDM to send `EnableRemoteDesktop` command (enterprise)

Sources:
- [Apple Support](https://support.apple.com/guide/remote-desktop/enable-remote-management-apd8b1c65bd/mac)
- [macops.ca Analysis](https://macops.ca/managing-screen-sharing-in-monterey-12.1/)

---

## HDMI Dummy Plug

**Required for:**
- GPU activation (prevents software rendering)
- VoiceOver functionality (needs active display)
- Proper resolution over VNC

**Recommended:** 4K HDMI dummy plug (~$8-15)

**Not required for:** Keyboard input (contrary to some forum claims)

---

## FileVault and Auto-Login

**These are mutually exclusive. You cannot have both.**

| Setting | What Happens |
|---------|--------------|
| FileVault ON + Auto-Login OFF | Secure, but requires physical keyboard at pre-boot |
| FileVault OFF + Auto-Login ON | Headless-friendly, boots straight to desktop |

**Why:** FileVault encrypts the disk. The OS needs your password to decrypt before it can even load. Auto-login stores the password on disk, but the disk is encrypted, so it can't read it. Chicken-and-egg problem.

**Recommendation for headless:** Disable FileVault if the Mac is in a physically secure location.

---

## VNC Keyboard Issues

### Symptoms
- Keyboard works via VNC, then stops
- Every keypress produces "boop" error sound
- Mouse works, keyboard doesn't

### Common Causes

1. **Secure Input Mode** - An app is holding keyboard input
   ```bash
   ioreg -l -w 0 | grep SecureInput
   ```

2. **TCC Permissions Reset** - macOS update revoked Screen Recording/Accessibility permissions

3. **Hidden Modal Dialog** - A permission prompt is waiting on the "physical" screen

4. **Client-Side Bug** - Sometimes the issue is your MacBook, not the server

### Fixes

1. **Restart Screen Sharing service:**
   ```bash
   sudo launchctl unload -w /System/Library/LaunchDaemons/com.apple.screensharing.plist
   sudo launchctl load -w /System/Library/LaunchDaemons/com.apple.screensharing.plist
   ```

2. **Restart your CLIENT Mac** (the one you're connecting FROM)

3. **Toggle Remote Management OFF/ON** in System Settings

4. **Check for Secure Input lock:**
   ```bash
   ioreg | grep SecureInput
   # If you see a PID, find what app:
   ps aux | grep <PID>
   ```

5. **Nuclear option - restart loginwindow:**
   ```bash
   sudo killall loginwindow
   ```

---

## Debunked Myths

### "USB Keyboard Dongle Trick"
**Claim:** Plugging in a USB wireless receiver (without keyboard) tricks macOS into enabling VNC keyboard input.

**Reality:** No evidence supports this. Display dongles (HDMI) help with GPU/resolution, but USB HID dongles don't fix VNC keyboard. This appears to be forum speculation.

### "Tailscale Fixes Keyboard"
**Claim:** Installing Tailscale's System Extension magically fixes VNC keyboard.

**Reality:** Plausible but unverified. System Extension installation may trigger TCC permission prompts that grant Screen Sharing the right permissions. Correlation, not necessarily causation.

---

## TCC (Privacy) Permissions

Screen Sharing/Remote Management needs these TCC permissions:
- **Screen Recording** (to capture display)
- **Accessibility** (to inject keyboard/mouse events)

### Checking Permissions

Via GUI: System Settings → Privacy & Security → Screen Recording / Accessibility

Via Terminal (requires Full Disk Access):
```bash
sudo sqlite3 /Library/Application\ Support/com.apple.TCC/TCC.db \
  "SELECT service, client, allowed FROM access WHERE client LIKE '%screen%';"
```

### If Permissions Get Reset

1. System Settings → Privacy & Security → Screen Recording
2. Remove and re-add Screen Sharing / Remote Management
3. Restart the service or reboot

---

## How Cloud Providers Do It

AWS EC2 Mac, MacStadium, etc. use:

1. **MDM (Mobile Device Management)** - Deploy PPPC profiles that pre-grant TCC permissions
2. **Custom AMIs/Images** - Pre-configured with auto-login and Remote Management enabled
3. **ARDAgent** - Remote Management, not basic Screen Sharing

They don't rely on kickstart or manual configuration - everything is automated via MDM profiles before the machine is ever booted.

---

## Quick Reference Commands

```bash
# Check Screen Sharing status
sudo launchctl list com.apple.screensharing

# Check Remote Management status
sudo /System/Library/CoreServices/RemoteManagement/ARDAgent.app/Contents/Resources/kickstart -status

# Check for Secure Input lock
ioreg | grep SecureInput

# View system logs for TCC issues
log show --last 5m --predicate 'subsystem == "com.apple.TCC"' --style compact

# SSH into Mac Mini (when VNC fails)
ssh user@192.168.x.x
```

---

## Summary

1. Use **Remote Management**, not Screen Sharing
2. Enable via **GUI** (kickstart is broken on macOS 12.1+)
3. Use **HDMI dummy plug** for display/VoiceOver
4. Disable **FileVault** for headless operation
5. Enable **Auto-Login**
6. When keyboard breaks, **restart your client Mac first**
7. Keep **Tailscale** installed (may help with permissions)

This configuration is stable for VoiceOver accessibility testing on a headless Apple Silicon Mac Mini.
