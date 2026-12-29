# dsh-voice-autosend

给 **DeepSeek Harness (DSH) 桌面版**用的免手语音输入插件：空闲时保留最近 1.5 秒声音做预录，开口不丢第一字；停嘴约 2.2 秒后自动转写，文字进入输入框后再等约 1.8 秒，草稿没改就自动发送。

一个个人做的小工具，欢迎试用、提问题和给建议。

## 功能

- **持续监听**：DSH 有焦点、助手空闲、草稿为空、没有在手动录音时，插件会在后台保留最近 1.5 秒的麦克风声音（只在内存里，不上传）。
- **开口不丢字**：检测到说话后，把预录和后面的内容一起收进来。
- **自动停、自动发**：安静约 2.2 秒结束录音，调用 DSH 官方语音转写；文字插入草稿后等约 1.8 秒，没人改动就自动发送。
- **状态字 + 收声波形**：输入框下方会显示「监听中 / 收声中 / 转写中 / 待发送」等状态；说话时显示音量波形。
- **可手动使用官方麦克风**：手动点官方麦克风录音，转写完成后也沿用 1.8 秒自动发送。
- **自动避让**：我回答时、草稿有字时、DSH 失去焦点或窗口不可见时暂停监听；官方语音界面打开时也会让位。

## 环境要求

- **DSH 桌面版**：目前在 `0.3.0-rc.4` + Windows 上实测过；其他版本或系统未验证。
- **官方 Voice input 插件**必须已安装并启用。本插件依赖它提供的语音转写接口。
- 在官方 Voice input 里配置好语音识别：本地 SenseVoice 模型，或登录 DeepSeek 使用云端识别。
- 麦克风权限已允许。

> 本插件只负责“什么时候收声、什么时候发送”。真正的语音转文字仍由 DSH 官方 Voice input 提供，所以识别引擎、账号、额度和模型准备都在官方那边。

## 安装

### 方法一：在 DSH 界面安装

1. 下载并解压本仓库（`Code` → `Download ZIP`，或下载 Release 里的 `dsh-voice-autosend-0.5.5.zip`）。
2. 把解压后的 `dsh-voice-autosend` 文件夹放到一个固定位置（里面应直接有 `package.json`、`client.js`）。
3. 打开 DSH → 插件（Plugins）→ 添加插件（Add plugin）→ 选择这个文件夹。
4. 确认插件显示为已启用，刷新或重开 DSH。

### 方法二：让 DSH 里的 AI 助手安装

把下面这句话发给 DSH 里的助手（路径换成实际路径）：

> 把 `<绝对路径>\dsh-voice-autosend` 这个本地插件安装并启用，用 plugin_manager 的 install_bundle。

如果插件列表里没有出现输入框下方的按钮，先检查官方 Voice input 是否启用。

## 使用

- 输入框下方有「持续监听：开/关」按钮，默认开启；关闭后仍可手动点官方麦克风。
- 正常说话即可。看状态字：`监听中 → 收声中 → 转写中 → 待发送 → 自动发送`。
- 说话时会出现波形；说完闭嘴、别碰键，等几秒它会自己发送。
- 编辑草稿、切换会话、手动发送、转写失败/为空、插入位置失效时不会自动发送。
- 看视频时请把 DSH 放到后台，或者先点「持续监听：关」，避免把视频声音当成你说话。

## 限制与注意事项

- **没有唤醒词，也没有声纹识别**：只按音量判断，旁人说话、咳嗽、音箱外放都可能误触发。
- **空闲时麦克风是打开的**：预录的 1.5 秒只在内存里，不会上传；但一旦检测到说话，包含预录和后续说话的整段音频会交给 DSH 已配置的语音识别提供方（可能是云端，也可能是本地模型）。
- **自动发送不审稿**：转写错字会直接发出去。
- **静默判断是启发式**：长停顿可能提前结束，噪声大时可能迟迟不结束。静默时间固定 2.2 秒。
- 本插件依赖 DSH 的实验性客户端接口；DSH 升级后可能失效。
- 长时间无人说话时不会一直上传音频，但会一直占用麦克风监听。

## 调参

参数都在 `client.js` 顶部：

| 常量 | 默认 | 作用 |
|---|---:|---|
| `PREROLL_MS` | 1500 | 开口前保留多少毫秒预录 |
| `SPEECH_START_MS` | 80 | 连续多大声才算开始说话 |
| `SILENCE_STOP_MS` | 2200 | 说完后静默多久结束 |
| `DELAY_MS` | 1800 | 文字进草稿后等多久自动发送 |
| `DRAFT_SETTLE_MS` | 400 | 结束后检查草稿前的短暂停 |
| `MAX_CAPTURE_MS` | 110000 | 单句上限，避免超过官方 120 秒/4 MB 限制 |

更细的说明见 [docs/DETAIL.md](docs/DETAIL.md)。

## 已知问题

- 只在 Windows + DSH 0.3.0-rc.4 + 官方 Voice input 下实测；Linux/macOS 未测试。
- 唤醒词、声纹、噪声环境下的可靠性都不在本项目范围内。
- 依赖 DSH 的 `speech.transcribe` 接口，接口变动需要跟着改。

## 反馈

欢迎在仓库的 **Issues** 里反馈 bug、使用体验或改进建议。请尽量说明：DSH 版本、系统、官方 Voice input 用的本地还是云端识别、当时输入框下方的状态字是什么。

## English summary

A small DSH desktop plugin that keeps a 1.5-second audio pre-roll while idle, detects speech, waits about 2.2 seconds of silence, transcribes through DSH's official Speech-to-Text Remote, inserts the transcript into the composer, and sends it after about 1.8 seconds if the draft is unchanged. It requires the official Voice input plugin and a configured speech provider. Windows + DSH 0.3.0-rc.4 is the only tested setup. Feedback is welcome via Issues.

## License

MIT. See [LICENSE](LICENSE).
