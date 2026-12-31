# Changelog

Versioning: `MAJOR.MINOR.PATCH` (semantic versioning).
Each release is a git tag (`v0.1.0`). Newest first.

## 0.10.0
- The full screen button, now on the phone too, opens a living scene, upright or sideways, also on the website. Turning the phone sideways on Today does the same. You see the weather outside right now. Snow, rain, fog, clouds or a clear sky, in the light of the hour, with the sun or the real moon.
- Now and then somebody passes by: which animals depends on the part of the world you are in. It is worked out on your device and sent nowhere.
- In the corner: your task, the time left (or the clock) and the weather. Tap or move the mouse for pause, done, sound and the way back to Compass. In the phone app it fills the whole screen, which stays on while the timer runs.
- You can switch off the turning in Settings.
- Safer: one damaged item can no longer keep Compass from starting, a backup file can never replace what you have, an item dated far in the future no longer blocks your changes, a hostile mail cannot keep the helper busy, and the local server only serves the app itself.

## 0.9.6
- Calendar: the sleep your Garmin measured takes the place of the sleep you planned, with your plan in words next to it: "Sleep 03:10 to 09:40 (Garmin), planned 02:00 to 08:00". Your own block is not changed. Without a planned sleep, the measured one shows by itself. "Calendars" can switch it off.
- "Free today" counts with the real sleep.

## 0.9.5
- "Free today" is what is really left: your tasks are taken off too. Press it to see the sum.
- Calendar: a workout task with a time, the class inside it and what your watch saw are one block instead of three.
- Calendar: press a long block of your own, such as Sleep, anywhere to change it. "New at 14:00" in its form puts something on top of it.

## 0.9.4
- The time budget moved out of the calendar: it is a tile on Tasks now, "Free today". Press it to see what the day holds.

## 0.9.3
- Calendar, Day: a line with your time budget, such as "3 h 20 min free · 2 h planned". It counts what lies between your blocks and appointments; today counts from now. Press it to see what the day holds. Nothing moves by itself.
- A task can be an anchor (tick it in the task): it comes first in the budget, and is never one to move.

## 0.9.2
- Calendar: press an empty hour in the week or the day for a small form: a name, from, to, and the days it comes back on. That makes a block of time, such as work or sleep, with nothing to tick off. Or let it be a task.
- Press a block to change it, to leave it out on one day, or to delete it. When the same thing is also in Google Calendar, you see it once.
- Every time you type is on the 24-hour clock. Press it to slide two wheels, or type 9, 930 or 9:30.
- Week and Day: no shade behind today, the red line is enough.
- Month, Week, Day, List: a soft bar with a pill that glides to the one you press.
- "Calendars" says what comes from Compass and what from Google. Your tasks always show. The fullest calendars come first, the empty ones are folded away.

## 0.9.1
- Calendar: the list opens at today. Earlier days of the week are above it.
- Today: calmer buttons. "Not now" is gone; the arrows show another task, and ↑ under Then puts one first.
- The appointments from your phone are in the calendar on your other devices too. They travel with the sync, encrypted when you switched that on. They are not in the backup file you download.

## 0.9.0
- Workouts from your watch are in the calendar at the time you really trained. Press one for its length and heart rate. The phone app brings them, sync takes them to your other devices.
- The same for meditations that an app on your phone writes down.
- A task like "Tuesday workout" or "Morning meditation 10 min" ticks itself when there was one that day, with the details in its notes. The weekday, the part of the day and the minutes in its name have to fit.
- Calendar: long appointments such as work or sleep are a soft band behind the rest. A workout during a class you booked is one block with it. Short things at the same time stand side by side.
- Calendar: "Calendars" shows or hides tasks, workouts and each Google calendar.
- Data: the workout tile says what it was, when, and your heart rate.

## 0.8.0
- Your own database file: when you run Compass on your computer and are signed in, it keeps a real SQLite copy in `~/.local/share/compass` after each sync, with one for each of the last 7 days you used it and one for every month.

## 0.7.2
- Search looks through all your tasks: open ones first, then finished ones.
- Find repeats only suggests open tasks. Finished ones are your history.

