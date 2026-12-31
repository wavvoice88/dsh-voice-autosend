# Voice auto-send

A hands-free companion for the official Voice input plugin. It keeps its own microphone capture while idle and calls the official speech Remote for transcription. The official microphone button still works for manual dictation, and that manual path still auto-sends after the official transcript settles (same short settle/guard).

## Behavior

The composer dock has a **持续监听** button (on by default). Window topmost is a separate local plugin (`@local/dsh-window-topmost`).

A small status word beside them shows the current stage (`监听中`, `收声中`, `转写中`, `待发送`, and pause reasons). While an utterance is being captured (`收声中`), a compact 80-bar live waveform shows the microphone level history, matching the official Voice input waveform.

The status word, button labels, tooltip text and waveform label follow the DSH UI language through the `voice-autosend` locale namespace: Simplified Chinese, English, Japanese, Spanish, French, German, Russian and Portuguese.

While 持续监听 is on, the assistant is idle, the draft is empty, DSH is focused and no official voice capture is active, this plugin keeps a microphone stream open and stores only the most recent **1.5 seconds** of audio in memory as a circular pre-roll. Nothing is uploaded or transcribed during idle.

1. Each new listener first calibrates the microphone noise floor for about **0.35 s**, then keeps adapting the floor slowly while idle. Speech starts above roughly floor × 2.5; after speech has started, quiet is judged below roughly floor × 1.5 (dual thresholds), with a short smoothed level so isolated clicks do not reset the silence clock.
2. When speech starts, the pre-roll is kept so the first syllable is not lost.
3. After about **0.9 seconds** of silence, the plugin makes a fast pause probe: it transcribes the audio so far and ends the utterance immediately if the text looks complete (terminal punctuation, or an ordinary ending that is not a dangling connector). If the text ends with a comma-like mark or a dangling connector such as 然后 / 因为 / 但是 / 还有 / 比如说, it keeps recording and waits for the continuation; if no continuation arrives, it force-finishes after **3.5 seconds** of total silence. The complete-pause path reuses the probe transcript, so it still makes one transcription request.
4. The utterance is resampled to 16 kHz mono PCM16 WAV and sent to DSH's own `speech.transcribe` Remote when needed (the same backend as Voice input, limits 4 MB / 120 seconds).
5. **Wake word gate is currently OFF** (`WAKE_REQUIRED = false` in `client.js`) because it proved awkward in daily use: the transcript is inserted as-is. The optional code path still exists: if `WAKE_REQUIRED` is set to `true`, the transcript must start with `小满` or `小克` (also accepting ASR variants `晓满`, `小可`, `晓克`, `小科`, `小课`, optional leading filler, punctuation ignored), the wake word is stripped, and transcripts without it (or wake word only) are discarded without inserting or sending.
6. The remaining transcript is inserted into the composer with `inputActions.insertText` using the insertion span captured when speech started.
7. After **0.2 s** settle plus **0.5 s** guard, if the draft is still exactly the inserted transcript and the composer is in its plain state, the plugin calls `inputActions.submit()`.
8. When idle, the pre-roll stream is released if DSH loses focus, the page is hidden, the assistant starts replying, there is a draft, or the official voice UI is active. **Once speech has started (`capture`), losing focus no longer stops the listener** — the utterance is allowed to finish, transcribe and auto-send even if you switch to another window mid-sentence. Idle listening reopens when the conditions are met again.

### Read-aloud pause

When the third-party `@memef1f1y/dsh-plugin-tts` read-aloud plugin is speaking, normal pre-roll capture is released and the status word shows **朗读中，说 OK 可停** (`Reading aloud — say OK to stop`). The 持续监听 preference is left unchanged: as soon as playback stops (finished, stopped, or paused), normal listening opens again by itself when the usual conditions hold. Detection uses the read-aloud plugin's DOM markers (`.dsh-tts-action[data-active]` and `.dsh-tts-reading-overlay[data-visible]`); without that plugin the check is a no-op.

