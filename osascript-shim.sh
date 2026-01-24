#!/bin/bash
# osascript shim - captures AppleScript keyboard commands
# Place at /usr/local/bin/osascript to intercept Guidepup commands

# Read script from stdin if no arguments (Guidepup sends via stdin)
if [ -t 0 ]; then
    # stdin is a terminal (interactive) - use arguments
    SCRIPT_CONTENT="$*"
else
    # stdin is a pipe - read from it
    SCRIPT_CONTENT=$(cat)
fi

# Debug log
echo "[$(date +%H:%M:%S)] Script: $SCRIPT_CONTENT" >> /tmp/osascript-debug.log

# Extract "key code X using {modifiers}" patterns (handle multiline)
# Remove newlines for easier regex matching
SCRIPT_ONELINE="${SCRIPT_CONTENT//$'\n'/ }"

echo "[$(date +%H:%M:%S)] Oneline: $SCRIPT_ONELINE" >> /tmp/osascript-debug.log

# Match keystroke "X" pattern (single character keys)
if [[ "$SCRIPT_ONELINE" =~ keystroke\ \"([^\"]+)\" ]]; then
    KEYSTROKE="${BASH_REMATCH[1]}"
    echo "[$(date +%H:%M:%S)] MATCHED keystroke: $KEYSTROKE" >> /tmp/osascript-debug.log

    # Map special keystroke characters to readable names
    case "$KEYSTROKE" in
        $'\t') DISPLAY_TEXT="Tab" ;;
        $'\n'|$'\r') DISPLAY_TEXT="Enter" ;;
        $'\033') DISPLAY_TEXT="Esc" ;;
        " ") DISPLAY_TEXT="Space" ;;
        "Escape") DISPLAY_TEXT="Esc" ;;  # Guidepup sends "Escape" as string
        *) DISPLAY_TEXT=$(echo "$KEYSTROKE" | tr '[:lower:]' '[:upper:]') ;;  # Uppercase (bash 3 compatible)
    esac

    echo "[$(date +%H:%M:%S)] Sending to file: $DISPLAY_TEXT" >> /tmp/osascript-debug.log
    echo "$DISPLAY_TEXT" >> /tmp/keyshow_commands.txt

