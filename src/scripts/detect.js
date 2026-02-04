/**
 * Voice activity detection helper tailored for TIIO / Howler playback.
 *
 * The detector taps into an existing AudioContext (defaults to Howler.ctx when available),
 * runs the signal through a band‑pass filter tuned for human vocals, and reports smoothed
 * RMS levels so UI components can react to vocals in real time.
 *
 * Usage:
 *   const detector = VoiceDetector.fromHowler();
 *   detector.on('change', ({ active }) => console.log('voice active?', active));
 *   detector.start();
 */
(function factory(global) {
  const DEFAULT_THRESHOLD = 0.018;
  const DEFAULT_HOLD_MS = 240;
  const DEFAULT_CENTER_FREQUENCY = 1600;
  const DEFAULT_Q = 1.2;
  const DEFAULT_GAIN = 6;
  const DEFAULT_RMS_WINDOW = 0.25;

  function createAudioContext() {
    const Ctx = global.AudioContext || global.webkitAudioContext;
    if (!Ctx) {
      throw new Error('Web Audio API not supported in this environment.');
    }
    return new Ctx();
  }

  class VoiceDetector {
    constructor(options = {}) {
      this.audioContext =
        options.audioContext || (global.Howler ? global.Howler.ctx : createAudioContext());

      if (!(this.audioContext && typeof this.audioContext.createAnalyser === 'function')) {
        throw new Error('A valid AudioContext is required for VoiceDetector.');
      }

      this.sourceNode =
        options.sourceNode || (global.Howler ? global.Howler.masterGain : null) || null;

      if (!this.sourceNode && options.mediaElement) {
        this.sourceNode = this.audioContext.createMediaElementSource(options.mediaElement);
        this.createdMediaElementSource = true;
      }

      if (!this.sourceNode) {
        throw new Error(
          'VoiceDetector requires a sourceNode, Howler, or mediaElement to analyse audio.'
        );
      }

      this.bandpass = this.audioContext.createBiquadFilter();
      this.bandpass.type = 'bandpass';
      this.bandpass.frequency.value = options.centerFrequency || DEFAULT_CENTER_FREQUENCY;
      this.bandpass.Q = options.Q || DEFAULT_Q;

      this.envelopeBoost = this.audioContext.createGain();
      this.envelopeBoost.gain.value = options.boostGain || DEFAULT_GAIN;

      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = options.fftSize || 2048;
      this.analyser.smoothingTimeConstant =
        typeof options.smoothing === 'number' ? options.smoothing : 0.7;

      this.sourceNode.connect(this.bandpass);
      this.bandpass.connect(this.envelopeBoost);
      this.envelopeBoost.connect(this.analyser);

      this.timeDomainData = new Float32Array(this.analyser.fftSize);
      this.threshold =
        typeof options.threshold === 'number' ? options.threshold : DEFAULT_THRESHOLD;
      this.holdMs = typeof options.holdMs === 'number' ? options.holdMs : DEFAULT_HOLD_MS;
      this.rmsWindowSeconds = options.rmsWindow || DEFAULT_RMS_WINDOW;
      this.running = false;
      this.frameHandle = null;
      this.lastAboveThreshold = 0;
      this.active = false;

      this.listeners = {
        data: new Set(),
        change: new Set(),
      };

      this.currentLyricTime = 0;
      this.lyricWindow = options.lyricWindow || 0.25;
      this.onLyricWindowEnter = options.onLyricWindowEnter || null;
      this._lastWindowDispatch = null;

      this.fadeActive = 0;
      this.fadeBeta = 0.35;
      this.dynamicThreshold = this.threshold;
      this.baselineRms = 0;
      this.baselineAlpha = 0.0008;
      this.rmsHistory = [];
    }

    static fromHowler(options = {}) {
      if (!(global.Howler && global.Howler.ctx && global.Howler.masterGain)) {
        throw new Error('Howler is not available in the current context.');
      }
      return new VoiceDetector({
        ...options,
        audioContext: global.Howler.ctx,
        sourceNode: global.Howler.masterGain,
      });
    }

    on(event, handler) {
      if (!this.listeners[event]) {
        throw new Error(`Unsupported event type "${event}".`);
      }
      this.listeners[event].add(handler);
      return () => this.off(event, handler);
    }

    off(event, handler) {
      if (this.listeners[event]) {
        this.listeners[event].delete(handler);
      }
    }

    start() {
      if (this.running) return;
      if (this.audioContext.state === 'suspended') {
        this.audioContext.resume().catch(() => {});
      }
      this.running = true;
      this.lastAboveThreshold = performance.now();
      this._loop();
    }

    stop() {
      this.running = false;
      if (this.frameHandle != null) {
        cancelAnimationFrame(this.frameHandle);
        this.frameHandle = null;
      }
    }

    destroy() {
      this.stop();
      this.listeners.data.clear();
      this.listeners.change.clear();
      try {
        this.sourceNode.disconnect(this.bandpass);
      } catch (_) {
        // No-op: the node may already be disconnected.
      }
      try {
        this.bandpass.disconnect(this.analyser);
      } catch (_) {
        // No-op: the node may already be disconnected.
      }
      if (this.createdMediaElementSource) {
        try {
          this.sourceNode.disconnect();
        } catch (_) {
          // No-op: the node may already be disconnected.
        }
      }
    }

    _loop() {
      if (!this.running) return;

      this.analyser.getFloatTimeDomainData(this.timeDomainData);
      let sumSquares = 0;
      for (let i = 0; i < this.timeDomainData.length; i += 1) {
        const sample = this.timeDomainData[i];
        sumSquares += sample * sample;
      }
      const rms = Math.sqrt(sumSquares / this.timeDomainData.length);
      const now = performance.now();

      const decayRate = 1 - this.baselineAlpha;
      this.baselineRms = this.baselineRms * decayRate + rms * (1 - decayRate);
      const adaptiveThreshold = Math.max(this.threshold, this.baselineRms * 1.8);
      this.dynamicThreshold = adaptiveThreshold;

      const historyWindow = Math.max(
        1,
        Math.floor((this.rmsWindowSeconds * this.audioContext.sampleRate) / this.analyser.fftSize)
      );
      this.rmsHistory.push(rms);
      if (this.rmsHistory.length > historyWindow) {
        this.rmsHistory.splice(0, this.rmsHistory.length - historyWindow);
      }
      const windowedRms =
        this.rmsHistory.reduce((acc, value) => acc + value, 0) / this.rmsHistory.length;

      if (windowedRms >= adaptiveThreshold) {
        this.lastAboveThreshold = now;
      }

      const shouldBeActive = now - this.lastAboveThreshold <= this.holdMs;
      const fadeAlpha = 0.05;
      const targetFade = shouldBeActive ? 1 : 0;
      this.fadeActive = this.fadeActive + (targetFade - this.fadeActive) * fadeAlpha;
      const envelope = this.fadeActive;

      if (shouldBeActive !== this.active) {
        this.active = shouldBeActive;
        this._emit('change', {
          active: this.active,
          rms,
          baseline: this.baselineRms,
          threshold: this.dynamicThreshold,
          envelope,
          timestamp: now,
        });
      }

      this._emit('data', {
        active: this.active,
        rms,
        baseline: this.baselineRms,
        threshold: this.dynamicThreshold,
        envelope,
        timestamp: now,
      });

      if (this.active && typeof this.onLyricWindowEnter === 'function' && this.lyricSchedule) {
        const { lyricIndex, lyricTime } = this._findCurrentLyric(this.currentLyricTime);
        if (lyricIndex !== null && this._lastWindowDispatch?.index !== lyricIndex) {
          this._lastWindowDispatch = { index: lyricIndex, timestamp: now };
          try {
            this.onLyricWindowEnter({
              lyricIndex,
              lyricTime,
              rms,
              baseline: this.baselineRms,
              threshold: this.dynamicThreshold,
              envelope,
              timestamp: now,
            });
          } catch (error) {
            console.error('VoiceDetector onLyricWindowEnter error:', error);
          }
        }
      }

      this.frameHandle = requestAnimationFrame(() => this._loop());
    }

    _emit(event, payload) {
      const listeners = this.listeners[event];
      if (!listeners) return;
      listeners.forEach(listener => {
        try {
          listener(payload);
        } catch (error) {
          console.error('VoiceDetector listener error:', error);
        }
      });
    }
  }

  VoiceDetector.prototype.updateLyricTime = function updateLyricTime(seconds) {
    this.currentLyricTime = seconds || 0;
  };

  VoiceDetector.prototype.setLyricSchedule = function setLyricSchedule(lines) {
    if (!Array.isArray(lines)) {
      this.lyricSchedule = null;
      return;
    }
    this.lyricSchedule = lines
      .filter(line => typeof line.time === 'number')
      .map((line, index) => ({ index, time: line.time }));
    this._lastWindowDispatch = null;
  };

  VoiceDetector.prototype._findCurrentLyric = function _findCurrentLyric(currentTime) {
    if (!this.lyricSchedule || !this.lyricSchedule.length) {
      return { lyricIndex: null, lyricTime: null };
    }
    const windowSize = this.lyricWindow || 0.25;
    let candidate = null;
    for (let i = 0; i < this.lyricSchedule.length; i += 1) {
      const entry = this.lyricSchedule[i];
      if (currentTime >= entry.time - windowSize && currentTime <= entry.time + windowSize) {
        candidate = entry;
        break;
      }
    }
    if (!candidate) {
      return { lyricIndex: null, lyricTime: null };
    }
    return { lyricIndex: candidate.index, lyricTime: candidate.time };
  };

  VoiceDetector.VERSION = '1.0.0';

  global.VoiceDetector = VoiceDetector;
})(typeof window !== 'undefined' ? window : globalThis);
