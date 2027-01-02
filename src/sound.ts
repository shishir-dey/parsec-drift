// Leave A3 (220 Hz) to the binaural pair. A separate A3 in the pad
// would beat against each ear's tone before the two channels are heard.
const chords = [
  [45, 52, 59, 64],
  [50, 54, 61, 64],
  [47, 54, 59, 62],
  [40, 52, 59, 62],
]

function binaural(ctx: AudioContext, master: GainNode) {
  // The two sine waves stay separate, bypassing the pad's stereo echoes.
  // Neither flight power nor chord changes retune them or restart their phases.
  const pair = ctx.createChannelMerger(2)
  const level = ctx.createGain()
  level.gain.value = .019
  pair.connect(level).connect(master)
  const start = ctx.currentTime
  for (const [channel, hz] of [217, 223].entries()) {
    const tone = ctx.createOscillator()
    tone.type = 'sine'
    tone.frequency.value = hz
    tone.connect(pair, 0, channel)
    tone.start(start)
  }
}

function synth(ctx: AudioContext) {
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  binaural(ctx, master)

  const pad = ctx.createPeriodicWave(new Float32Array(4), new Float32Array([0, 1, .12, .035]))
  const music = ctx.createGain()
  music.connect(master)
  for (const side of [-1, 1]) {
    const delay = ctx.createDelay(2)
    delay.delayTime.value = side < 0 ? .81 : 1.19
    const echo = ctx.createGain()
    echo.gain.value = .21
    const pan = ctx.createStereoPanner()
    pan.pan.value = side * .85
    music.connect(delay).connect(echo).connect(pan).connect(master)
    echo.connect(delay)
  }

  function note(key: number, start: number, attack: number, tail: number, level: number, side: number) {
    const voice = ctx.createOscillator()
    // Keep A2 a pure sine so its second harmonic doesn't add a 220 Hz tone.
    if (key !== 45) voice.setPeriodicWave(pad)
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
      // A jump can reach power 3. Let it swell just beyond normal boost.
      const thrust = Math.min(power, 2.2)
      const pitch = 46 + thrust * 9
      for (const { osc, offset } of motors) {
        osc.frequency.setTargetAtTime(pitch + offset, t, .7)
      }
      engine.gain.setTargetAtTime(.007 + thrust * .006, t, .8)
      filter.frequency.setTargetAtTime(150 + thrust * 100, t, .8)
      wind.gain.setTargetAtTime(.014 + thrust * .014, t, .7)
    }
    if (t < nextChord) return
    const keys = chords[chord]
    keys.forEach((key, i) => {
      note(key, t + i * Math.random(), 4 + Math.random() * 2, 18, .037 - i * .005, (i - 1.5) * .28)
    })
    // Let the upper tone emerge gradually between chords.
    note(keys[2] + 12, t + 5 + Math.random() * 3, 3.5, 9, .006, Math.random() * .6 - .3)
    nextChord = t + 12 + Math.random() * 4
    chord = (chord + (Math.random() < .75 ? 1 : 3)) % chords.length
  }

  function jump() {
    const t = ctx.currentTime
    note(52, t, 1.4, 5, .011, -.2)
    note(59, t + .2, 1.6, 6, .008, .2)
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
    // Approach the new level from the current one, even if the user toggles
    // again mid-fade. Give the fade-out time to finish before suspending.
    master.gain.setTargetAtTime(audible ? .78 : 0, ctx.currentTime, audible ? .95 : .05)
    if (audible) {
      void ctx.resume().catch(() => {})
    } else {
      this.sleepTimer = window.setTimeout(() => void ctx.suspend().catch(() => {}), 500)
    }
  }

  update(power: number): void {
    if (this.enabled && !document.hidden) this.audio?.update(power)
  }

  jump(): void {
    if (this.enabled && !document.hidden) this.audio?.jump()
  }
}