# Match both "key code {X}" (braces) and "key code X" (no braces)
elif [[ "$SCRIPT_ONELINE" =~ key\ code\ \{?([0-9]+)\}? ]]; then
    KEY_CODE="${BASH_REMATCH[1]}"
    echo "[$(date +%H:%M:%S)] MATCHED key code: $KEY_CODE" >> /tmp/osascript-debug.log

    # Extract modifiers (detect VoiceOver combo)
    HAS_CONTROL=false
    HAS_OPTION=false
    HAS_COMMAND=false
    HAS_SHIFT=false

    [[ "$SCRIPT_ONELINE" =~ control\ down ]] && HAS_CONTROL=true
    [[ "$SCRIPT_ONELINE" =~ option\ down ]] && HAS_OPTION=true
    [[ "$SCRIPT_ONELINE" =~ command\ down ]] && HAS_COMMAND=true
    [[ "$SCRIPT_ONELINE" =~ key\ down\ shift ]] && HAS_SHIFT=true

    # Build modifier string (use "VO" for Control+Option combo)
    MODIFIERS=""
    if [[ "$HAS_CONTROL" == "true" ]] && [[ "$HAS_OPTION" == "true" ]]; then
        # VoiceOver modifier combo
        MODIFIERS="VO"
        [[ "$HAS_COMMAND" == "true" ]] && MODIFIERS="${MODIFIERS}+Cmd"
        [[ "$HAS_SHIFT" == "true" ]] && MODIFIERS="${MODIFIERS}+Shift"
        MODIFIERS="${MODIFIERS}+"
    elif [[ "$HAS_CONTROL" == "true" ]] || [[ "$HAS_OPTION" == "true" ]] || [[ "$HAS_COMMAND" == "true" ]] || [[ "$HAS_SHIFT" == "true" ]]; then
        # Regular modifiers (only if at least one is present)
        [[ "$HAS_CONTROL" == "true" ]] && MODIFIERS="${MODIFIERS}Ctrl+"
        [[ "$HAS_OPTION" == "true" ]] && MODIFIERS="${MODIFIERS}Opt+"
        [[ "$HAS_COMMAND" == "true" ]] && MODIFIERS="${MODIFIERS}Cmd+"
        [[ "$HAS_SHIFT" == "true" ]] && MODIFIERS="${MODIFIERS}Shift+"
    fi
    # If no modifiers, MODIFIERS stays empty (QuickNav single keys)

    # Map key code to key name (macOS uses US ANSI layout internally)
    case $KEY_CODE in
        # Letters (US QWERTY positions)
        0) KEY="A" ;;
        1) KEY="S" ;;
        2) KEY="D" ;;
        3) KEY="F" ;;
        4) KEY="H" ;;
        5) KEY="G" ;;
        6) KEY="Z" ;;
        7) KEY="X" ;;
        8) KEY="C" ;;
        9) KEY="V" ;;
        11) KEY="B" ;;
        12) KEY="Q" ;;
        13) KEY="W" ;;
        14) KEY="E" ;;
        15) KEY="R" ;;
        16) KEY="Y" ;;
        17) KEY="T" ;;
        31) KEY="O" ;;
        32) KEY="U" ;;
        34) KEY="I" ;;
        35) KEY="P" ;;
        37) KEY="L" ;;
        38) KEY="J" ;;
        40) KEY="K" ;;
        45) KEY="N" ;;
        46) KEY="M" ;;

        # Numbers (top row)
        18) KEY="1" ;;
        19) KEY="2" ;;
        20) KEY="3" ;;
        21) KEY="4" ;;
        22) KEY="6" ;;
        23) KEY="5" ;;
        24) KEY="=" ;;
        25) KEY="9" ;;
        26) KEY="7" ;;
        27) KEY="-" ;;
        28) KEY="8" ;;
        29) KEY="0" ;;

        # Special characters
        33) KEY="[" ;;
        30) KEY="]" ;;
        39) KEY="'" ;;
        41) KEY=";" ;;
        42) KEY="\\" ;;
        43) KEY="," ;;
        44) KEY="/" ;;
        47) KEY="." ;;
        50) KEY="\`" ;;

        # Function keys (F1-F12)
        122) KEY="F1" ;;
        120) KEY="F2" ;;
        99) KEY="F3" ;;
        118) KEY="F4" ;;
        96) KEY="F5" ;;
        97) KEY="F6" ;;
        98) KEY="F7" ;;
        100) KEY="F8" ;;
        101) KEY="F9" ;;
        109) KEY="F10" ;;
        103) KEY="F11" ;;
        111) KEY="F12" ;;

        # Extended Function keys (F13-F20)
        105) KEY="F13" ;;
        107) KEY="F14" ;;
        113) KEY="F15" ;;
        106) KEY="F16" ;;
        64) KEY="F17" ;;
        79) KEY="F18" ;;
        80) KEY="F19" ;;
        90) KEY="F20" ;;

        # Arrow keys
        123) KEY="←" ;;
        124) KEY="→" ;;
        125) KEY="↓" ;;
        126) KEY="↑" ;;

        # Navigation
        115) KEY="Home" ;;
        116) KEY="PgUp" ;;
        117) KEY="Del" ;;
        119) KEY="End" ;;
        121) KEY="PgDn" ;;
        114) KEY="Help" ;;

        # Common keys
        36) KEY="Enter" ;;
        48) KEY="Tab" ;;
        49) KEY="Space" ;;
        51) KEY="⌫" ;;
        53) KEY="Esc" ;;

        # Keypad keys
        65) KEY="Keypad ." ;;
        67) KEY="Keypad *" ;;
        69) KEY="Keypad +" ;;
        71) KEY="Keypad Clear" ;;
        75) KEY="Keypad /" ;;
        76) KEY="Keypad Enter" ;;
        78) KEY="Keypad -" ;;
        81) KEY="Keypad =" ;;
        82) KEY="Keypad 0" ;;
        83) KEY="Keypad 1" ;;
        84) KEY="Keypad 2" ;;
        85) KEY="Keypad 3" ;;
        86) KEY="Keypad 4" ;;
        87) KEY="Keypad 5" ;;
        88) KEY="Keypad 6" ;;
        89) KEY="Keypad 7" ;;
        91) KEY="Keypad 8" ;;
        92) KEY="Keypad 9" ;;

        # Volume/Media keys
        72) KEY="Volume Up" ;;
        73) KEY="Volume Down" ;;
        74) KEY="Mute" ;;

        # Modifier keys (when pressed alone - rare but possible)
        54) KEY="Right Cmd" ;;
        55) KEY="Left Cmd" ;;
        56) KEY="Left Shift" ;;
        57) KEY="Caps Lock" ;;
        58) KEY="Left Opt" ;;
        59) KEY="Left Ctrl" ;;
        60) KEY="Right Shift" ;;
        61) KEY="Right Opt" ;;
        62) KEY="Right Ctrl" ;;
        63) KEY="Fn" ;;

        # Other keys
        10) KEY="§" ;;  # Section/ISO key

        # Default for unmapped keys
        *) KEY="Key$KEY_CODE" ;;
    esac

    DISPLAY_TEXT="${MODIFIERS}${KEY}"
    echo "[$(date +%H:%M:%S)] Sending to file: $DISPLAY_TEXT" >> /tmp/osascript-debug.log

    # Write to file for KeyShow to read (append)
    echo "$DISPLAY_TEXT" >> /tmp/keyshow_commands.txt

# Match VoiceOver native cursor commands (not keyboard simulation)
elif [[ "$SCRIPT_ONELINE" =~ move\ right ]]; then
    echo "[$(date +%H:%M:%S)] MATCHED VoiceOver: move right" >> /tmp/osascript-debug.log
    echo "VO+Right" >> /tmp/keyshow_commands.txt

elif [[ "$SCRIPT_ONELINE" =~ move\ left ]]; then
    echo "[$(date +%H:%M:%S)] MATCHED VoiceOver: move left" >> /tmp/osascript-debug.log
    echo "VO+Left" >> /tmp/keyshow_commands.txt

elif [[ "$SCRIPT_ONELINE" =~ perform\ action ]]; then
    echo "[$(date +%H:%M:%S)] MATCHED VoiceOver: perform action" >> /tmp/osascript-debug.log
    echo "VO+Space" >> /tmp/keyshow_commands.txt

else
    echo "[$(date +%H:%M:%S)] NO MATCH for key code" >> /tmp/osascript-debug.log
fi

# Execute the REAL osascript, passing stdin through
if [ -t 0 ]; then
    exec /usr/bin/osascript "$@"
else
    echo "$SCRIPT_CONTENT" | exec /usr/bin/osascript "$@"
fi
