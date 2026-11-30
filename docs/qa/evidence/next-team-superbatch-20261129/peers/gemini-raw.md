**Facts:** CasitaDex QA17 proved Android `EditText` scrolling, Cancel draft retention, and force-stop Resume recovery. Event Command QA3 passed 1,000-guest filtering, but `ListHeaderComponent` scrolled across 1,000 disabled rows, overshooting `dietary`. 1,325 domain tests/lint/typecheck pass; native QA4 remains unexecuted.

**Hypotheses & Challenge:** QA4 hypothesizes bounded `ScrollView` with `automaticallyAdjustKeyboardInsets` fixes reachability, but in RN 0.86 `automaticallyAdjustKeyboardInsets` is **iOS-only**. Under Expo SDK 57/RN 0.86 Android edge-to-edge, windows don't auto-resize for IME; without `KeyboardAvoidingView` (`behavior="padding"`) or `react-native-keyboard-controller`, `dietary`/`assistance`/Save risk occlusion. Swapping out `FlatList` resets roster scroll offset, and omitting `keyboardShouldPersistTaps="handled"` swallows first Save/Cancel taps.

**Top 3 Benign Acceptance Tests:**
1. Android/iOS IME open: reach `dietary`/`assistance` and single-tap Save/Cancel (`{flex: 1}` parent chain).
2. Filter/scroll 1,000-guest `FlatList`, Add then Cancel: verify filter and scroll offset persist.
3. Force-stop mid-add, relaunch: verify local-first draft recovery matches QA17.

**Alternatives:** Dedicated modal route keeping `FlatList` mounted, or `KeyboardAwareScrollView` (`react-native-keyboard-controller`).

**Docs** *(verified via search-indexed docs; direct scrape hit JS shells)*: https://reactnative.dev/docs/0.86/scrollview, https://reactnative.dev/docs/0.86/flatlist, https://docs.expo.dev/guides/keyboard-handling/, https://expo.dev/changelog/sdk-57.
