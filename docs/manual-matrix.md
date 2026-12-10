# Manual test matrix

The automated suites (`pnpm check`, `pnpm e2e`) run Chromium with a phone profile against the built
bundle. They do not cover a real installation or a click on a system notification: Playwright
cannot install a PWA or interact with operating-system notifications. The e2e suite also blocks
the service worker everywhere except `e2e/pwa.spec.ts`, and it never sees a fired system
notification. Everything below is checked by hand before a release.

Serve the build over HTTPS or on `localhost` (service workers and notifications need a secure
context): `pnpm build && pnpm preview`, or the hosted copy once there is one. Record each run with
date, device, OS and browser version, and the result.

## 1. Android, Chrome: install, notifications, reminder

1. Open the app, choose a place, enter an indoor reading.
2. Wait for the "Als App installieren" card on the Now screen, tap "Installieren" and confirm.
   Expected: an icon with the window-and-drop artwork appears on the home screen; the app opens
   standalone (no browser bar) at the Now screen.
3. In Settings, turn on "An gute Zeiten zum Lüften erinnern" and "Auch als Systembenachrichtigung
   anzeigen", and allow notifications when Chrome asks. Expected: no "blockiert" note under the
   switch.
4. On Now, start an airing with "Lüften starten". Switch to another app and wait until the
   planned minutes are over, keeping Taupunkt open in the background.
   Expected: one system notification "Die Lüftzeit ist um. Schließ jetzt die Fenster." and the same
   text in the banner inside the app.
5. Tap the notification. Expected: Taupunkt comes to the front on the Now screen, the timer panel
   shows the overrun, "Fenster geschlossen" logs the airing.
6. Reminder: with reminders on, keep the app open during a daytime hour that the Plan screen marks
   as best or also good (verdict "Lüften"). Expected: within a minute, a system notification "Gute
   Zeit zum Lüften: …" and the banner; no second reminder in the same hour; at most three per day.
   Tap it: the app focuses at Now.
7. Turn the device offline and reopen the installed app. Expected: the app loads, shows the last
   forecast with its age, and the verdict still works for a new indoor reading.
8. Revoke the notification permission in Android settings and reopen Settings in the app.
   Expected: the "blockiert" note is shown.

## 2. iOS / iPadOS, Safari: install and the notification limitation

1. Open the app in Safari, then Share > "Zum Home-Bildschirm". Expected: the apple-touch icon
   (window and drop on blue) and the name Taupunkt; the app opens standalone.
2. In Settings, read the reminders section. Expected: it states that reminders and the timer work
   only while Taupunkt is open.
3. On iOS 16.4 or later, in the installed app, turn on system notifications and allow them.
   Start a timer and keep the app in the foreground until it ends. Expected: the in-app banner
   appears; a system notification may appear. With the app closed or suspended, nothing fires; this
   is the documented limitation, not a defect.
4. Offline: enable airplane mode and open the installed app. Expected: the app loads with the last
   forecast.

## 3. Desktop rendering: Firefox and Safari

For Firefox (current release) and Safari (current macOS release), at a narrow (about 400 px) and a
wide window:

1. Walk through Now, Plan, Log, Calculator and Settings in light and dark theme (Settings >
   Darstellung > Farben). Expected: layout as in Chromium; chart bars, night bands and markers
   visible; no clipped text in the bottom navigation.
2. Keyboard only: Tab through each screen; activate navigation links with Enter. Expected: visible
   focus ring everywhere; focus lands on the screen heading after navigating; on Plan, the chart
   takes focus and the arrow keys change the hour readout.
3. Log > "Drucken oder als PDF". Expected: print preview with title, place, table and the
   estimate note; no navigation or buttons.
4. Firefox: confirm there is no install card (Firefox desktop has no install prompt) and that the
   Settings "App" section is absent.

## 4. One complete airing with timer and log entry

On any device:

1. Enter an indoor reading that yields "Jetzt lüften" or "Kurz lüften".
2. Start the timer, actually open the window, and close it when the time is up; tap "Fenster
   geschlossen". Expected: the Log shows an airing entry with the planned and actual minutes and
   the liters estimate, indoor and outdoor air at the start.
3. Within two hours, measure again and enter the reading. Expected: Settings > Räume shows the
   room's factor changed from 1,00 (unless the measured drop matched the estimate exactly).
4. Export JSON and CSV from the Log. Expected: both files download; the CSV opens in a
   spreadsheet with one row per entry.

## 5. Storage full

In a desktop browser with developer tools:

1. Create some log entries (a few readings and one airing).
2. In the console, fill `localStorage` with a filler key until the browser refuses:

   ```js
   let s = 'x'.repeat(100_000)
   try {
     for (let i = 0; ; i++) localStorage.setItem('filler' + i, s)
   } catch (e) {
     console.log('full', e.name)
   }
   ```

3. Enter another indoor reading. Expected: either it is saved and the oldest tenth of the log is
   gone (trim), or, when even the trimmed log does not fit, the banner "Der Browserspeicher ist
   voll …" appears. In both cases the existing rooms and settings are unchanged and the app keeps
   working.
4. Remove the filler keys (`Object.keys(localStorage).filter((k) => k.startsWith('filler'))
.forEach((k) => localStorage.removeItem(k))`), reload, enter a reading. Expected: no banner, the
   entry is saved.

## 6. Update while open

1. With the installed app open, deploy a new build to the same location.
2. Reload or restart the app (the update check runs when the page loads). Expected: the page
   reloads once on the new version (Settings shows the
   new version number); a running timer continues; an indoor reading that was being typed but not
   saved is lost (known limitation, see README).
