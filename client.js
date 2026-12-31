window.__ModuleLoader__.load({
  id: '@local/dsh-voice-autosend',
  factory(require) {
    const React = require('react')
    const DELAY_MS = 500
    const DRAFT_SETTLE_MS = 200
    const SILENCE_STOP_MS = 900
    const SILENCE_MAX_MS = 3500
    const CALIBRATE_MS = 350
    const SPEECH_START_MS = 80
    const PREROLL_MS = 1500
    const MAX_CAPTURE_MS = 110000
    const TARGET_RATE = 16000
    const MAX_AUDIO_BYTES = 4 * 1024 * 1024
    const VOICE_ACTIVITY = '[data-voice-activity]'
    /* The read-aloud plugin marks the message it is speaking with data-active,
       and (when its floating player is shown) the visible reading overlay. */
    const TTS_ACTIVITY = '.dsh-tts-action[data-active], .dsh-tts-reading-overlay[data-visible]'
    const TTS_STOP_SILENCE_MS = 500
    /* Voice input must start with one of these wake words; without it the
       transcript is discarded and nothing is inserted or sent. Disabled for now
       (the wake-word gate proved awkward in daily use); set WAKE_REQUIRED to
       true to turn it back on. */
    const WAKE_REQUIRED = false
    const WAKE_WORDS = ['小满', '晓满', '小克', '小可', '晓克', '小科', '小课']
    function stripWakeWord(text) {
      let rest = String(text ?? '').trim()
      rest = rest.replace(/^[\s,，.。!！?？、:：;；~～"'“”‘’()（）\[\]【】呃嗯啊哎喂那个-]+/u, '')
      let found = false
      for (let round = 0; round < 3; round++) {
        const hit = WAKE_WORDS.find(word => rest.startsWith(word))
        if (!hit) break
        found = true
        rest = rest.slice(hit.length).replace(/^[\s,，.。!！?？、:：;；~～"'“”‘’()（）\[\]【】-]+/u, '')
      }
      return found ? rest : null
    }
    /* Spoken stop commands. Kept broad on purpose: the ASR often returns "OK"
       with a trailing particle ("OK啊", "okay呀") or as a homophone ("欧克"). */
    const TTS_STOP_WORDS = [
      'ok', 'okay', 'okey', 'okie', 'okeydokey', 'okeydokie',
      '欧克', '欧可', '哦可', '哦克', '偶克', '欧凯', '欧k',
      '好', '好的', '好了', '行', '行了', '可以', '可以了', '够了', '够',
      '停', '停下', '停吧', '停止', '停一下', '停一停', '停停',
      '别读', '别读了', '不要读', '不要读了', '不用读', '不用读了', '别念', '别念了', '不要念', '不要念了', '不用念', '不用念了',
      '安静', '闭嘴', '别说了', '不要说了', '好了好了', '行了行了',
      'stop', 'stopreading', 'stopplease', 'enough', 'quiet', 'silence',
      'para', 'parar', 'alto', 'detente', 'silencio', 'basta', 'yabasta',
      'arrete', 'arrête', 'çasuffit', 'casuffit', 'lasuffit', 'silence',
      'stopp', 'halt', 'stille', 'genug',
      'стоп', 'хватит', 'тихо', 'перестань', 'достаточно',
      'pare', 'silêncio', 'silencio', 'chega',
      'ストップ', 'やめて', '止めて', 'とめて', 'もういい', 'もう十分', '大丈夫',
    ]
    function isStopCommand(text) {
      const raw = String(text ?? '').toLowerCase().normalize('NFKC')
      const norm = raw.replace(/[\s\p{P}\p{S}]+/gu, '')
      if (norm === '') return false
      const candidates = [
        norm,
        norm.replace(/^[嗯啊呃哦哎诶喂那个]+/u, '').replace(/[啊呀吧呢嘛哦哎诶呃哈嘿啦了哇哟喔噢]+$/u, ''),
      ]
      const set = new Set(TTS_STOP_WORDS)
      for (const candidate of candidates) {
        if (candidate === '') continue
        if (set.has(candidate)) return true
        if (/^(?:好的?|行|可以|够|停)+$/.test(candidate)) return true
        const okMatch = candidate.match(/^(?:okay|okeydokey|okeydokie|okey|okie|ok|欧克|欧可|哦可|哦克|偶克|欧凯|欧k)(.*)$/u)
        if (okMatch && /^[啊呀吧呢嘛哦哎诶呃哈嘿啦了哇哟喔噢好的行停]*$/u.test(okMatch[1])) return true
        if (/^(?:ok|okay|欧克|欧可|哦可|哦克|偶克){2,}$/u.test(candidate)) return true
      }
      return false
    }
    function stopReadAloud() {
      const active = document.querySelector('.dsh-tts-action[data-active]')
      if (active && typeof active.click === 'function') {
        active.click()
        return true
      }
      const stop = document.querySelector('.dsh-tts-player-stop')
      if (stop && typeof stop.click === 'function') {
        stop.click()
        return true
      }
      return false
    }
    const CANCEL_WORDS = [
      '停', '停吧', '停下', '停下来', '停住', '停一下', '停一停', '停止', '停止生成', '停手', '停停',
      '别干了', '别做了', '别弄了', '别忙了', '不要做了', '不用做了', '取消', '取消任务', '算了',
      'stop', 'stopnow', 'stopplease', 'cancel', 'cancelthetask',
    ]
    function isCancelCommand(text) {
      const raw = String(text ?? '').toLowerCase().normalize('NFKC')
      const norm = raw.replace(/[\s\p{P}\p{S}]+/gu, '')
      if (norm === '') return false
      const candidates = [
        norm,
        norm.replace(/^[嗯啊呃哦哎诶喂那个]+/u, '').replace(/[啊呀吧呢嘛哦哎诶呃哈嘿啦了哇哟喔噢]+$/u, ''),
      ]
      const set = new Set(CANCEL_WORDS)
      for (const candidate of candidates) {
        if (set.has(candidate)) return true
        if (/^(?:停|stop)+$/.test(candidate)) return true
      }
      return false
    }
    function stopGeneration() {
      const buttons = Array.from(document.querySelectorAll('button'))
      for (const name of ['停止生成', 'Stop generating', 'Stop']) {
        const hit = buttons.find(button => {
          const label = ((button.getAttribute('aria-label') || '') + ' ' + (button.textContent || '')).trim()
          if (/朗读|read aloud|reading/i.test(label)) return false
          return label === name || label.includes(name)
        })
        if (hit && typeof hit.click === 'function') {
          hit.click()
          return true
        }
      }
      return false
    }
    const CONTINUOUS_KEY = 'dsh-voice-autosend.continuous'
    const LOCALE_NS = 'voice-autosend'
    const MESSAGES = {
      "zh": {
        "status.ready": "准备中",
        "status.listening": "监听中",
        "status.capturing": "收声中",
        "status.transcribing": "转写中",
        "status.pending": "待发送",
        "status.off": "已关闭",
        "status.answering": "等回答结束",
        "status.draft": "草稿有字",
        "status.unfocused": "未聚焦，暂停",
        "status.micRetry": "麦克风重试中",
        "status.official": "官方录音中",
        "button.on": "持续监听：开",
        "button.off": "持续监听：关",
        "button.onAria": "持续监听已开启，点击关闭",
        "button.offAria": "持续监听已关闭，点击开启",
        "button.onTitle": "持续监听：开。带 1.5 秒预录缓冲，开口第一个字也会收进来；说完自动停、自动发。",
        "button.offTitle": "持续监听：关。仍需点麦克风开始。",
        "statusAriaPrefix": "语音监听状态：",
        "waveformLabel": "正在收音",
        "status.tts": "朗读中，说 OK 可停"
      },
      "en": {
        "status.ready": "Starting",
        "status.listening": "Listening",
        "status.capturing": "Recording",
        "status.transcribing": "Transcribing",
        "status.pending": "Sending soon",
        "status.off": "Off",
        "status.answering": "Waiting for reply",
        "status.draft": "Draft has text",
        "status.unfocused": "Paused",
        "status.micRetry": "Retrying mic",
        "status.official": "Mic in use",
        "button.on": "Always listening: On",
        "button.off": "Always listening: Off",
        "button.onAria": "Always listening on — click to turn off",
        "button.offAria": "Always listening off — click to turn on",
        "button.onTitle": "Always listening on. Keeps a 1.5-second pre-roll so the first word isn't lost; stops and sends automatically after speech.",
        "button.offTitle": "Always listening off. Click the microphone to start.",
        "statusAriaPrefix": "Voice status: ",
        "waveformLabel": "Mic level",
        "status.tts": "Reading aloud — say OK to stop"
      },
      "ja": {
        "status.ready": "準備中",
        "status.listening": "聞き取り中",
        "status.capturing": "録音中",
        "status.transcribing": "文字起こし中",
        "status.pending": "送信待ち",
        "status.off": "オフ",
        "status.answering": "応答待ち",
        "status.draft": "下書きあり",
        "status.unfocused": "一時停止",
        "status.micRetry": "マイク再接続中",
        "status.official": "マイク使用中",
        "button.on": "常に聞き取り：オン",
        "button.off": "常に聞き取り：オフ",
        "button.onAria": "常に聞き取りはオンです。クリックでオフ。",
        "button.offAria": "常に聞き取りはオフです。クリックでオン。",
        "button.onTitle": "常に聞き取り：オン。1.5 秒のプリロールで最初の語も逃しません。話し終わると自動で停止・送信します。",
        "button.offTitle": "常に聞き取り：オフ。マイクをクリックして開始します。",
        "statusAriaPrefix": "音声ステータス：",
        "waveformLabel": "マイクレベル",
        "status.tts": "読み上げ中 — 「OK」で停止"
      },
      "es": {
        "status.ready": "Preparando",
        "status.listening": "Escuchando",
        "status.capturing": "Grabando",
        "status.transcribing": "Transcribiendo",
        "status.pending": "Listo para enviar",
        "status.off": "Desactivado",
        "status.answering": "Esperando respuesta",
        "status.draft": "Borrador con texto",
        "status.unfocused": "En pausa",
        "status.micRetry": "Reintentando micrófono",
        "status.official": "Micrófono en uso",
        "button.on": "Escucha continua: Activada",
        "button.off": "Escucha continua: Desactivada",
        "button.onAria": "Escucha continua activada — haz clic para desactivarla",
        "button.offAria": "Escucha continua desactivada — haz clic para activarla",
        "button.onTitle": "Escucha continua activada. Guarda 1,5 s de preaudio para no perder la primera palabra; al terminar de hablar, se detiene y envía automáticamente.",
        "button.offTitle": "Escucha continua desactivada. Haz clic en el micrófono para empezar.",
        "statusAriaPrefix": "Estado de voz: ",
        "waveformLabel": "Nivel de micrófono",
        "status.tts": "Leyendo — di «OK» para parar"
      },
      "fr": {
        "status.ready": "Prêt",
        "status.listening": "Écoute",
        "status.capturing": "Enregistrement",
        "status.transcribing": "Transcription",
        "status.pending": "Prêt à envoyer",
        "status.off": "Désactivé",
        "status.answering": "En attente de réponse",
        "status.draft": "Brouillon non vide",
        "status.unfocused": "En pause",
        "status.micRetry": "Nouvel essai micro",
        "status.official": "Micro actif",
        "button.on": "Écoute continue : Activée",
        "button.off": "Écoute continue : Désactivée",
        "button.onAria": "Écoute continue activée — cliquez pour désactiver",
        "button.offAria": "Écoute continue désactivée — cliquez pour activer",
        "button.onTitle": "Écoute continue activée. Conserve 1,5 s de préaudio pour ne pas perdre le premier mot ; s’arrête et envoie automatiquement après la parole.",
        "button.offTitle": "Écoute continue désactivée. Cliquez sur le micro pour commencer.",
        "statusAriaPrefix": "Statut d’écoute : ",
        "waveformLabel": "Niveau du micro",
        "status.tts": "Lecture — dites « OK » pour arrêter"
      },
      "de": {
        "status.ready": "Bereit",
        "status.listening": "Hört zu",
        "status.capturing": "Aufnahme",
        "status.transcribing": "Transkription",
        "status.pending": "Sendebereit",
        "status.off": "Aus",
        "status.answering": "Warte auf Antwort",
        "status.draft": "Entwurf enthält Text",
        "status.unfocused": "Pausiert",
        "status.micRetry": "Mikrofon neu verbinden",
        "status.official": "Mikrofon aktiv",
        "button.on": "Ständiges Zuhören: An",
        "button.off": "Ständiges Zuhören: Aus",
        "button.onAria": "Ständiges Zuhören an — klicken zum Ausschalten",
        "button.offAria": "Ständiges Zuhören aus — klicken zum Einschalten",
        "button.onTitle": "Ständiges Zuhören an. Behält 1,5 s Pre-Roll, damit das erste Wort nicht verloren geht; stoppt und sendet nach dem Sprechen automatisch.",
        "button.offTitle": "Ständiges Zuhören aus. Klicken Sie auf das Mikrofon, um zu starten.",
        "statusAriaPrefix": "Sprachstatus: ",
        "waveformLabel": "Mikrofonpegel",
        "status.tts": "Wird vorgelesen – „OK“ zum Stoppen"
      },
      "ru": {
        "status.ready": "Подготовка",
        "status.listening": "Слушаю",
        "status.capturing": "Запись",
        "status.transcribing": "Распознавание",
        "status.pending": "Готово к отправке",
        "status.off": "Выкл.",
        "status.answering": "Жду ответа",
        "status.draft": "Черновик не пуст",
        "status.unfocused": "Пауза",
        "status.micRetry": "Перезапуск микрофона",
        "status.official": "Микрофон занят",
        "button.on": "Слушать постоянно: Вкл.",
        "button.off": "Слушать постоянно: Выкл.",
        "button.onAria": "Постоянное прослушивание включено — нажмите, чтобы выключить",
        "button.offAria": "Постоянное прослушивание выключено — нажмите, чтобы включить",
        "button.onTitle": "Постоянное прослушивание включено. Сохраняет 1,5 с предварительной записи, чтобы не потерять первое слово; после речи останавливается и отправляет автоматически.",
        "button.offTitle": "Постоянное прослушивание выключено. Нажмите на микрофон, чтобы начать.",
        "statusAriaPrefix": "Статус прослушивания: ",
        "waveformLabel": "Уровень микрофона",
        "status.tts": "Озвучивание — скажите «OK», чтобы остановить"
      },
      "pt": {
        "status.ready": "Preparando",
        "status.listening": "Ouvindo",
        "status.capturing": "Gravando",
        "status.transcribing": "Transcrevendo",
        "status.pending": "Pronto para enviar",
        "status.off": "Desligado",
        "status.answering": "Aguardando resposta",
        "status.draft": "Rascunho com texto",
        "status.unfocused": "Pausado",
        "status.micRetry": "Reconectando microfone",
        "status.official": "Microfone em uso",
        "button.on": "Sempre ouvindo: Ligado",
        "button.off": "Sempre ouvindo: Desligado",
        "button.onAria": "Sempre ouvindo ligado — clique para desligar",
        "button.offAria": "Sempre ouvindo desligado — clique para ligar",
        "button.onTitle": "Sempre ouvindo ligado. Mantém 1,5 s de pré-áudio para não perder a primeira palavra; para e envia automaticamente após a fala.",
        "button.offTitle": "Sempre ouvindo desligado. Clique no microfone para começar.",
        "statusAriaPrefix": "Status da escuta: ",
        "waveformLabel": "Nível do microfone",
        "status.tts": "Lendo — diga “OK” para parar"
      }
    }

    function readContinuous() {
      try {
        const stored = window.localStorage.getItem(CONTINUOUS_KEY)
        return stored === null ? true : stored === '1'
      } catch (_error) {
        return true
      }
    }

    function writeContinuous(value) {
      try { window.localStorage.setItem(CONTINUOUS_KEY, value ? '1' : '0') } catch (_error) {}
    }

    /** Canonical 16 kHz mono PCM16 WAV accepted by the Host speech Remote. */
    function encodeWave(samples) {
      const bytes = new Uint8Array(44 + samples.length * 2)
      const view = new DataView(bytes.buffer)
      const text = (at, value) => { for (let i = 0; i < value.length; i++) bytes[at + i] = value.charCodeAt(i) }
      text(0, 'RIFF'); view.setUint32(4, bytes.length - 8, true); text(8, 'WAVE'); text(12, 'fmt ')
      view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true)
      view.setUint32(24, TARGET_RATE, true); view.setUint32(28, TARGET_RATE * 2, true)
      view.setUint16(32, 2, true); view.setUint16(34, 16, true); text(36, 'data')
      view.setUint32(40, samples.length * 2, true)
      for (let i = 0; i < samples.length; i++) {
        const value = Math.max(-1, Math.min(1, samples[i]))
        view.setInt16(44 + i * 2, Math.round(value * (value < 0 ? 32768 : 32767)), true)
      }
      return bytes
    }

    function audioBase64(bytes) {
      let text = ''
      for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192))
      return btoa(text)
    }

    function concatChunks(chunks, total) {
      const out = new Float32Array(total)
      let offset = 0
      for (const chunk of chunks) {
        out.set(chunk, offset)
        offset += chunk.length
      }
      return out
    }

    async function toWave(samples, sampleRate) {
      const maxSamples = Math.floor(sampleRate * MAX_CAPTURE_MS / 1000)
      const trimmed = samples.length > maxSamples ? samples.subarray(0, maxSamples) : samples
      if (trimmed.length === 0 || sampleRate <= 0) return new Uint8Array(0)
      const targetLength = Math.max(1, Math.round(trimmed.length * TARGET_RATE / sampleRate))
      const offline = new OfflineAudioContext(1, targetLength, TARGET_RATE)
      const buffer = offline.createBuffer(1, trimmed.length, sampleRate)
      buffer.copyToChannel(trimmed, 0)
      const source = offline.createBufferSource()
      source.buffer = buffer
      source.connect(offline.destination)
      source.start()
      const rendered = await offline.startRendering()
      return encodeWave(rendered.getChannelData(0))
    }

    /* Conservative endpoint hint for the fast pause probe. True means "the
       speaker probably has more to say": a dangling connector or a comma-like
       mark at the end. Ordinary unpunctuated endings are treated as complete
       so normal sentences are not delayed. */
    const INCOMPLETE_TAIL = /(?:然后|但是|但|可是|不过|所以|因为|而且|并且|还有|就是|那个|这个|比如说?|比方说|如果|要是|虽然|或者|以及|另外|同时|接着|后来|结果|我想说?|我觉得|我认为|我打算|说的是|要说的|我是说|意思是|第一|第二|第三|关于|至于|比如)$/u
    function looksIncomplete(text) {
      let s = String(text ?? '').trim()
      if (!s) return false
      s = s.replace(/[”’"'）)\]】》]+$/u, '').trim()
      if (!s) return false
      const core = s.replace(/[。.!！?？…,，、;；:：\-—\s]+$/u, '')
      if (INCOMPLETE_TAIL.test(core)) return true
      if (/[，,、;；:：\-—…]$/u.test(s) || /\.{2,}$/u.test(s)) return true
      return false
    }
    /**
     * Persistent microphone capture with a rolling pre-roll. The first short
     * silence (silenceMs) calls onPauseCheck when supplied; an "unfinished"
     * answer keeps the microphone open until maxSilenceMs. Without onPauseCheck
     * it ends at silenceMs (used by the command listeners).
     */
    function createPreRollListener({ onSpeechStart, onUtterance, onError, onLevel, silenceMs = SILENCE_STOP_MS, maxSilenceMs = SILENCE_MAX_MS, calibrateMs = 0, onPauseCheck, minThreshold = 0.008, maxThreshold = 0.05, maxCaptureMs = MAX_CAPTURE_MS }) {
      let stopped = false
      let finishing = false
      let stream = null
      let audioContext = null
      let source = null
      let processor = null
      let sink = null
      let chunks = []
      let total = 0
      let sampleRate = 48000
      let noiseFloor = 0.006
      let smoothed = 0
      let startedAt = 0
      let speaking = false
      let speechMs = 0
      let quietSince = 0
      let extended = false
      let probeSeq = 0
      let pauseChecking = false

      const release = () => {
        if (processor) {
          processor.onaudioprocess = null
          try { processor.disconnect() } catch (_error) {}
          processor = null
        }
        if (source) {
          try { source.disconnect() } catch (_error) {}
          source = null
        }
        if (sink) {
          try { sink.disconnect() } catch (_error) {}
          sink = null
        }
        if (stream) {
          for (const track of stream.getTracks()) track.stop()
          stream = null
        }
        if (audioContext) {
          const closing = audioContext
          audioContext = null
          void closing.close().catch(() => undefined)
        }
      }

      const stop = () => {
        if (stopped) return
        stopped = true
        chunks = []
        total = 0
        release()
      }

      const finish = (precomputed = null) => {
        if (finishing) return
        finishing = true
        stopped = true
        const samples = concatChunks(chunks, total)
        const rate = sampleRate
        chunks = []
        total = 0
        release()
        onUtterance({ samples, sampleRate: rate, result: precomputed })
      }

      const trimPreRoll = () => {
        const keep = Math.floor(sampleRate * PREROLL_MS / 1000)
        while (chunks.length > 1 && total - chunks[0].length >= keep) {
          total -= chunks[0].length
          chunks.shift()
        }
      }

      const handle = (input, now) => {
        if (stopped) return
        const chunk = new Float32Array(input.length)
        chunk.set(input)
        chunks.push(chunk)
        total += chunk.length

        let sum = 0
        for (let i = 0; i < input.length; i++) sum += input[i] * input[i]
        const rms = Math.sqrt(sum / input.length)
        onLevel?.(rms)
        smoothed = smoothed * 0.72 + rms * 0.28
        const elapsed = now - startedAt

        if (calibrateMs > 0 && elapsed < calibrateMs) {
          const sample = Math.max(0.001, Math.min(rms, maxThreshold))
          noiseFloor += (sample - noiseFloor) * 0.15
          if (!speaking) trimPreRoll()
          return
        }

        const floor = Math.max(0.004, Math.min(noiseFloor, 0.08))
        const startThreshold = Math.max(minThreshold, Math.min(maxThreshold, floor * 2.5))
        const stopThreshold = Math.max(minThreshold * 0.75, Math.min(maxThreshold, floor * 1.5))

        if (!speaking && rms < startThreshold) {
          noiseFloor += (Math.min(rms, 0.08) - noiseFloor) * 0.02
        }

        const chunkMs = chunk.length * 1000 / sampleRate

        if (!speaking) {
          if (smoothed > startThreshold) {
            speechMs += chunkMs
            if (speechMs >= SPEECH_START_MS) {
              speaking = true
              quietSince = 0
              extended = false
              probeSeq += 1
              onSpeechStart?.()
            }
          } else {
            speechMs = 0
          }
          if (!speaking) trimPreRoll()
        } else if (smoothed > stopThreshold) {
          quietSince = 0
          extended = false
          probeSeq += 1
        } else {
          if (quietSince === 0) quietSince = now
          const quietFor = now - quietSince
          if (quietFor >= maxSilenceMs) {
            finish()
            return
          }
          if (!extended && !pauseChecking && quietFor >= silenceMs) {
            if (typeof onPauseCheck === 'function') {
              pauseChecking = true
              const seq = ++probeSeq
              const snapshot = { samples: concatChunks(chunks, total), sampleRate }
              Promise.resolve()
                .then(() => onPauseCheck(snapshot))
                .then((answer) => {
                  pauseChecking = false
                  if (stopped || finishing || seq !== probeSeq || quietSince === 0) return
                  if (answer && answer.complete) finish(answer.result ?? null)
                  else extended = true
                }, () => {
                  pauseChecking = false
                  if (stopped || finishing || seq !== probeSeq || quietSince === 0) return
                  finish()
                })
            } else {
              finish()
              return
            }
          }
        }

        if (speaking && total > sampleRate * maxCaptureMs / 1000) finish()
      }

      const start = async () => {
        try {
          if (!navigator.mediaDevices?.getUserMedia) throw new Error('mediaDevices unavailable')
          const media = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true },
            video: false,
          })
          if (stopped) {
            for (const track of media.getTracks()) track.stop()
            return
          }
          stream = media
          audioContext = new AudioContext()
          await audioContext.resume?.()
          if (stopped) { stop(); return }
          sampleRate = audioContext.sampleRate
          source = audioContext.createMediaStreamSource(stream)
          processor = audioContext.createScriptProcessor(2048, 1, 1)
          sink = audioContext.createGain()
          sink.gain.value = 0
          processor.onaudioprocess = (event) => {
            if (!stopped) handle(event.inputBuffer.getChannelData(0), performance.now())
          }
          source.connect(processor)
          processor.connect(sink)
          sink.connect(audioContext.destination)
          startedAt = performance.now()
          for (const track of stream.getAudioTracks()) {
            track.addEventListener('ended', () => {
              if (stopped) return
              stop()
              onError?.(new Error('microphone ended'))
            })
          }
        } catch (error) {
          console.warn('voice-autosend: pre-roll microphone unavailable', error)
          stop()
          onError?.(error)
        }
      }

      return { start, stop }
    }

    /** Compact live amplitude history, matching the official Voice input waveform. */
    function LiveWaveform({ levelRef, label }) {
      const svgRef = React.useRef(null)
      React.useEffect(() => {
        const svg = svgRef.current
        if (svg === null) return undefined
        const bars = Array.from(svg.querySelectorAll('line')).reverse()
          .map(element => ({ element, level: 0 }))
        let frame = 0
        let previous = -Infinity
        const draw = (now) => {
          if (now - previous >= 50) {
            previous = now
            let next = levelRef.current ?? 0
            for (const bar of bars) {
              const previousLevel = bar.level
              bar.level = next
              next = previousLevel
              const height = 1 + Math.min(1, bar.level * 5) * 17
              bar.element.setAttribute('y1', String(20 - height))
              bar.element.setAttribute('y2', String(20 + height))
            }
          }
          frame = requestAnimationFrame(draw)
        }
        frame = requestAnimationFrame(draw)
        return () => cancelAnimationFrame(frame)
      }, [levelRef])
      return React.createElement('svg', {
        ref: svgRef,
        viewBox: '0 0 640 40',
        preserveAspectRatio: 'none',
        role: 'img',
        'aria-label': label,
        style: {
          display: 'block',
          flex: '1 1 auto',
          width: '0',
          height: '24px',
          minWidth: '60px',
          color: 'var(--dsw-alias-label-secondary, currentColor)',
        },
      }, ...Array.from({ length: 80 }, (_, index) => React.createElement('line', {
        key: index,
        x1: index * 8 + 4,
        x2: index * 8 + 4,
        y1: 19,
        y2: 21,
        stroke: 'currentColor',
        strokeWidth: 3,
        strokeLinecap: 'round',
        opacity: 0.25 + index / 120,
      })))
    }

    function VoiceAutoSend({ useInput, useSession, inputActions, sessionId, remote, t }) {
      const input = useInput(s => s)
      const running = useSession(s => s?.running ?? false) ?? false
      const draft = input?.draft ?? ''
      const phase = input?.phase ?? 'plain'
      const [continuous, setContinuous] = React.useState(readContinuous)
      const [status, setStatus] = React.useState('ready')
      const statusRef = React.useRef('ready')
      const historyRef = React.useRef([])
      const levelRef = React.useRef(0)
      const state = React.useRef({
        armed: false, beforeDraft: '', pendingDraft: null, timer: null, sessionId,
        scan: null, busy: false, failedUntil: 0, abort: null, runId: 0,
      })
      const live = React.useRef({ draft, phase, inputActions, sessionId, running, continuous })
      live.current = { draft, phase, inputActions, sessionId, running, continuous }

      const cancelTimer = React.useCallback(() => {
        const s = state.current
        if (s.timer !== null) {
          window.clearTimeout(s.timer)
          s.timer = null
        }
      }, [])

      React.useEffect(() => {
        const s = state.current
        if (s.pendingDraft !== null && (sessionId !== s.sessionId || phase !== 'plain' || draft !== s.pendingDraft)) {
          s.pendingDraft = null
          cancelTimer()
        }
      }, [draft, phase, sessionId, cancelTimer])

      React.useEffect(() => {
        const s = state.current
        s.sessionId = sessionId
        s.armed = false
        s.beforeDraft = ''
        s.pendingDraft = null
        s.busy = false
        s.abort?.abort?.()
        s.abort = null
        cancelTimer()
        const runId = s.runId = s.runId + 1
        let listener = null
        let captureSpan = null
        let commandListener = null
        let commandAbort = null
        let cancelListener = null
        let cancelAbort = null
        let cancelCooldownUntil = 0
        let probeAbort = null

        const reportStatus = (next) => {
          if (statusRef.current === next) return
          statusRef.current = next
          const now = new Date()
          const stamp = [now.getHours(), now.getMinutes(), now.getSeconds()].map(n => String(n).padStart(2, '0')).join(':')
          historyRef.current = [...historyRef.current.slice(-11), { at: stamp, code: next }]
          setStatus(next)
        }

        const disarm = () => {
          s.armed = false
          s.beforeDraft = ''
          s.pendingDraft = null
          captureSpan = null
          cancelTimer()
        }

        const armNow = () => {
          s.armed = true
          s.beforeDraft = live.current.draft
          s.pendingDraft = null
          cancelTimer()
          captureSpan = live.current.inputActions?.captureInsertion?.() ?? null
        }

        const schedule = () => {
          const snap = live.current
          if (snap.sessionId !== s.sessionId || snap.phase !== 'plain') return
          const after = snap.draft
          if (after.trim() === '' || after === s.beforeDraft) return
          s.pendingDraft = after
          s.timer = window.setTimeout(() => {
            s.timer = null
            const now = live.current
            if (s.pendingDraft !== null && now.sessionId === s.sessionId && now.phase === 'plain' && now.draft === s.pendingDraft) {
              s.pendingDraft = null
              now.inputActions?.submit?.()
            } else {
              s.pendingDraft = null
            }
          }, DELAY_MS)
        }

        const onSpeechStart = () => {
          if (s.runId !== runId) return
          armNow()
          reportStatus('capturing')
        }

        /* Fast pause probe: transcribe the audio captured so far and look for
           clear "more is coming" signals. A complete answer reuses this same
           result in onUtterance, so the normal path still makes one request. */
        const checkPause = async (audio) => {
          if (s.runId !== runId) return { complete: true, result: null }
          probeAbort?.abort?.()
          const abort = new AbortController()
          probeAbort = abort
          try {
            const wave = await toWave(audio.samples, audio.sampleRate)
            if (abort.signal.aborted || s.runId !== runId) return { complete: true, result: null }
            if (wave.byteLength === 0 || wave.byteLength > MAX_AUDIO_BYTES) return { complete: true, result: null }
            const result = await remote.speech.transcribe({ audioBase64: audioBase64(wave) }, abort.signal)
            if (abort.signal.aborted || s.runId !== runId) return { complete: true, result: null }
            if (!result || !result.ok) return { complete: true, result: null }
            const text = result.value?.text ?? ''
            if (text.trim() === '') return { complete: true, result }
            const withoutWake = WAKE_REQUIRED ? stripWakeWord(text) : text
            if (withoutWake === null) return { complete: true, result }
            return { complete: !looksIncomplete(withoutWake), result }
          } catch (error) {
            if (!abort.signal.aborted) console.warn('voice-autosend: pause probe transcription failed', error)
            return { complete: true, result: null }
          } finally {
            if (probeAbort === abort) probeAbort = null
          }
        }

        const onUtterance = (audio) => {
          listener = null
          if (s.runId !== runId || !s.armed || captureSpan === null) return
          const capturedSpan = captureSpan
          const runSession = s.sessionId
          captureSpan = null
          s.busy = true
          reportStatus('transcribing')
          const abort = new AbortController()
          s.abort = abort
          void (async () => {
            let keepArmed = false
            try {
              if (abort.signal.aborted || s.runId !== runId) return
              let result = audio.result ?? null
              if (!result) {
                const wave = await toWave(audio.samples, audio.sampleRate)
                if (abort.signal.aborted || s.runId !== runId) return
                if (wave.byteLength === 0 || wave.byteLength > MAX_AUDIO_BYTES) {
                  console.warn('voice-autosend: recording empty or too large')
                  return
                }
                result = await remote.speech.transcribe({ audioBase64: audioBase64(wave) }, abort.signal)
                if (abort.signal.aborted || s.runId !== runId) return
              }
              if (!result || !result.ok) {
                console.warn('voice-autosend: transcription failed', result?.error)
                return
              }
              const text = result.value?.text ?? ''
              if (text.trim() === '') {
                console.warn('voice-autosend: empty transcript')
                return
              }
              const withoutWake = WAKE_REQUIRED ? stripWakeWord(text) : text
              if (withoutWake === null) {
                console.warn('voice-autosend: no wake word; transcript discarded')
                return
              }
              if (withoutWake === '') {
                console.warn('voice-autosend: wake word only; nothing to send')
                return
              }
              const l = live.current
              if (l.sessionId !== runSession || l.phase !== 'plain') {
                console.warn('voice-autosend: session changed; transcript dropped')
                return
              }
              if (l.draft.trim() !== '') {
                console.warn('voice-autosend: draft changed; transcript dropped')
                return
              }
              const inserted = l.inputActions?.insertText?.(withoutWake, capturedSpan) ?? false
              if (!inserted) {
                console.warn('voice-autosend: insert unavailable (draft changed?)')
                return
              }
              keepArmed = true
            } catch (error) {
              if (!abort.signal.aborted) console.warn('voice-autosend: pre-roll transcription failed', error)
            } finally {
              if (s.runId !== runId) return
              if (s.abort === abort) {
                s.abort = null
                s.busy = false
              }
              if (!keepArmed) disarm()
              s.scan?.()
            }
          })()
        }

        const onError = () => {
          if (s.runId !== runId) return
          s.failedUntil = Date.now() + 5000
          disarm()
          s.scan?.()
        }

        /* While the assistant is running: listen only for a spoken stop
           command ("停", "停下", "取消" ...). It never inserts text or sends;
           a match clicks the composer's "停止生成 / Stop generating" control. */
        const onCancelCommand = (audio) => {
          cancelListener = null
          if (s.runId !== runId) return
          if (!live.current.running) return
          const abort = new AbortController()
          cancelAbort = abort
          void (async () => {
            try {
              const wave = await toWave(audio.samples, audio.sampleRate)
              if (abort.signal.aborted || s.runId !== runId) return
              if (wave.byteLength === 0 || wave.byteLength > MAX_AUDIO_BYTES) return
              const result = await remote.speech.transcribe({ audioBase64: audioBase64(wave) }, abort.signal)
              if (abort.signal.aborted || s.runId !== runId) return
              if (!result || !result.ok) return
              const text = result.value?.text ?? ''
              if (text.trim() === '') return
              console.log('voice-autosend: cancel command heard', JSON.stringify(text))
              if (isCancelCommand(text)) {
                cancelCooldownUntil = Date.now() + 2000
                stopGeneration()
              }
            } catch (error) {
              if (!abort.signal.aborted) console.warn('voice-autosend: cancel-command transcription failed', error)
            } finally {
              if (cancelAbort === abort) cancelAbort = null
              s.scan?.()
            }
          })()
        }

        /* While read-aloud is playing, keep a microphone listener open only to
           hear a short stop command ("OK" / "okay" / "好" ...). It never inserts
           text or auto-sends; anything that is not a stop word is discarded. */
        const onStopCommand = (audio) => {
          commandListener = null
          if (s.runId !== runId) return
          if (document.querySelector(TTS_ACTIVITY) === null) return
          const abort = new AbortController()
          commandAbort = abort
          void (async () => {
            try {
              const wave = await toWave(audio.samples, audio.sampleRate)
              if (abort.signal.aborted || s.runId !== runId) return
              if (wave.byteLength === 0 || wave.byteLength > MAX_AUDIO_BYTES) return
              const result = await remote.speech.transcribe({ audioBase64: audioBase64(wave) }, abort.signal)
              if (abort.signal.aborted || s.runId !== runId) return
              if (!result || !result.ok) return
              const text = result.value?.text ?? ''
              if (text.trim() === '') return
              console.log('voice-autosend: read-aloud command heard', JSON.stringify(text))
              if (isStopCommand(text)) stopReadAloud()
            } catch (error) {
              if (!abort.signal.aborted) console.warn('voice-autosend: stop-command transcription failed', error)
            } finally {
              if (commandAbort === abort) commandAbort = null
              s.scan?.()
            }
          })()
        }

        const scan = () => {
          if (s.runId !== runId) return
          const l = live.current
          const el = document.querySelector(VOICE_ACTIVITY)
          const officialActive = el !== null && (el.getAttribute('data-voice-activity') ?? '') !== ''
          const ttsActive = document.querySelector(TTS_ACTIVITY) !== null
          /* Manual dictation through the official microphone button: keep the old
             "arm and auto-send after the official UI closes" path without clicking
             any official controls. */
          if (officialActive) {
            if (cancelListener !== null) {
              cancelListener.stop()
              cancelListener = null
            }
            if (cancelAbort !== null) {
              cancelAbort.abort()
              cancelAbort = null
            }
            if (listener !== null) {
              listener.stop()
              listener = null
              disarm()
            }
            if (!s.armed) {
              s.armed = true
              s.beforeDraft = l.draft
              s.pendingDraft = null
              cancelTimer()
            }
            reportStatus(l.continuous ? 'official' : 'off')
            return
          }
          /* Read-aloud is playing: release the microphone without changing the
             user's 持续监听 preference. The observer below calls scan() again
             when the player markers disappear, so listening resumes by itself. */
          if (ttsActive) {
            if (cancelListener !== null) {
              cancelListener.stop()
              cancelListener = null
            }
            if (cancelAbort !== null) {
              cancelAbort.abort()
              cancelAbort = null
            }
            if (listener !== null) {
              listener.stop()
              listener = null
            }
            if (!s.busy && captureSpan !== null) disarm()
            const canListenForStop = (document.hasFocus?.() ?? true)
              && document.visibilityState === 'visible' && !s.busy && Date.now() >= s.failedUntil
            if (canListenForStop && commandListener === null) {
              commandListener = createPreRollListener({
                silenceMs: TTS_STOP_SILENCE_MS,
                /* During read-aloud the speaker output pollutes the adaptive
                   noise floor, so the command listener keeps a lower threshold
                   and forces a short utterance through every 3.5 seconds. */
                minThreshold: 0.008,
                maxThreshold: 0.022,
                maxCaptureMs: 3500,
                onSpeechStart: () => { reportStatus('tts') },
                onUtterance: onStopCommand,
                onError: () => {
                  commandListener = null
                  s.failedUntil = Date.now() + 5000
                },
                onLevel: (value) => { levelRef.current = value },
              })
              void commandListener.start()
            }
            reportStatus(s.busy ? 'transcribing' : 'tts')
            return
          }
          if (commandListener !== null) {
            commandListener.stop()
            commandListener = null
          }
          if (commandAbort !== null) {
            commandAbort.abort()
            commandAbort = null
          }
          const focused = document.hasFocus?.() ?? true
          const baseAllowed = l.continuous && !l.running && l.phase === 'plain' && l.draft.trim() === ''
            && document.visibilityState === 'visible' && focused
            && !s.busy && !officialActive && !ttsActive && Date.now() >= s.failedUntil

          if (s.armed && !s.busy && listener === null && s.timer === null) {
            s.armed = false
            cancelTimer()
            s.timer = window.setTimeout(() => {
              s.timer = null
              schedule()
            }, DRAFT_SETTLE_MS)
          }

          const canListenForCancel = l.running && l.continuous
            && document.visibilityState === 'visible' && focused
            && !s.busy && Date.now() >= s.failedUntil && Date.now() >= cancelCooldownUntil
          if (canListenForCancel) {
            if (listener !== null) {
              listener.stop()
              listener = null
              if (!s.busy && captureSpan !== null) disarm()
            }
            if (cancelListener === null) {
              cancelListener = createPreRollListener({
                silenceMs: TTS_STOP_SILENCE_MS,
                minThreshold: 0.008,
                maxThreshold: 0.03,
                maxCaptureMs: 3500,
                onSpeechStart: () => { reportStatus('answering') },
                onUtterance: onCancelCommand,
                onError: () => {
                  cancelListener = null
                  s.failedUntil = Date.now() + 5000
                },
                onLevel: (value) => { levelRef.current = value },
              })
              void cancelListener.start()
            }
            reportStatus('answering')
            return
          }
          if (cancelListener !== null) {
            cancelListener.stop()
            cancelListener = null
          }
          if (cancelAbort !== null) {
            cancelAbort.abort()
            cancelAbort = null
          }

          /* A listener that has already heard speech must keep running through the
             utterance even though s.armed is true. Only a fresh idle listener is
             gated by the pending-submit state, so a transcript waiting to auto-send
             can never be disarmed by a listener that was just reopened. */
          const canStart = baseAllowed && !s.armed && s.timer === null && s.pendingDraft === null
          if (canStart) {
            if (listener === null) {
              listener = createPreRollListener({
                onSpeechStart,
                onUtterance,
                onError,
                onLevel: (value) => { levelRef.current = value },
                calibrateMs: CALIBRATE_MS,
                onPauseCheck: checkPause,
              })
              void listener.start()
            }
          } else if (listener !== null && !baseAllowed && !s.armed) {
            listener.stop()
            listener = null
            if (!s.busy && captureSpan !== null) disarm()
          }

          let nextStatus = 'ready'
          if (s.busy) nextStatus = 'transcribing'
          else if (listener !== null) nextStatus = captureSpan !== null ? 'capturing' : 'listening'
          else if (!l.continuous) nextStatus = 'off'
          else if (l.running) nextStatus = 'answering'
          else if (l.draft.trim() !== '') nextStatus = 'draft'
          else if (!focused || document.visibilityState !== 'visible') nextStatus = 'unfocused'
          else if (Date.now() < s.failedUntil) nextStatus = 'micRetry'
          else if (s.timer !== null || s.pendingDraft !== null || s.armed) nextStatus = 'pending'
          reportStatus(nextStatus)
        }

        const onFocusOrVisibility = () => scan()
        const observer = new MutationObserver(scan)
        observer.observe(document.body, {
          subtree: true,
          childList: true,
          attributes: true,
          attributeFilter: ['data-voice-activity', 'data-active', 'data-visible'],
        })
        window.addEventListener('focus', onFocusOrVisibility)
        document.addEventListener('visibilitychange', onFocusOrVisibility)
        const retry = window.setInterval(scan, 1000)
        s.scan = scan
        scan()
        return () => {
          s.runId = s.runId + 1
          observer.disconnect()
          window.removeEventListener('focus', onFocusOrVisibility)
          document.removeEventListener('visibilitychange', onFocusOrVisibility)
          window.clearInterval(retry)
          s.abort?.abort?.()
          s.abort = null
          if (listener !== null) {
            listener.stop()
            listener = null
          }
          if (commandListener !== null) {
            commandListener.stop()
            commandListener = null
          }
          commandAbort?.abort?.()
          commandAbort = null
          if (cancelListener !== null) {
            cancelListener.stop()
            cancelListener = null
          }
          cancelAbort?.abort?.()
          cancelAbort = null
          probeAbort?.abort?.()
          probeAbort = null
          cancelTimer()
          s.scan = null
          s.armed = false
          s.pendingDraft = null
          s.busy = false
        }
      }, [sessionId, cancelTimer])

      React.useEffect(() => {
        state.current.scan?.()
      }, [continuous, running, draft, phase, sessionId])

      const toggleContinuous = () => {
        setContinuous(value => {
          const next = !value
          writeContinuous(next)
          return next
        })
      }

      const pillStyle = (active) => ({
        font: 'inherit',
        fontSize: '12px',
        lineHeight: 1.4,
        color: 'inherit',
        background: active ? 'var(--dsw-alias-bg-brand-subtle, rgba(110,231,198,.12))' : 'transparent',
        border: '1px solid var(--dsw-alias-border-l1, rgba(128,128,128,.35))',
        borderRadius: '999px',
        padding: '2px 10px',
        cursor: 'pointer',
        opacity: active ? 0.95 : 0.65,
      })

      const translate = typeof t === 'function' ? t : (key) => (MESSAGES.en[key] ?? key)
      const statusText = translate('status.' + status)
      const statusHistory = historyRef.current.slice(-8)
        .map(item => item.at + ' ' + translate('status.' + item.code))
        .join(' | ')

      return React.createElement('div', {
        style: {
          display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '6px', flexWrap: 'wrap',
          padding: '0 2px 4px 10px', minWidth: 0,
          flex: status === 'capturing' ? '1 1 160px' : undefined,
        },
      }, status === 'capturing' ? React.createElement(LiveWaveform, { levelRef, label: translate('waveformLabel') }) : null, React.createElement('span', {
        'data-voice-autosend-status': status,
        'aria-label': translate('statusAriaPrefix') + statusText,
        title: statusHistory,
        style: { fontSize: '11px', opacity: 0.65, alignSelf: 'center' },
      }, statusText), React.createElement('button', {
        type: 'button',
        'aria-pressed': continuous ? 'true' : 'false',
        'aria-label': continuous ? translate('button.onAria') : translate('button.offAria'),
        title: continuous ? translate('button.onTitle') : translate('button.offTitle'),
        onClick: toggleContinuous,
        style: pillStyle(continuous),
      }, continuous ? translate('button.on') : translate('button.off')))
    }

    return {
      inject: ['slots', 'remote'],
      apply(ctx) {
        ctx.inject(['remote', 'remote:speech', 'slots', 'locale'], (scope) => {
          scope.effect(() => scope.locale.register(LOCALE_NS, MESSAGES))
          scope.slots.inject('conversation.composer.dock', () => scope.slots.register({
            name: 'conversation.composer.dock',
            id: 'voice-autosend',
            order: 100,
            locale: LOCALE_NS,
          }, (props) => React.createElement(VoiceAutoSend, { ...props, remote: scope.remote })))
        })
      },
    }
  },
})