## 0.7.1
- Archive a direction, a goal or a task: it stays, with everything in it, but no longer shows. The archive is at the bottom of Tasks, where you can look inside or bring it back.
- Sync: what an older version does not know is no longer wiped by it.
- Safer: a device with a wrong clock or a damaged Drive file can no longer undo your changes or lock you out, a broken weather answer cannot stop Compass, and a Drive copy without encryption is never taken over unasked.

## 0.7.0
- Give a task a time and it is a block in the calendar, with a length (30 minutes unless you change it). Move it, stretch it, or press a free hour in the week to fill it. Without a time it stays a task for the day.
- Today: a verse for the day in Sanskrit, with its meaning in English or Hindi. The bookmark keeps it in your journal. You can turn it off in Settings.
- Today: "Then" can be folded away, and the task and its buttons are smaller.
- Today: the block you are in comes first until it ends.
- Calendar: a Day view, between Week and List.
- Calendar: a day shows its first three tasks and "17 more". Focus and Your day make room for it, also when you hold the phone sideways.
- Phone app: your appointments from Google Calendar in the calendar, reading only. They stay on the phone and are never stored or synced.
- Phone app: a quiet reminder 10 minutes before a block, if you tick it in the task. It says the time, never the name.

## 0.6.0
- Device numbers: the phone app leads. The laptop only adds what Health Connect does not have, so two readings of the same thing no longer mix.
- "Daily data" is now called "Data", with calories burned. In the phone app: today's heart rate as a line, with the time of the last beat.
- Body Battery says from what time it is.
- Task notes are Markdown, with boxes you can tick ("+ Tick box"). A repeating task starts its next round with open boxes.
- Phone app: quiet reminders, at most two a day, without sound and without task names. Off until you switch them on in Settings.
- Phone app: Body Battery, stress and sleep score straight from Garmin, with your own key. The key stays on the phone, encrypted.
- Scroll bars match the page.
- Sun and moon stand where they really are for your place: low in winter, high in summer, and no moon when it is not up. They no longer cover the name of the city.
- Your day on a phone is one block without words: six numbers from today (press them to open Data or the journal), a glass of water that fills up, and how you feel.
- Data: parts you can fold away (tasks, body metrics, weather, mail). Lines instead of bars, for 2 weeks, 3 months or a year; a number that is not from today says its day.

## 0.5.5
- Calendar: "+ Add" on every day from today on. Type something new, or tick several of your tasks and put them on that day.
- Tasks: "Find repeats" shows what you have more than once. Keep one or leave them; it can be undone while the window is open.
- Calendar: finished tasks come last, and the buttons fit on one row on a phone.

## 0.5.4
- Today on a phone: Focus and Your day are one row each, closed until you press them, and everything sits closer together.

## 0.5.3
- Journal: nothing is open until you press an entry; press it again to close it. On a phone the entries are small cards, and an open one has a way back.
- Tasks on a phone: the three numbers at the top take much less room.
- Choosing a place turns the weather on, so sunrise and sunset are right at once.
- Tick boxes in Settings are large enough for a thumb on a phone.

## 0.5.2
- Important: when the database could not be opened (a second tab, or a page that was just closing), SQLite could in rare cases delete it. Now it is always kept.
- The laptop and the phone app no longer overwrite each other's Garmin and Withings numbers back and forth.
- When signing in to Google fails, Settings says why. Before, the message was wiped at once.
- Daily data shows workout and meditation minutes, which the private phone app adds. A year of numbers is quick to look up.

## 0.5.1
Security, after an independent review:
- With encryption on, an unencrypted file in Drive is refused, also after signing out and in. Nothing is ever uploaded unencrypted unless you turn encryption off.
- The check before each commit also looks into binary files, `vendor/` and files with unusual names.
- The helper does not send a login along to another server, and ignores mails dated in the future. The test server refuses other websites.

## 0.5.0
- Today: press the task to open it, press its date to choose another. Its direction and goal come up when you point at it.
- Every date next to a task, also an overdue one, can be pressed to choose another. Dates read 04-Dec instead of 12-04.

