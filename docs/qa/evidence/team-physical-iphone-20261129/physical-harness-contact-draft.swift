import XCTest

final class PhysicalTeamFollowupTests: XCTestCase {
    @MainActor private func el(_ app: XCUIApplication, _ label: String) -> XCUIElement {
        app.descendants(matching: .any).matching(identifier: label).firstMatch
    }
    @MainActor private func tap(_ app: XCUIApplication, _ label: String, scroll: Bool = true) {
        let button = app.buttons.matching(identifier: label).firstMatch
        let e = button.exists ? button : el(app,label)
        XCTAssertTrue(e.waitForExistence(timeout: 15), label)
        if scroll {
            for _ in 0..<8 { if e.isHittable { break }; app.swipeUp() }
        }
        XCTAssertTrue(e.isHittable, label)
        e.tap()
    }
    @MainActor private func capture(_ app: XCUIApplication, _ name: String) {
        let a = XCTAttachment(screenshot: app.screenshot())
        a.name = name
        a.lifetime = .keepAlways
        add(a)
    }
    @MainActor private func field(_ app: XCUIApplication, _ id: String) -> XCUIElement {
        app.descendants(matching: .any).matching(NSPredicate(format: "(elementType == %d OR elementType == %d) AND (identifier == %@ OR label == %@)", XCUIElement.ElementType.textField.rawValue, XCUIElement.ElementType.textView.rawValue, id, id)).firstMatch
    }
    @MainActor private func enter(_ app: XCUIApplication, _ label: String, _ value: String) {
        let e = field(app,label)
        for _ in 0..<12 {
            if e.exists && e.isHittable { break }
            app.swipeUp()
        }
        XCTAssertTrue(e.waitForExistence(timeout: 10) && e.isHittable,label)
        e.tap()
        // Physical RN controlled input can lose a space during a rapid combined
        // XCTest typing call. Type each word and space distinctly and wait for
        // the exact displayed value rather than saving a malformed record.
        for (index,part) in value.components(separatedBy: " ").enumerated() {
            if index != 0 {
                e.typeText(" ")
                Thread.sleep(forTimeInterval: 0.2)
            }
            e.typeText(part)
            Thread.sleep(forTimeInterval: 0.2)
        }
        XCTAssertEqual(e.value as? String,value,label)
        print("PHYSICAL_FIELD_PASS "+label)
    }
    @MainActor private func hideKeyboard(_ app: XCUIApplication) {
        if app.keyboards.firstMatch.exists {
            let done = app.keyboards.buttons["Done"].firstMatch
            if done.exists { done.tap() }
            else {
                let p=app.coordinate(withNormalizedOffset: CGVector(dx:0.5,dy:0.24))
                p.tap()
            }
        }
    }
    @MainActor func testCasitaDexReminderReadOnly() {
        continueAfterFailure = false
        let app = XCUIApplication(bundleIdentifier:"com.designsbyfa.casitadex.platformqa")
        app.launch()
        tap(app,"Home",scroll:false)
        XCTAssertTrue(app.buttons["Search Memories"].waitForExistence(timeout:15))
        tap(app,"Add Reminder")
        let title=field(app,"Reminder title (Required)")
        XCTAssertTrue(title.waitForExistence(timeout:12))
        let date=app.buttons.matching(NSPredicate(format:"label MATCHES %@","[0-9]{4}-[0-9]{2}-[0-9]{2}")).firstMatch
        XCTAssertTrue(date.waitForExistence(timeout:10));date.tap()
        XCTAssertTrue(app.staticTexts["Choose a date"].waitForExistence(timeout:8))
        capture(app,"CD QA17 physical date picker")
        tap(app,"Done")
        let time=app.buttons.matching(NSPredicate(format:"label MATCHES %@","[0-9]{1,2}:[0-9]{2}.*[AP]M")).firstMatch
        XCTAssertTrue(time.waitForExistence(timeout:10));time.tap()
        XCTAssertTrue(app.staticTexts["Choose a time"].waitForExistence(timeout:8))
        capture(app,"CD QA17 physical time picker")
        tap(app,"Done")
        tap(app,"Cancel",scroll:false)
        XCTAssertTrue(app.buttons["Search Memories"].waitForExistence(timeout:12))
        print("PHYSICAL_CD_HOME_DATE_TIME_CANCEL_PASS")
        // No save, no record inspection or deletion. Leave Home.
    }
    @MainActor func testEventCommandFreshGuestCreate() {
        continueAfterFailure = false
        let app=XCUIApplication(bundleIdentifier:"com.designsbyfa.eventcommand.researchqa")
        app.launch()
        XCTAssertTrue(app.staticTexts["Your events will appear here."].waitForExistence(timeout:20),"Fresh isolated package required, do not modify an existing collection")
        tap(app,"New event")
        enter(app,"Event name","QA iPhone Nov29 Event")
        hideKeyboard(app)
        tap(app,"Create event")
        XCTAssertTrue(app.staticTexts["QA iPhone Nov29 Event"].waitForExistence(timeout:20))
        capture(app,"EC QA5 physical synthetic event created")
        tap(app,"Guests",scroll:false)
        tap(app,"Add guest")
        enter(app,"guest-add-name","QA iPhone Guest")
        hideKeyboard(app)
        tap(app,"Dietary and accessibility details (optional)")
        enter(app,"guest-add-dietary","QA vegetarian")
        capture(app,"EC QA5 physical dietary entry")
        hideKeyboard(app)
        enter(app,"guest-add-assistance","QA assistance")
        capture(app,"EC QA5 physical distinct assistance input")
        hideKeyboard(app)
        tap(app,"Save new guest")
        XCTAssertTrue(app.staticTexts["1 household"].waitForExistence(timeout:15))
        capture(app,"EC QA5 physical saved one household")
        app.terminate()
        app.launch()
        XCTAssertTrue(app.staticTexts["QA iPhone Nov29 Event"].waitForExistence(timeout:20))
        tap(app,"Guests",scroll:false)
        tap(app,"QA iPhone Guest, party of 1, Pending")
        XCTAssertTrue(app.staticTexts["QA vegetarian"].waitForExistence(timeout:10))
        XCTAssertTrue(app.staticTexts["Host-only assistance notes: QA assistance"].exists)
        tap(app,"Edit RSVP for QA iPhone Guest")
        tap(app,"Save QA iPhone Guest as Attending")
        XCTAssertTrue(app.staticTexts["Attending"].waitForExistence(timeout:12))
        tap(app,"Preview guest copy for QA iPhone Guest")
        XCTAssertTrue(el(app,"guest-copy-preview").waitForExistence(timeout:12))
        XCTAssertFalse(app.staticTexts["QA assistance"].exists)
        capture(app,"EC QA5 physical public copy preview not sent")
        print("PHYSICAL_EC_CREATE_RESTART_RSVP_PREVIEW_PASS")
    }

