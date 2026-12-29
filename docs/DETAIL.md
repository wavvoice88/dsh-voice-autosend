# Voice auto-send

A hands-free companion for the official Voice input plugin. It keeps its own microphone capture while idle and calls the official speech Remote for transcription. The official microphone button still works for manual dictation, and that manual path still auto-sends after the official transcript settles (same 1.8-second guard).

## Behavior

The composer dock has a **持续监听** button (on by default).

A small status word beside them shows the current stage (`监听中`, `收声中`, `转写中`, `待发送`, and pause reasons). While an utterance is being captured (`收声中`), a compact 80-bar live waveform shows the microphone level history, matching the official Voice input waveform.

The status word, button labels, tooltip text and waveform label follow the DSH UI language through the `voice-autosend` locale namespace: Simplified Chinese, English, Japanese, Spanish, French, German, Russian and Portuguese.

While 持续监听 is on, the assistant is idle, the draft is empty, DSH is focused and no official voice capture is active, this plugin keeps a microphone stream open and stores only the most recent **1.5 seconds** of audio in memory as a circular pre-roll. Nothing is uploaded or transcribed during idle.

1. When speech starts, the pre-roll is kept so the first syllable is not lost.
2. After about **2.2 seconds** of silence, the utterance is resampled to 16 kHz mono PCM16 WAV and sent to DSH's own `speech.transcribe` Remote (the same backend as Voice input, limits 4 MB / 120 seconds).
3. The transcript is inserted into the composer with `inputActions.insertText` using the insertion span captured when speech started.
4. After about **1.8 seconds**, if the draft is still exactly the inserted transcript and the composer is in its plain state, the plugin calls `inputActions.submit()`.
5. When the assistant starts replying, while there is any draft, when DSH loses focus, when the page is hidden, or while the official voice UI is active, the pre-roll stream is released. It reopens when the conditions are met again.

### Read-aloud pause

When the third-party `@memef1f1y/dsh-plugin-tts` read-aloud plugin is speaking, normal pre-roll capture is released and the status word shows **朗读中，说 OK 可停** (`Reading aloud — say OK to stop`). The 持续监听 preference is left unchanged: as soon as playback stops (finished, stopped, or paused), normal listening opens again by itself when the usual conditions hold. Detection uses the read-aloud plugin's DOM markers (`.dsh-tts-action[data-active]` and `.dsh-tts-reading-overlay[data-visible]`); without that plugin the check is a no-op.

While read-aloud is playing, a small command listener keeps the microphone open only to hear a stop word. After a short silence (0.65 s) it sends the utterance to the same official `speech.transcribe` Remote and checks the text against `ok`, `okay`, `okey`, `okok`, `ok啦`, `ok了`, `欧克`, `哦可`, `好`, `好的`, `停`, `停止`, `停一下`, `别读了`, `不要读了` (case and punctuation ignored). A match clicks the read-aloud stop control. Nothing is inserted into the composer and no message is sent; any other utterance is discarded. If the command listener has a microphone error, it retries after 5 seconds; the main listener returns to normal when reading stops.

Editing the draft, changing session, sending manually, a failed/empty transcription, or a changed insertion span cancels the pending insert/auto-send. The local pre-roll is discarded on failure; nothing is retried automatically.

## Limits

- No wake word and no speaker identification: any speech-like sound in the focused DSH window starts an utterance. A cough, another person, or speaker output can trigger it. Read-aloud from `dsh-plugin-tts` automatically pauses listening, but other speaker output still can trigger it; turn off 持续监听, or keep video paused / use headphones.
- A live `getUserMedia` stream is open while idle and 持续监听 is on. Audio stays in memory until an utterance is sent for transcription; no idle audio is uploaded.
- Speech detection is level-based, not a speech recognizer. A long pause mid-sentence can end the utterance early; noisy rooms can delay the end. The silence window is fixed at 2.2 seconds.
- Cloud transcription may consume quota and the auto-sent message consumes model tokens. Auto-send does not review transcription mistakes.
- If the official voice input plugin (or its speech Remote) is disabled, the continuous voice part cannot load.

## Tuning

Edit `client.js` in this plugin:

- `SILENCE_STOP_MS = 2200` — silence after speech before finishing the utterance.
- `DELAY_MS = 1800` — wait after the transcript is inserted before submitting.
- `DRAFT_SETTLE_MS = 400` — brief pause after speech ends before checking the draft.
- `PREROLL_MS = 1500` — how much audio is kept before the detected onset.
- `SPEECH_START_MS = 80` — how long a sound must stay above the level threshold before speech is considered to have started.
- `MAX_CAPTURE_MS = 110000` — hard cap per utterance to stay under the 120-second / 4 MB Host limit.
- The level threshold is the `threshold` line in `createPreRollListener`; change it only if a quiet or noisy microphone requires it.

After editing, use the DSH plugin manager to disable and re-enable the bundle, or reload the DSH window.