While read-aloud is playing, a small command listener keeps the microphone open only to hear a stop word. After a short silence (0.5 s) it sends the utterance to the same official `speech.transcribe` Remote. Matching is deliberately loose: `ok` / `okay` / `okie` / `欧克` / `欧可` / `哦可` plus trailing particles (`OK啊`, `okay呀`, `ok了`) count, as do the Chinese commands `好`, `好的`, `好`, `行`, `可以了`, `停`, `停一下`, `别读了`, `不要读了`, `别念了`, `安静`, `闭嘴`, and common stop words in the other UI languages (for example `stop`, `silencio`, `basta`, `arrête`, `stopp`, `стоп`, `pare`, `止めて`). Case, full-width forms, punctuation and surrounding fillers (`嗯`, `呃`, `啊`, `呀`) are ignored. A match clicks the read-aloud stop control. Nothing is inserted into the composer and no message is sent; any other utterance is discarded. If the command listener has a microphone error, it retries after 5 seconds; the main listener returns to normal when reading stops. The command listener's noise threshold is capped lower (0.022 instead of 0.05) and each capture is forced through after 3.5 seconds, so read-aloud audio bleeding into the microphone does not hold the utterance open forever.

### Spoken stop-generation command

While the assistant is running (`session.running`), the plugin keeps a short command listener open (only when 持续监听 is on, DSH is focused and visible). Saying `停` / `停下` / `停下来` / `停止` / `停止生成` / `取消` / `取消任务` / `算了` / `stop` / `cancel` (with common particles/fillers and punctuation ignored) clicks the composer's visible **停止生成 / Stop generating** control, cancelling the current turn just like clicking it manually. Any other utterance is discarded; nothing is inserted or sent. During this wait the status remains 等回答结束. When the turn ends, times out or is cancelled, the listener closes and normal listening resumes.

Editing the draft, changing session, sending manually, a failed/empty transcription, or a changed insertion span cancels the pending insert/auto-send. The local pre-roll is discarded on failure; nothing is retried automatically.

## Limits

- No wake word and no speaker identification: any speech-like sound in the focused DSH window starts an utterance. A cough, another person, or speaker output can trigger it. Read-aloud from `dsh-plugin-tts` automatically pauses listening, but other speaker output still can trigger it; turn off 持续监听, or keep video paused / use headphones.
- A live `getUserMedia` stream is open while idle and 持续监听 is on. Audio stays in memory until an utterance is sent for transcription; no idle audio is uploaded.
- Speech detection is level-based, not a speech recognizer. The fast pause probe uses punctuation and connector words as a conservative endpoint hint, not real semantic understanding; an ordinary pause inside a sentence without such a cue can still end the utterance early, and steady noise that rises during speech can still delay the end.
- Cloud transcription may consume quota and the auto-sent message consumes model tokens. Auto-send does not review transcription mistakes.
- If the official voice input plugin (or its speech Remote) is disabled, the continuous voice part cannot load.

## Tuning

Edit `client.js` in this plugin:

- `SILENCE_STOP_MS = 900` — first pause before the endpoint probe (or the stop point for command listeners).
- `SILENCE_MAX_MS = 3500` — total silence before a forced finish when the probe says the sentence is unfinished.
- `CALIBRATE_MS = 350` — noise-floor calibration at the start of each main listener.
- `DELAY_MS = 500` — wait after the transcript is inserted before submitting.
- `DRAFT_SETTLE_MS = 200` — brief pause after speech ends before checking the draft.
- `PREROLL_MS = 1500` — how much audio is kept before the detected onset.
- `SPEECH_START_MS = 80` — how long a sound must stay above the level threshold before speech is considered to have started.
- `MAX_CAPTURE_MS = 110000` — hard cap per utterance to stay under the 120-second / 4 MB Host limit.
- Level thresholds are the `startThreshold` / `stopThreshold` lines in `createPreRollListener`'s `handle`; the idle noise floor adapts slowly, so change the multipliers only if a quiet or noisy microphone requires it.

After editing, call `plugin_manager set_plugin` on `include:voice-autosend` with `enabled: true` to recompose and reload the client bundle. No restart is needed.
