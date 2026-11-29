### Remaining Code Risks and Evidence Needed

1. **5-Second Watchdog Heuristic**:
   - **Issue**: The 5-second watchdog is a heuristic and may not cover all edge cases, especially on slow devices.
   - **Evidence Needed**: Test the watchdog on a slow device to ensure it correctly handles delays and prevents duplicate screen pushes.

2. **Retry State During Blur**:
   - **Issue**: If a blur lands mid-retry, the retry state remains true until the next successful publish.
   - **Evidence Needed**: Add tests to verify that the retry state is reset correctly when a blur occurs during a retry.

3. **Fresh Verification Cost**:
   - **Issue**: Fresh verification costs a full load() per tap.
   - **Evidence Needed**: Test the performance of fresh verification on a low-end Android device with about 100 photo memories.

4. **Blur Mid-Alert**:
   - **Issue**: Background Home while the alert is up, then press its buttons.
   - **Evidence Needed**: Add tests to ensure that the Home controls are enabled on the first visible frame after back-navigation.

5. **Retry State on VoiceOver and TalkBack**:
   - **Issue**: Ensure that VoiceOver and TalkBack correctly announce the label change and disabled state of the Retry button.
   - **Evidence Needed**: Test the Retry button with VoiceOver and TalkBack enabled.

6. **iOS Alert Button Order**:
   - **Issue**: iOS alert button order is untested.
   - **Evidence Needed**: Add tests to ensure that the iOS alert button order is correct.

7. **No Integration Tests**:
   - **Issue**: The harness runs the real index.tsx but mocks FigmaHome as a string. The component’s disabled and opacity rendering is untested in source.
   - **Evidence Needed**: Write integration tests that render the FigmaHome component and verify its disabled and opacity rendering.

8. **No Performance Tests**:
   - **Issue**: The 100-memory test only logs timings and asserts nothing. It says so itself (Mac harness, not native).
   - **Evidence Needed**: Write a performance test that measures the actual performance of loading 100 memories on a real Android device.

9. **No Edge-Case Tests**:
   - **Issue**: The store failure, refocus failure, a changed draft, and the stale-alert case do not have edge-case tests.
   - **Evidence Needed**: Write edge-case tests for store failure, refocus failure, a changed draft, and the stale-alert case.

### Summary

The remaining code risks are primarily related to edge cases, performance, and integration. To address these, additional tests should be written to ensure that the application behaves correctly under various conditions and performs well on different devices.