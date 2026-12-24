# A two-minute handoff

Start Relay using the [quick start](../README.md#quick-start). Use fictional data only.

1. Open [Relay](http://127.0.0.1:4310). Follow **Sign in to save a project**. Use `editor@relay.example` and the demo password `RelayDemo!26`.
2. Create a project named **May launch**. Choose **Add task**. Enter **Review**, set the start to 16 May 2026 and the duration to four days. Save.
3. Saving focuses the colored bar. Press Right twice. Two distinct presses on this bar are processed in order, even if the first save is still running. Wait for the status to show 18 May before refreshing. The task now spans 18–21 May, still four days.
4. After refresh, Tab back to the **Review** bar. Press Shift + Right to add a day. Use Shift + Left to return to four. Alternatively drag the bar by its center to move it or use the grip at the right edge to resize.
5. Open the home page in another tab. Select **Tokenized card vault API**, choose **Move +2d**, then **Reset sample data**. Reload the saved timeline. **Review** still starts on 18 May.
6. Sign out. Sign in as `viewer@relay.example` using the same demo password. Open **May launch** and inspect the read-only schedule.

If a creation gets a network warning, keep the form open and retry it there. Each submission has a number so an earlier draft arriving late cannot undo the later save. If a save reports a conflict, review the saved predecessor and dates before you choose which fields to keep. If a task has been deleted, copy your draft before closing the editor.

For another run, create a fresh project. The newest project appears first. To intentionally clear all saved demo projects and sessions, stop the server and run `npm run demo:reset` before restarting.
