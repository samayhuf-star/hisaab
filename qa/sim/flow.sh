#!/usr/bin/env bash
# Simulator walk-through of the Hisaab (Bahi Khaata) fixes at one small and one large iPhone. Dummy data only.
# Env: BUNDLE_ID, APP (simulator .app), OUT, SMALL_UDID, LARGE_UDID.
# Every step is recorded PASS/FAIL in results.txt and the run continues, so one run shows everything.
# Exit code 1 if any step failed (the artifact is still uploaded).
set -uo pipefail
: "${BUNDLE_ID:?}" "${APP:?}" "${OUT:?}" "${SMALL_UDID:?}" "${LARGE_UDID:?}"
RES="$OUT/results.txt"; : > "$RES"
export PATH="$HOME/.maestro/bin:$PATH"
FAILS=0

run_device() { # label udid
  local L="$1" U="$2"; local SH="$OUT/screenshots/$L" MA="$OUT/maestro/$L" PD="$OUT/pdfs/$L"; mkdir -p "$SH" "$MA" "$PD"
  xcrun simctl boot "$U" 2>/dev/null || true
  xcrun simctl bootstatus "$U" -b >/dev/null
  xcrun simctl status_bar "$U" override --time "9:41" --batteryState charged --batteryLevel 100 >/dev/null 2>&1 || true
  xcrun simctl uninstall "$U" "$BUNDLE_ID" >/dev/null 2>&1 || true
  xcrun simctl install "$U" "$APP"
  shot() { sleep 1.5; xcrun simctl io "$U" screenshot "$SH/$1.png" >/dev/null 2>&1 && echo "  screenshot $L/$1"; }
  step() { # name; yaml on stdin
    local name="$1" f="$MA/$1.yaml"
    { echo "appId: $BUNDLE_ID"; echo "---"; cat; } > "$f"
    if maestro --device "$U" test --debug-output "$MA/$name" "$f" > "$MA/$name.log" 2>&1; then
      echo "PASS  [$L] $name" | tee -a "$RES"
    else
      echo "FAIL  [$L] $name" | tee -a "$RES"; FAILS=$((FAILS+1)); tail -n 25 "$MA/$name.log"
    fi
  }
  grab_pdf() { # name: newest PDF written by expo-print inside the app container -> pdfs/<L>/<name>.pdf and .png
    local D P; D="$(xcrun simctl get_app_container "$U" "$BUNDLE_ID" data)"
    P="$(find "$D" -name '*.pdf' -print0 2>/dev/null | xargs -0 ls -t 2>/dev/null | head -1)"
    if [ -n "$P" ]; then cp "$P" "$PD/$1.pdf"; sips -s format png "$P" --out "$PD/$1.png" >/dev/null 2>&1; echo "PASS  [$L] pdf_file_$1 ($(basename "$P"), $(stat -f%z "$P") bytes)" | tee -a "$RES"
    else echo "FAIL  [$L] pdf_file_$1 (no PDF written by expo-print)" | tee -a "$RES"; FAILS=$((FAILS+1)); fi
  }

  # ---------- 1. onboarding and paywall ----------
  step 01_onboarding <<'Y'
- launchApp:
    clearState: true
- extendedWaitUntil:
    visible: "Bill the way you talk"
    timeout: 120000
Y
  shot 01-onboarding-1
  step 02_onboarding_slides <<'Y'
- tapOn: "Next"
- extendedWaitUntil:
    visible: "Send it. Get paid."
    timeout: 20000
- tapOn: "Next"
- extendedWaitUntil:
    visible: "Your hisaab stays yours"
    timeout: 20000
- tapOn: "Set up my business"
- extendedWaitUntil:
    visible: "What do you sell\\?"
    timeout: 20000
Y
  shot 02-onboarding-type
  step 03_onboarding_business <<'Y'
- tapOn: "Continue"
- extendedWaitUntil:
    visible: "Your business"
    timeout: 20000
- tapOn:
    id: "business-name"
- inputText: "Demo Hosiery"
- tapOn:
    id: "gstin-optional"
- inputText: "09AAEPM5566K1Z7"
- tapOn:
    id: "upi-id-optional"
- inputText: "demo@upi"
- hideKeyboard
Y
  shot 03-onboarding-business
  step 04_paywall <<'Y'
- tapOn: "Start billing"
- extendedWaitUntil:
    visible: "Close"
    timeout: 60000
- assertVisible: "Restore Purchases"
Y
  shot 04-paywall
  step 05_paywall_close_home <<'Y'
- tapOn: "Close"
- extendedWaitUntil:
    visible: "Create a bill by typing or speaking"
    timeout: 30000
- assertVisible: "Demo Hosiery"
Y
  shot 05-home

  # ---------- 2. add party: address, state dropdown, GSTIN validation, phone ----------
  step 06_add_party_open <<'Y'
- tapOn: "Add party"
- extendedWaitUntil:
    visible: "Does this party have GST\\?"
    timeout: 20000
- tapOn:
    id: "name"
- inputText: "Test Traders Delhi"
- tapOn:
    id: "mobile-number-whatsapp"
- inputText: "9800000001"
- tapOn:
    id: "address"
- inputText: "12 Test Road, New Delhi 110005"
- hideKeyboard
Y
  shot 06-add-party-fields
  step 07_add_party_state_dropdown <<'Y'
- tapOn:
    id: "state"
- extendedWaitUntil:
    visible: "Search state"
    timeout: 15000
- assertVisible: "07 - Delhi"
Y
  shot 07-add-party-state-dropdown
  step 08_add_party_pick_state <<'Y'
- tapOn:
    id: "search-state"
- inputText: "del"
- tapOn: "07 Delhi"
- assertVisible: "07 - Delhi"
- tapOn: "Yes, has GST"
- scrollUntilVisible:
    element:
      id: "party-gstin-optional"
    direction: DOWN
- tapOn:
    id: "party-gstin-optional"
- inputText: "07AAAPA1234A1ZX"
- hideKeyboard
- scrollUntilVisible:
    element: "Save party"
    direction: DOWN
- tapOn: "Save party"
- extendedWaitUntil:
    visible: "Check GSTIN"
    timeout: 10000
Y
  shot 08-add-party-bad-gstin-rejected
  step 09_add_party_valid_gstin_save <<'Y'
- tapOn: "OK"
- tapOn:
    id: "party-gstin-optional"
- eraseText: 30
- inputText: "07AAAPA1234A1ZV"
- hideKeyboard
- assertVisible: "GSTIN looks valid.*"
Y
  shot 09-add-party-valid-gstin
  step 10_add_party_saved <<'Y'
- tapOn: "Save party"
- extendedWaitUntil:
    visible: "Create a bill by typing or speaking"
    timeout: 20000
Y
  step 11_add_party_2_same_state <<'Y'
- tapOn: "Add party"
- extendedWaitUntil:
    visible: "Does this party have GST\\?"
    timeout: 20000
- tapOn:
    id: "name"
- inputText: "Demo Traders Lucknow"
- tapOn:
    id: "mobile-number-whatsapp"
- inputText: "9800000002"
- tapOn:
    id: "address"
- inputText: "5 Test Market, Lucknow 226001"
- hideKeyboard
- tapOn:
    id: "state"
- tapOn:
    id: "search-state"
- inputText: "uttar"
- tapOn: "09 Uttar Pradesh"
- tapOn: "Yes, has GST"
- scrollUntilVisible:
    element: "Save party"
    direction: DOWN
- tapOn: "Save party"
- extendedWaitUntil:
    visible: "Create a bill by typing or speaking"
    timeout: 20000
Y

  # ---------- 3. items ----------
  step 12_add_items <<'Y'
- tapOn: "Add item"
- extendedWaitUntil:
    visible: "Save item"
    timeout: 20000
- tapOn:
    id: "item-name"
- inputText: "1742"
- tapOn:
    id: "hsn-sac-optional"
- inputText: "6107"
- tapOn:
    id: "rate-before-gst"
- inputText: "438"
- tapOn:
    id: "gst"
- eraseText: 5
- inputText: "5"
- hideKeyboard
- tapOn: "Save item"
- extendedWaitUntil:
    visible: "Create a bill by typing or speaking"
    timeout: 20000
- tapOn: "Add item"
- extendedWaitUntil:
    visible: "Save item"
    timeout: 20000
- tapOn:
    id: "item-name"
- inputText: "2072"
- tapOn:
    id: "hsn-sac-optional"
- inputText: "6107"
- tapOn:
    id: "rate-before-gst"
- inputText: "608"
- tapOn:
    id: "gst"
- eraseText: 5
- inputText: "5"
- hideKeyboard
- tapOn: "Save item"
- extendedWaitUntil:
    visible: "Create a bill by typing or speaking"
    timeout: 20000
Y
  shot 10-home-after-setup

  # ---------- 4. IGST bill: saved party and item autofill ----------
  step 13_bill_party_autofill <<'Y'
- tapOn: "Create a bill by typing or speaking"
- extendedWaitUntil:
    visible: "Saved parties|Party"
    timeout: 20000
- tapOn:
    id: "party"
- inputText: "Test"
- assertVisible: "Test Traders Delhi"
- assertVisible: "Saved parties"
Y
  shot 11-bill-party-suggestions
  step 14_bill_pick_party_igst_auto <<'Y'
- tapOn: "Use Test Traders Delhi"
- assertVisible: "Using saved party Test Traders Delhi."
- scrollUntilVisible:
    element: "Place of supply and tax"
    direction: DOWN
- assertVisible: "Auto: .*out of state, so IGST at the full rate."
Y
  shot 12-bill-party-picked-igst-auto
  step 15_bill_item_autofill <<'Y'
- scrollUntilVisible:
    element:
      id: "item-1"
    direction: DOWN
- tapOn:
    id: "item-1"
- inputText: "17"
- assertVisible: "Saved items"
- assertVisible: "Use 1742"
Y
  shot 13-bill-item-suggestions
  step 16_bill_item_filled <<'Y'
- tapOn: "Use 1742"
- assertVisible: "438"
- assertVisible: "6107"
- scrollUntilVisible:
    element: "Add another item"
    direction: DOWN
- tapOn: "Add another item"
- tapOn:
    id: "item-2"
- inputText: "20"
- tapOn: "Use 2072"
- assertVisible: "608"
Y
  shot 14-bill-two-items-filled
  step 17_bill_qty_igst_totals <<'Y'
- tapOn:
    id: "qty"
    index: 0
- eraseText: 5
- inputText: "12"
- tapOn:
    id: "qty"
    index: 1
- eraseText: 5
- inputText: "12"
- hideKeyboard
- scrollUntilVisible:
    element: "Total"
    direction: DOWN
- assertVisible: "IGST"
- assertVisible: "₹627.60"
- assertVisible: "₹13,180"
- assertNotVisible: "CGST"
Y
  shot 15-bill-igst-totals
  step 18_bill_igst_saved_share <<'Y'
- tapOn: "Save and share"
- extendedWaitUntil:
    visible: "Bill ready"
    timeout: 30000
- assertVisible: "₹13,180"
Y
  shot 16-share-igst-bill
  step 19_igst_pdf_real_expo_print <<'Y'
- tapOn: "Download PDF"
- extendedWaitUntil:
    visible: ".*"
    timeout: 8000
Y
  sleep 5; shot 17-igst-pdf-share-sheet; grab_pdf igst-invoice
  step 20_dismiss_share_sheet <<'Y'
- tapOn:
    point: "50%,5%"
- extendedWaitUntil:
    visible: "Bill ready"
    timeout: 20000
Y
  step 21_done_home <<'Y'
- tapOn: "Done"
- extendedWaitUntil:
    visible: "Create a bill by typing or speaking"
    timeout: 20000
Y

  # ---------- 5. CGST + SGST bill (same-state party), item typed on the bill is saved ----------
  step 22_bill_cgst_sgst <<'Y'
- tapOn: "Create a bill by typing or speaking"
- tapOn:
    id: "party"
- inputText: "Demo"
- tapOn: "Use Demo Traders Lucknow"
- scrollUntilVisible:
    element: "Place of supply and tax"
    direction: DOWN
- assertVisible: "Auto: .* is your own state, so CGST \\+ SGST at half each."
- scrollUntilVisible:
    element:
      id: "item-1"
    direction: DOWN
- tapOn:
    id: "item-1"
- inputText: "Socks pair"
- hideKeyboard
- tapOn:
    id: "hsn-sac-optional"
- inputText: "6115"
- tapOn:
    id: "rate"
- inputText: "60"
- tapOn:
    id: "gst"
- inputText: "12"
- tapOn:
    id: "qty"
- eraseText: 5
- inputText: "10"
- hideKeyboard
- scrollUntilVisible:
    element: "Total"
    direction: DOWN
- assertVisible: "CGST"
- assertVisible: "SGST"
- assertNotVisible: "IGST"
- assertVisible: "₹672"
Y
  shot 18-bill-cgst-sgst-totals
  step 23_cgst_sgst_saved_share <<'Y'
- tapOn: "Save and share"
- extendedWaitUntil:
    visible: "Bill ready"
    timeout: 30000
- assertVisible: "₹672"
Y
  shot 19-share-cgst-sgst-bill
  step 24_cgst_sgst_pdf_real_expo_print <<'Y'
- tapOn: "Download PDF"
- extendedWaitUntil:
    visible: ".*"
    timeout: 8000
Y
  sleep 5; shot 20-cgst-sgst-pdf-share-sheet; grab_pdf cgst-sgst-invoice
  step 25_dismiss_share_sheet_2 <<'Y'
- tapOn:
    point: "50%,5%"
- extendedWaitUntil:
    visible: "Bill ready"
    timeout: 20000
- tapOn: "Done"
- extendedWaitUntil:
    visible: "Create a bill by typing or speaking"
    timeout: 20000
Y
  step 26_typed_item_now_saved <<'Y'
- tapOn: "Create a bill by typing or speaking"
- tapOn:
    id: "party"
- inputText: "Demo"
- tapOn: "Use Demo Traders Lucknow"
- scrollUntilVisible:
    element:
      id: "item-1"
    direction: DOWN
- tapOn:
    id: "item-1"
- inputText: "socks"
- assertVisible: "Use Socks pair"
Y
  shot 21-bill-typed-item-now-suggested
  step 27_leave_bill <<'Y'
- tapOn: "Use Socks pair"
- assertVisible: "6115"
- tapOn: "Back"
- extendedWaitUntil:
    visible: "Create a bill by typing or speaking"
    timeout: 20000
Y

  # ---------- 6. party ledger: record payment, date filter, PDF, edit party ----------
  step 28_parties_tab_ledger_list <<'Y'
- tapOn: "Parties"
- extendedWaitUntil:
    visible: "All parties and ledgers"
    timeout: 20000
- scrollUntilVisible:
    element: "Open ledger of Test Traders Delhi"
    direction: DOWN
- assertVisible: "Open ledger of Demo Traders Lucknow"
Y
  shot 22-parties-with-ledgers
  step 29_ledger_open <<'Y'
- tapOn: "Open ledger of Test Traders Delhi"
- extendedWaitUntil:
    visible: "Record payment"
    timeout: 20000
- assertVisible: "To receive from this party"
- scrollUntilVisible:
    element: "Sale bill INV-1001"
    direction: DOWN
Y
  shot 23-ledger-before-payment
  step 30_record_payment <<'Y'
- scrollUntilVisible:
    element: "Record payment"
    direction: UP
- tapOn: "Record payment"
- extendedWaitUntil:
    visible: "Save payment"
    timeout: 20000
- tapOn:
    id: "amount"
- inputText: "5000"
- hideKeyboard
Y
  shot 24-record-payment-form
  step 31_payment_saved_ledger_balance <<'Y'
- tapOn: "Save payment"
- extendedWaitUntil:
    visible: "Edit party details"
    timeout: 20000
- scrollUntilVisible:
    element: "Payment received"
    direction: DOWN
- assertVisible: "₹8,180.00"
Y
  shot 25-ledger-after-payment
  step 32_ledger_date_filter <<'Y'
- scrollUntilVisible:
    element:
      id: "from-yyyy-mm-dd"
    direction: UP
- tapOn:
    id: "from-yyyy-mm-dd"
- inputText: "2099-01-01"
- hideKeyboard
- assertVisible: "No bills or payments in this period."
Y
  shot 26-ledger-date-filter-empty-range
  step 33_ledger_this_month <<'Y'
- tapOn: "This month"
- scrollUntilVisible:
    element: "Sale bill INV-1001"
    direction: DOWN
- assertVisible: "Payment received"
Y
  shot 27-ledger-this-month
  step 34_ledger_share_pdf <<'Y'
- scrollUntilVisible:
    element: "Share PDF"
    direction: UP
- tapOn: "Share PDF"
- extendedWaitUntil:
    visible: ".*"
    timeout: 8000
Y
  sleep 5; shot 28-ledger-pdf-share-sheet; grab_pdf ledger
  step 35_dismiss_share_sheet_3 <<'Y'
- tapOn:
    point: "50%,5%"
- extendedWaitUntil:
    visible: "Edit party details"
    timeout: 20000
Y
  step 36_edit_party <<'Y'
- tapOn: "Edit party details"
- extendedWaitUntil:
    visible: "Save changes"
    timeout: 20000
- assertVisible: "12 Test Road.*"
- assertVisible: "07 - Delhi"
Y
  shot 29-edit-party
  step 37_edit_party_save <<'Y'
- tapOn:
    id: "address"
- eraseText: 60
- inputText: "12 Test Road, Connaught Place, New Delhi 110001"
- hideKeyboard
- tapOn: "Save changes"
- extendedWaitUntil:
    visible: "Edit party details"
    timeout: 20000
- assertVisible: "12 Test Road, Connaught Place.*"
Y
  shot 30-ledger-after-edit-party
  step 38_ledger_back_home <<'Y'
- tapOn: "Back"
- extendedWaitUntil:
    visible: "All parties and ledgers"
    timeout: 20000
- tapOn: "Home"
- extendedWaitUntil:
    visible: "Create a bill by typing or speaking"
    timeout: 20000
Y

  # ---------- 7. permissions ----------
  step 39_permission_microphone_speech <<'Y'
- tapOn: "Create a bill by typing or speaking"
- tapOn: "Speak"
- extendedWaitUntil:
    visible: ".*Would Like to.*|.*Don.t Allow.*"
    timeout: 20000
Y
  shot 31-permission-prompt-1
  step 40_permission_deny_all <<'Y'
- tapOn: "Don.t Allow"
- runFlow:
    when:
      visible: "Don.t Allow"
    commands:
      - tapOn: "Don.t Allow"
- assertVisible: "Microphone is off.*|Could not hear.*"
Y
  shot 32-permission-denied-note
  step 41_permission_camera <<'Y'
- tapOn: "Scan item"
- extendedWaitUntil:
    visible: "Camera needed to scan"
    timeout: 20000
- tapOn: "Allow camera"
- extendedWaitUntil:
    visible: ".*Would Like to Access the Camera.*|.*Don.t Allow.*"
    timeout: 20000
Y
  shot 33-permission-camera-prompt
  step 42_permission_camera_deny <<'Y'
- tapOn: "Don.t Allow"
- assertVisible: "Camera needed to scan"
- tapOn: "Not now"
- extendedWaitUntil:
    visible: "Speak"
    timeout: 20000
- tapOn: "Back"
- extendedWaitUntil:
    visible: "Create a bill by typing or speaking"
    timeout: 20000
Y
  step 43_permission_notifications <<'Y'
- tapOn: "Settings"
- extendedWaitUntil:
    visible: "Invoice look"
    timeout: 20000
- scrollUntilVisible:
    element: "Daily due reminder: off"
    direction: DOWN
- tapOn: "Daily due reminder: off"
- extendedWaitUntil:
    visible: ".*Would Like to Send You Notifications.*|.*Don.t Allow.*"
    timeout: 20000
Y
  shot 34-permission-notifications-prompt
  step 44_permission_notifications_deny <<'Y'
- tapOn: "Don.t Allow"
- extendedWaitUntil:
    visible: "Notifications are off"
    timeout: 20000
Y
  shot 35-notifications-off-alert
  step 45_settings_close <<'Y'
- tapOn: "OK"
- tapOn: "Back"
- extendedWaitUntil:
    visible: "Create a bill by typing or speaking"
    timeout: 20000
Y

  # ---------- 8. delete (the app has no per-party or per-item delete; "Delete all data" is the delete flow) ----------
  step 46_delete_all_confirm <<'Y'
- tapOn: "Backup"
- extendedWaitUntil:
    visible: "Delete all data of this business"
    timeout: 20000
- tapOn: "Delete all data of this business"
- extendedWaitUntil:
    visible: "Delete all data\\?"
    timeout: 10000
Y
  shot 36-delete-all-confirm
  step 47_delete_all_cancel_keeps_data <<'Y'
- tapOn: "Cancel"
- tapOn: "Parties"
- extendedWaitUntil:
    visible: "All parties and ledgers"
    timeout: 20000
- scrollUntilVisible:
    element: "Open ledger of Test Traders Delhi"
    direction: DOWN
Y
  step 48_delete_all_confirmed <<'Y'
- tapOn: "Backup"
- tapOn: "Delete all data of this business"
- tapOn: "Delete everything"
- extendedWaitUntil:
    visible: "Deleted"
    timeout: 20000
Y
  shot 37-deleted-alert
  step 49_after_delete_empty <<'Y'
- tapOn: "OK"
- tapOn: "Parties"
- extendedWaitUntil:
    visible: "No parties yet.*"
    timeout: 20000
Y
  shot 38-parties-empty-after-delete
  xcrun simctl shutdown "$U" >/dev/null 2>&1 || true
}

run_device small "$SMALL_UDID"
run_device large "$LARGE_UDID"
echo "failed steps: $FAILS" | tee -a "$RES"
exit $((FAILS>0 ? 1 : 0))