## 0.4.0
- A new look, "Horizon soft": every page sits on a quiet landscape that follows the real time. The sun rises and sets with your location's times, at night there are stars and the moon as it is tonight. Light, dark or automatic (by daylight, the default), full screen, and one font (Roboto).
- Today shows one task at a time. The arrows (and the arrow keys) go through all open tasks: today's, then planned days, then those without a date.
- Tasks and Goals are one page: a few numbers on top, then your directions as boxes with a ring that fills as tasks get done. Open one to see its goals, open a goal to see its tasks. The plain list and the search are one click away.
- Before your watch's first sync of the day, yesterday's numbers stay on Today and say so.
- Two bars that fold away: Focus (timer, sounds) on the left, Your day (weather, daylight, sleep, body numbers as small icons with the time your watch last synced, mail) on the right. The double add boxes are gone; backup is in Settings.
- A + in the corner slides out two buttons: a to-do (with its day and goal) and the journal. Journal entries are written in Markdown and shown as a tree by topic or by day; the local model gives each one a topic, which you can change. "Find tasks in this" turns an entry into a list you correct before anything is added. Feelings without words are small faces on their day (database migration 6).
- Your own order for today (database migration 4): new thoughts go on top, "Not this one" and the arrow change the order.
- With sleep data, the local model judges your energy, writes the lines under the task, and suggests how long to work and a lighter task. It may only use words from your task; anything it makes up is thrown away. Sleep comes from your device; "How do you feel?" comes up after each Garmin update (about hourly): five calm faces, a few words if you like, and it leaves after ten seconds. Every answer is kept with its time in a new journal table (database migration 5; earlier moods are copied in).
- Page links are always visible: on top on a computer, at the bottom on a phone.
- Garmin (official Personal API) and Withings: sleep (length, times, stages, stress, oxygen, breathing), Body Battery, heart rate, steps and weight, fetched by a small helper on your own computer (`backend/`, started by `scripts/serve.py`). The numbers reach your phone through Drive sync.
- Withings scales also bring body fat, muscle, water, bone, visceral fat, metabolic age and pulse, in three small boxes. Connecting needs no copying of codes any more.
- Fixed: something added or changed while a sync was finishing could be lost.
- Mail digest: what may need a reply, what you wait for, senders you never open. Read-only, senders and subjects only.
- Ghostfolio: how close to a million, under goals and directions about that.
- `scripts/serve.py` no longer serves `private/`, `data/` or hidden files.
- Google sync stays signed in when you refresh the page, and renews quietly. The sign-in is kept for the open tab only.
- The line on Today names where you are (area and city, from OpenStreetMap through the helper) instead of "Current location", and follows you when you move.
- Backup now includes focus sessions and settings (version 4), and the journal (version 5). Import adds missing sessions and asks before replacing settings; older backups still load.
- Daily data is grouped by source (your tasks, Garmin, weather, mail), with one box for open tasks and tasks finished today. It shows only what was measured, never an empty box. The form to type numbers in is there only when no device measures your sleep.
- Garmin is read once an hour while Compass is open, mostly with a single request.
- README: file list and tests brought up to date.

## 0.3.0
- Repeating tasks. The Repeat menu offers every day, weekdays, every week, every month and every N days; yearly, chosen weekdays and "nth weekday of the month" rules are kept when they come in from a backup or import. Daily and every-N-days count from the day you finish; weekly, monthly and yearly stay on their dates (a monthly task on the 31st stays on the 31st, or the month's last day). Finishing keeps a done copy.
- Focus timer: "Focus on this" shows Focusing and the minutes so far, with Stop; stopping early, skipping or switching task saves the minutes focused; the timer survives a reload; the task menu lists only today's and overdue tasks; "Focus on this" always starts focus time, never a break.
- Settings lists only connectors that work; the planned ones are named on one "Coming later" line.
- Repeat shown as a small mark on the task row; backup import keeps repeat rules (database migration 3, old sync files still load).
- `scripts/serve.py`: dev server that never caches, so the page can't half-update.
- Test fixes: the smoke test no longer downloads backup files, and its own checks now fail the run.

## 0.2.0
- Star a task; starred tasks sort first in every list (database migration 2, old data and old sync files still load).
- Directions & goals start folded and only build what you open.
- Weather: clear messages when location fails, and they survive a page redraw.
- Backup import keeps stars. Neutral wording in the goal and direction prompts.

## 0.1.0
First commit. Static site, local SQLite (WASM, in a worker) with optional Google Drive sync,
Direction → Goal → Task hierarchy, Now dashboard, calendar, focus timer, connectors (manual, weather).
Code split into `core/`, `db/`, `sync/`, `ui/`, `features/`, `connectors/`, `pages/`.
