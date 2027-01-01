// Open voicings share notes so the tails of consecutive chords can overlap.
const chords = [
  [45, 52, 59, 64],
  [50, 54, 57, 64],
  [47, 54, 57, 62],
  [40, 52, 59, 62],
]

function synth(ctx: AudioContext) {
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)

  const pad = ctx.createPeriodicWave(new Float32Array(5), new Float32Array([0, 1, .21, .08, .03]))
  const music = ctx.createGain()
  music.connect(master)
  for (const side of [-1, 1]) {
    const delay = ctx.createDelay(2)
    delay.delayTime.value = side < 0 ? .81 : 1.19
    const echo = ctx.createGain()
    echo.gain.value = .28
    const pan = ctx.createStereoPanner()
    pan.pan.value = side * .85
    music.connect(delay).connect(echo).connect(pan).connect(master)
    echo.connect(delay)
  }

  function note(key: number, start: number, attack: number, tail: number, level: number, side: number) {
    const voice = ctx.createOscillator()
    voice.setPeriodicWave(pad)
    voice.frequency.value = 440 * 2 ** ((key - 69) / 12)
    const envelope = ctx.createGain()
    const pan = ctx.createStereoPanner()
    pan.pan.value = side
    voice.connect(envelope).connect(pan).connect(music)
    envelope.gain.setValueAtTime(0, start)
    envelope.gain.linearRampToValueAtTime(level, start + attack)
    envelope.gain.exponentialRampToValueAtTime(level * .02, start + attack + tail * .9)
    envelope.gain.linearRampToValueAtTime(0, start + attack + tail)
    voice.start(start)
    voice.stop(start + attack + tail)
  }

  // Three closely spaced fundamentals beat against one another like idling motors.
  const engine = ctx.createGain()
  engine.gain.value = 0
  engine.connect(master)
  const motors = [-.37, 0, .24].map(offset => {
    const osc = ctx.createOscillator()
    osc.setPeriodicWave(pad)
    osc.frequency.value = 55 + offset
    osc.connect(engine)
    osc.start()
    return { osc, offset }
  })

  const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const noise = ctx.createBufferSource()
  noise.buffer = buffer
  noise.loop = true
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 300
  const wind = ctx.createGain()
  wind.gain.value = 0
  noise.connect(filter).connect(wind).connect(master)
  noise.start()

  let lastPower = -1
  let nextChord = 0
  let chord = 0
  function update(power: number) {
    const t = ctx.currentTime
    if (Math.abs(lastPower - power) > .005) {
      lastPower = power
      const pitch = 38 + power * 17 + Math.max(0, power - 1) * 10
      for (const { osc, offset } of motors) {
        osc.frequency.setTargetAtTime(pitch + offset, t, .28)
      }
      engine.gain.setTargetAtTime(.009 + power * .014, t, .2)
      filter.frequency.setTargetAtTime(170 + power ** 2 * 170, t, .28)
      wind.gain.setTargetAtTime(.02 + power * .047, t, .19)
    }
    if (t < nextChord) return
    const keys = chords[chord]
    keys.forEach((key, i) => {
      note(key, t + i * Math.random(), 2.5 + Math.random() * 2, 14, .055 - i * .007, (i - 1.5) * .36)
    })
    const bell = keys[2 + Math.floor(Math.random() * 2)] + 12
    note(bell, t + 4 + Math.random() * 6, .15, 6, .018, Math.random() - .5)
    nextChord = t + 10 + Math.random() * 4
    chord = (chord + (Math.random() < .75 ? 1 : 3)) % chords.length
  }

  function jump() {
    for (const [i, key] of [57, 64, 71, 76].entries()) {
      note(key, ctx.currentTime + i * .14, .52, 3, .05 - i * .008, i * .48 - .72)
    }
  }
  return { ctx, master, update, jump }
}

export class Soundscape {
  private audio?: ReturnType<typeof synth>
  private enabled = false
  private sleepTimer?: number

  constructor() {
    document.addEventListener('visibilitychange', () => this.sync())
  }

  // The first call must be in the user's click, key or touch handler.
  enable(enabled: boolean): void {
    this.enabled = enabled
    if (enabled && !this.audio) {
      try {
        this.audio = synth(new AudioContext())
      } catch {
        // Audio may be unavailable in an embedded or restricted browser.
        return
      }
    }
    this.sync()
  }

  private sync() {
    if (!this.audio) return
    const { ctx, master } = this.audio
    window.clearTimeout(this.sleepTimer)
    const audible = this.enabled && !document.hidden
    master.gain.setTargetAtTime(audible ? .85 : 0, ctx.currentTime, audible ? .12 : .01)
    if (audible) {
      void ctx.resume().catch(() => {})
    } else if (document.hidden) {
      void ctx.suspend().catch(() => {})
    } else {
      this.sleepTimer = window.setTimeout(() => void ctx.suspend().catch(() => {}), 80)
    }
  }

  update(power: number): void {
    if (this.enabled && !document.hidden) this.audio?.update(power)
  }

  jump(): void {
    if (this.enabled && !document.hidden) this.audio?.jump()
  }
}