    @MainActor func testEventCommandSyntheticContact() {
        continueAfterFailure = false
        let app=XCUIApplication(bundleIdentifier:"com.designsbyfa.eventcommand.researchqa")
        app.launch()
        XCTAssertTrue(app.staticTexts["QA iPhone Nov29 Event"].waitForExistence(timeout:20),"Only the exact synthetic event is authorized")
        tap(app,"Guests",scroll:false)
        tap(app,"QA iPhone Guest, party of 1, Attending")
        tap(app,"Edit guest details for QA iPhone Guest")
        tap(app,"Contact information (optional)")
        enter(app,"guest-contact-email","qa-iphone@example.invalid")
        hideKeyboard(app)
        enter(app,"guest-contact-notes","QA private note")
        hideKeyboard(app)
        let save=app.buttons.matching(identifier:"Save guest details").firstMatch
        for _ in 0..<12 { if save.exists && save.isHittable {break};app.swipeDown() }
        XCTAssertTrue(save.exists && save.isHittable)
        save.tap()
        app.terminate();app.launch()
        XCTAssertTrue(app.staticTexts["QA iPhone Nov29 Event"].waitForExistence(timeout:20))
        tap(app,"Guests",scroll:false)
        tap(app,"QA iPhone Guest, party of 1, Attending")
        let email=app.staticTexts["qa-iphone@example.invalid"].firstMatch
        let note=app.staticTexts["QA private note"].firstMatch
        XCTAssertTrue(email.waitForExistence(timeout:10))
        XCTAssertTrue(note.waitForExistence(timeout:10))
        XCTAssertTrue(app.staticTexts["QA vegetarian"].exists)
        capture(app,"EC QA5 physical saved synthetic contact and notes")
        tap(app,"Preview guest copy for QA iPhone Guest")
        XCTAssertTrue(el(app,"guest-copy-preview").waitForExistence(timeout:12))
        XCTAssertFalse(app.staticTexts["QA private note"].exists)
        XCTAssertFalse(app.staticTexts["QA assistance"].exists)
        capture(app,"EC QA5 physical public preview after private contact edit")
        print("PHYSICAL_EC_CONTACT_RESTART_PREVIEW_PASS")
    }
    @MainActor func testCasitaDexSyntheticDraftIfEmpty() throws {
        continueAfterFailure = false
        let app=XCUIApplication(bundleIdentifier:"com.designsbyfa.casitadex.platformqa")
        app.launch()
        tap(app,"Home",scroll:false)
        tap(app,"Add Memory")
        if app.alerts["Unfinished memory"].waitForExistence(timeout:2) || app.buttons["Resume draft"].exists {
            if app.buttons["Cancel"].exists {app.buttons["Cancel"].tap()}
            throw XCTSkip("Existing draft preserved; no test modification allowed.")
        }
        let id="Memory name (Required)",name="QA Physical Draft 20261129"
        let title=field(app,id)
        XCTAssertTrue(title.waitForExistence(timeout:12))
        let original=title.value as? String ?? ""
        guard original.isEmpty || original==id else {
            tap(app,"Cancel",scroll:false)
            throw XCTSkip("Existing nonempty draft preserved.")
        }
        enter(app,id,name)
        tap(app,"Cancel",scroll:false)
        XCTAssertTrue(app.buttons["Search Memories"].waitForExistence(timeout:12))
        app.terminate();app.launch()
        tap(app,"Home",scroll:false)
        tap(app,"Add Memory")
        tap(app,"Resume draft",scroll:false)
        let restored=field(app,id)
        XCTAssertTrue(restored.waitForExistence(timeout:12))
        XCTAssertEqual(restored.value as? String,name)
        capture(app,"CD QA17 physical exact resumed synthetic draft")
        tap(app,"Cancel",scroll:false)
        XCTAssertTrue(app.buttons["Search Memories"].waitForExistence(timeout:12))
        print("PHYSICAL_CD_DRAFT_RESTART_PASS; exact synthetic draft retained, no saved memory changed")
    }
}
