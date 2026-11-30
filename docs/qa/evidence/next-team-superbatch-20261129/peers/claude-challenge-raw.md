**Correction:** I was wrong about nesting. `if (adding) return <ScrollView>` unmounts the FlatList, so there's no nested scrolling. I didn't re-browse the docs this round.

**Observed:** On iOS, the screenshot shows both multiline fields and Save. Maestro couldn't target them, no save ran, and all 4 event hashes are unchanged. The CD Android data and draft survived a restart. Nothing native has passed yet.

**Residual tests, in priority order:**
1. **QA5 testIDs:** On iOS and Android, type into dietary and assistance with the keyboard up, then Save. Confirm one new hash.
2. **Android edge-to-edge:** Check that the focused field and Save stay visible.
3. **Dirty Cancel:** It should ask for confirmation. Discarding saves nothing, and a saved record survives a restart. Unsaved drafts aren't expected to come back.
