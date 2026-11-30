**Docs check:** I opened these pages, but only their titles and headers loaded, not the property details. I did confirm that Expo SDK 57 ships React Native 0.86 (later patched to 0.86.2/0.86.3). The flagged points below come from my own knowledge and still need checking against the docs:
- https://reactnative.dev/docs/0.86/scrollview
- https://reactnative.dev/docs/0.86/flatlist
- https://docs.expo.dev/guides/keyboard-handling/
- https://expo.dev/changelog/sdk-57

**Observed (from your notes):** QA17 behavior worked. QA3's filter passed but missed the dietary field. QA4 passes the 1325 domain tests plus typecheck and lint. Its native tests haven't run.

**Hypotheses (unverified):**
- `automaticallyAdjustKeyboardInsets` is iOS-only, so on Android QA4 may rely on Android's own window resizing (`softwareKeyboardLayoutMode`), and edge-to-edge may affect that.
- Nesting the form ScrollView inside the FlatList could cause nested-scroll problems.
- QA3's miss could be a test-automation issue rather than an app bug.

**Top 3 tests:**
1. On an Android emulator, open the add form with the keyboard up, focus dietary, then assistance. Both stay visible and Save is reachable.
2. Enter a draft, Cancel, then force-stop and relaunch. Resume shows the exact text.
3. With 1,000 guests, the filter works and opening or closing the add form doesn't break scrolling.

**Alternatives:** a separate form screen or modal, KeyboardAvoidingView, or react-native-keyboard-controller.
