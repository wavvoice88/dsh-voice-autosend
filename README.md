# dsh-voice-autosend

[中文](#中文) · [English](#english)

![界面示意：状态字、收声波形与自动发送流程](preview.png)

> 界面示意图，不是实际截图。 / Illustration only, not a real screenshot.

## 中文

### 这是什么

给 **DeepSeek Harness (DSH) 桌面版**用的免手语音输入插件：空闲时保留最近 1.5 秒声音做预录，开口不丢第一字；停嘴约 0.9 秒先判断是不是说完了，没说完就继续听，说完后约 0.5 秒自动发送。底噪会自动校准，减少环境噪音造成的误判。

一个个人做的小工具，欢迎试用、提问题和给建议。

### 0.5.12 更新

- **底噪自适应**：每次开始监听先校准约 0.35 秒底噪，之后在空闲时慢慢跟随环境变化；开口和停下用两档门槛，短促噪音不再轻易重置静默计时。
- **短停顿先试探**：停嘴约 0.9 秒后先转写一次，判断是不是说完了。如果句尾像没说完（逗号、省略号，或“然后 / 因为 / 但是 / 还有 / 比如说 / 我想说的是”这类接续词），就继续录；最多等到总静默 3.5 秒再强制结束。完整句子会复用这次转写结果，不多发请求。
- **说完更快发**：文字进入输入框后约 0.2 秒检查、再约 0.5 秒自动发送（旧版是 0.4 + 1.8 秒）。
- **说停就停**：回答生成中，对麦克风说“停 / 停下 / 停下来 / 停止 / 取消 / 算了 / stop / cancel”等，会点下“停止生成”。
- **可选唤醒词**：`WAKE_REQUIRED` 仍默认 `false`（不开唤醒词）；需要时再打开。

### 界面与状态

输入框下方会显示一个小状态字和一个「持续监听：开/关」按钮：

- **监听中**：后台在保留最近 1.5 秒声音（只在内存里，不上传）；
- **收声中**：检测到说话，显示音量波形，并把预录和后面的内容一起收进来；
- **转写中**：停嘴约 0.9 秒后先做一次试探性转写；没说完会继续录（最多等到总静默 3.5 秒），说完后再走转写；
- **待发送**：文字插入输入框后再等约 0.5 秒（另加 0.2 秒检查）；
- **自动发送**：草稿没被改动就提交；
- 其他状态可能是「等回答结束」「草稿有字」「未聚焦，暂停」「已关闭」等。
- **多语言界面**：状态字、按钮和提示跟随 DSH 的语言设置，支持中文、English、日本語、Español、Français、Deutsch、Русский、Português。
- **朗读联动 + 语音打断**：如果同时装了 `@memef1f1y/dsh-plugin-tts` 朗读插件，它朗读回复时普通监听会自动暂停（状态显示「朗读中，说 OK 可停」）；朗读时对着麦克风说「OK / okay / 好 / 停」会立刻停止朗读，不会发消息；读完或停止后自动恢复监听；「持续监听」开关本身不变。
- **说停就停**：回答生成中（状态「等回答结束」），对麦克风说「停 / 停下 / 停下来 / 停止 / 取消 / 算了 / stop / cancel」等，会点下「停止生成」；其他内容丢弃，不发送。

### 环境要求

- **DSH 桌面版**：目前在 `0.4.0-rc.1` + Windows 上实测过；其他版本或系统未验证。
- **官方 Voice input 插件**必须已安装并启用。本插件依赖它提供的语音转写接口。
- 在官方 Voice input 里配置好语音识别：本地 SenseVoice 模型，或登录 DeepSeek 使用云端识别。
- 麦克风权限已允许。

> 本插件只负责“什么时候收声、什么时候发送”。真正的语音转文字仍由 DSH 官方 Voice input 提供，所以识别引擎、账号、额度和模型准备都在官方那边。

### 安装

**方法一：在 DSH 界面安装**

1. 下载并解压本仓库（`Code` → `Download ZIP`，或下载 Release 里的 `dsh-voice-autosend-0.5.12.zip`）。
2. 把解压后的 `dsh-voice-autosend` 文件夹放到一个固定位置（里面应直接有 `package.json`、`client.js`）。
3. 打开 DSH → 插件（Plugins）→ 添加插件（Add plugin）→ 选择这个文件夹。
4. 确认插件显示为已启用，刷新或重开 DSH。

**方法二：让 DSH 里的 AI 助手安装**

把下面这句话发给 DSH 里的助手（路径换成实际路径）：

> 把 `<绝对路径>\dsh-voice-autosend` 这个本地插件安装并启用，用 plugin_manager 的 install_bundle。

如果插件列表里没有出现输入框下方的按钮，先检查官方 Voice input 是否启用。

### 使用

- 正常说话即可，不需要先点发送。看状态字：`监听中 → 收声中 → 转写中 → 待发送 → 自动发送`。
- 说话时会出现波形；说完闭嘴、别碰键，等几秒它会自己发送。
- 也可以手动点官方麦克风录音；转写完成后同样会在约 0.7 秒后自动发送。
- 编辑草稿、切换会话、手动发送、转写失败/为空、插入位置失效时不会自动发送。
- 如果同时装了 `dsh-plugin-tts`，朗读回复时普通监听会自动暂停；这时说「OK」（或 okay、好、停）可以打断朗读，不会发送消息，读完或停止后自动恢复监听；其他外放声音仍可能误触发。
- 回答生成中，说「停 / 停下 / 停下来 / 停止 / 取消 / 算了 / stop / cancel」等可以停止生成；其他内容会被丢弃，不会发送。
- 看视频时请把 DSH 放到后台，或者先点「持续监听：关」，避免把视频声音当成你说话。

### 限制与注意事项

- **没有唤醒词，也没有声纹识别**：只按音量判断，旁人说话、咳嗽、音箱外放都可能误触发。
- **空闲时麦克风是打开的**：预录的 1.5 秒只在内存里，不会上传；但一旦检测到说话，包含预录和后续说话的整段音频会交给 DSH 已配置的语音识别提供方（可能是云端，也可能是本地模型）。
- **自动发送不审稿**：转写错字会直接发出去。
- **静默判断是启发式**：停顿判断靠标点和“接续词”提示，不是真的语义理解；没有接续提示的句内停顿仍可能提前结束，说话过程中突然变大的稳定噪音仍可能拖慢结束。
- 本插件依赖 DSH 的实验性客户端接口；DSH 升级后可能失效。
- 长时间无人说话时不会一直上传音频，但会一直占用麦克风监听。

### 常见问题

- **输入框下面没有按钮或状态字？** 先确认本插件和官方 Voice input 都已启用，并重新加载或重启 DSH。
- **说话没反应？** 看状态字：如果是「未聚焦，暂停」，点一下 DSH 窗口；如果是「等回答结束」或「草稿有字」，等助手答完或清空草稿；如果一直「准备中」，检查麦克风权限和官方语音识别是否准备好。
- **开头还是丢字？** 确认用的是 v0.5.12 或更新版本；这版用 1.5 秒预录来保住第一字。
- **装了朗读插件，朗读时还会被收进去吗？** v0.5.12 起，`dsh-plugin-tts` 开始朗读时普通监听会自动暂停（状态「朗读中，说 OK 可停」）；这时说「OK」可以停，其他内容会被丢弃，不会发送。读完或停止后自动恢复监听；如果没生效，确认朗读插件已启用，且本插件是 v0.5.12 或更新版本。
- **朗读时怎么让它停下来？** 对着麦克风说「OK / okay / 好 / 停」，或者点「停止朗读」。语音打断要经过官方语音转写，识别不出来时就点按钮。
- **自动发送没触发？** 草稿被改过、切换了会话、手动发送了，或者转写失败/为空，都会取消自动发送。
- **看视频时误触发？** 没有声纹和唤醒词，最稳的做法是看视频时把 DSH 放后台、戴上耳机，或关闭「持续监听」。
- **语音转写本身来自哪里？** 来自 DSH 官方 Voice input；本地 SenseVoice 或登录 DeepSeek 的云端识别都可以，本插件不直接调用外部语音服务。

### 调参

参数都在 `client.js` 顶部：

| 常量 | 默认 | 作用 |
|---|---:|---|
| `PREROLL_MS` | 1500 | 开口前保留多少毫秒预录 |
| `SPEECH_START_MS` | 80 | 连续多大声才算开始说话 |
| `SILENCE_STOP_MS` | 900 | 第一次停顿试探（命令监听则直接停） |
| `SILENCE_MAX_MS` | 3500 | 试探判为没说完时，最多等到多长的总静默 |
| `CALIBRATE_MS` | 350 | 每次开始监听时的底噪校准时间 |
| `DELAY_MS` | 500 | 文字进草稿后等多久自动发送 |
| `DRAFT_SETTLE_MS` | 200 | 结束后检查草稿前的短暂停 |
| `MAX_CAPTURE_MS` | 110000 | 单句上限，避免超过官方 120 秒/4 MB 限制 |

更细的说明见 [docs/DETAIL.md](docs/DETAIL.md)。

### 反馈

欢迎在仓库的 **Issues** 区反馈 bug、使用体验或改进建议。请尽量说明：

- DSH 版本和操作系统；
- 官方 Voice input 用的是本地还是云端识别；
- 当时输入框下方的状态字是什么；
- 如果方便，附上复现步骤。

### 许可

MIT。见 [LICENSE](LICENSE)。

## English

### What is this?

A hands-free voice input plugin for **DeepSeek Harness (DSH) Desktop**. While idle it keeps the last 1.5 seconds of microphone audio as a pre-roll so the first syllable is not lost. After about 0.9 seconds of silence it checks whether the sentence is finished; an unfinished sentence keeps listening, and a complete sentence is sent about 0.5 seconds after insertion. The microphone noise floor is calibrated automatically.

A small personal project. Feedback and ideas are welcome.

### What's new in 0.5.12

- **Adaptive noise floor**: each listener calibrates for about 0.35 s and then follows ambient noise slowly while idle; separate start/stop thresholds and a smoothed level keep short clicks from resetting the silence timer.
- **Quick pause probe**: after about 0.9 s of silence it transcribes tentatively. A comma-like ending or a dangling connector (然后 / 因为 / 但是 / 还有 / 比如说 / 我想说的是 etc.) keeps listening, up to 3.5 s of total silence; a complete sentence reuses that transcription, so no extra request.
- **Faster send**: 0.2 s draft check plus 0.5 s guard after insertion (was 0.4 + 1.8 s).
- **Spoken stop-generation command**: while the assistant is generating, say 停 / 停下 / 停下来 / 停止 / 取消 / 算了 / stop / cancel etc. to click Stop generating.
- **Optional wake word**: `WAKE_REQUIRED` remains `false` by default.

### UI and states

The composer dock shows a small status word and a **持续监听：开/关** (continuous listening on/off) button:

- **监听中 / Listening**: keeps the last 1.5 seconds of audio in memory (nothing is uploaded);
- **收声中 / Capturing**: speech detected; shows a live waveform and keeps the pre-roll plus the rest of the utterance;
- **转写中 / Transcribing**: after about 0.9 seconds of silence a quick probe transcribes; an unfinished ending keeps listening up to 3.5 seconds of total silence, and a finished utterance reuses the probe result;
- **待发送 / Waiting to send**: waits about 0.5 seconds after the text is inserted (plus a 0.2 s check);
- **自动发送 / Auto-sent**: submits if the draft has not changed;
- Other possible pause states include “waiting for the assistant”, “draft has text”, “not focused”, and “off”.
- **Localized UI**: status words, buttons and tooltips follow the DSH language setting: Chinese, English, Japanese, Spanish, French, German, Russian and Portuguese.
- **Read-aloud pause + voice stop**: if the `@memef1f1y/dsh-plugin-tts` read-aloud plugin is installed, normal listening pauses automatically while replies are read (status: “Reading aloud — say OK to stop”). While it is reading, say “OK / okay / stop” (also 好 / 停) to stop playback; nothing is sent, and listening resumes after playback ends or stops. The 持续监听 preference itself is left unchanged.
- **Spoken stop command**: while the assistant is generating (status “waiting for the end of the answer”), say 停 / 停下 / 停下来 / 停止 / 取消 / 算了 / stop / cancel etc. to click Stop generating. Anything else is discarded and not sent.

### Requirements

- **DSH Desktop**: tested on `0.4.0-rc.1` with Windows; other versions and operating systems are unverified.
- The official **Voice input** plugin must be installed and enabled. This plugin relies on its speech transcription Remote.
- A speech provider must be configured in official Voice input: local SenseVoice model, or signed-in DeepSeek cloud recognition.
- Microphone permission must be allowed.

> This plugin only decides when to capture and when to send. Speech-to-text itself is still provided by DSH's official Voice input, including the recognizer, account, quota, and model preparation.

### Installation

**Option 1: install from the DSH UI**

1. Download and extract this repository (`Code` → `Download ZIP`), or download `dsh-voice-autosend-0.5.12.zip` from Releases.
2. Put the extracted `dsh-voice-autosend` folder in a fixed location (it should directly contain `package.json` and `client.js`).
3. Open DSH → Plugins → Add plugin → choose that folder.
4. Make sure the plugin is enabled, then reload or restart DSH.

**Option 2: ask the DSH assistant to install it**

Send the DSH agent a message like this (use the real path):

> Install and enable the local plugin at `<absolute path>\dsh-voice-autosend` using `plugin_manager` `install_bundle`.

If the dock buttons do not appear, first check that the official Voice input plugin is enabled.

### Usage

- Speak normally; there is no Send click. Watch the status: `Listening → Capturing → Transcribing → Waiting to send → Auto-sent`.
- While speaking, a waveform appears. Finish talking and do not touch the keyboard or mouse; the message sends after a few seconds.
- The official microphone button still works for manual dictation; the transcript is still auto-sent after about 0.7 seconds.
- Editing the draft, switching sessions, sending manually, a failed/empty transcription, or an invalid insertion position cancels the automatic send.
- If `dsh-plugin-tts` is installed, normal listening pauses automatically while a reply is read aloud. Say “OK” (or “okay”, 好, 停) to stop playback; nothing is sent, and listening resumes when playback ends or is stopped. Other speaker output can still trigger it.
- While the assistant is generating, say 停 / 停下 / 停下来 / 停止 / 取消 / 算了 / stop / cancel etc. to stop generation; any other utterance is discarded and not sent.
- When watching videos, move DSH to the background or turn **持续监听** off first so speaker output is not treated as speech.

### Limitations

- **No wake word and no speaker identification.** Detection is level-based; other people, coughing, or speaker output can trigger it.
- **The microphone stream stays open while idle.** The 1.5-second pre-roll stays in memory and is not uploaded; once speech is detected, the complete utterance including the pre-roll is sent to the speech provider configured in DSH (cloud or local).
- **Auto-send does not proofread.** Transcription mistakes are sent as-is.
- **Silence detection is heuristic.** The endpoint probe uses punctuation and connector words as hints, not real semantic understanding; an in-sentence pause without such a cue can still end early, and steady noise that rises during speech can still delay the end.
- The plugin uses DSH's experimental client APIs; a DSH update may break it.
- The idle stream does not continuously upload audio, but it does hold the microphone open for listening.

### FAQ

- **No button or status word under the composer?** Confirm that both this plugin and the official Voice input plugin are enabled, then reload or restart DSH.
- **Nothing happens when I speak?** Check the status word: “not focused” means click the DSH window; “waiting for the assistant” or “draft has text” means wait for the reply or clear the draft; if it stays at “preparing”, check microphone permission and speech-provider readiness.
- **The first word is still missing?** Make sure you are running v0.5.12 or newer; this version uses a 1.5-second pre-roll to preserve the opening syllable.
- **Read-aloud gets picked up by the microphone?** Since v0.5.12, normal listening pauses automatically while `dsh-plugin-tts` is reading (status “Reading aloud — say OK to stop”). Saying “OK” stops it; any other utterance is discarded and not sent. Listening resumes when playback ends or stops. If that does not happen, confirm the read-aloud plugin is enabled and this plugin is v0.5.12 or newer.
- **How do I stop read-aloud?** Say “OK / okay / stop” (also 好 / 停) or click 停止朗读. Voice stop goes through the official speech transcription, so use the button if it is not recognized.
- **Auto-send did not happen?** It is cancelled when the draft is edited, the session changes, you send manually, or transcription fails or is empty.
- **False triggers while watching videos?** There is no voiceprint or wake word; put DSH in the background, use headphones, or turn off continuous listening.
- **Where does speech recognition come from?** From DSH's official Voice input, either the local SenseVoice model or DeepSeek cloud recognition. This plugin does not call external speech services directly.

### Tuning

All constants are at the top of `client.js`:

| Constant | Default | Purpose |
|---|---:|---|
| `PREROLL_MS` | 1500 | Audio kept before the detected onset |
| `SPEECH_START_MS` | 80 | How long a sound must stay above the level threshold before speech starts |
| `SILENCE_STOP_MS` | 900 | First pause before the endpoint probe (command listeners stop here directly) |
| `SILENCE_MAX_MS` | 3500 | Max total silence when the probe says the sentence is unfinished |
| `CALIBRATE_MS` | 350 | Noise-floor calibration at the start of each listener |
| `DELAY_MS` | 500 | Wait after the transcript is inserted before sending |
| `DRAFT_SETTLE_MS` | 200 | Short pause before checking the draft |
| `MAX_CAPTURE_MS` | 110000 | Hard cap per utterance to stay under the 120-second / 4 MB Host limit |

See [docs/DETAIL.md](docs/DETAIL.md) for details.

### Feedback

Please use the repository's **Issues** for bugs, usage reports, and suggestions. If possible, include:

- DSH version and operating system;
- whether official Voice input uses local or cloud recognition;
- the status word shown under the composer at the time;
- reproduction steps.

### License

MIT. See [LICENSE](LICENSE).
