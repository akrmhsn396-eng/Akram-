/**
 * Audio Synthesizer Service for "واتساب أكرم"
 * Uses browser Web Audio API to generate authentic chat sound effects and ringtones
 * with zero external file dependencies.
 */

class AudioService {
  private ctx: AudioContext | null = null;
  private ringtoneInterval: number | null = null;
  private activeOscillators: OscillatorNode[] = [];

  private getContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  /**
   * Sound played when sending a message (WhatsApp message sent pop)
   */
  playSentSound() {
    try {
      const ctx = this.getContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1100, ctx.currentTime + 0.08);

      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.1);
    } catch {
      // Audio autoplay policy fallback
    }
  }

  /**
   * Sound played when receiving a message (classic WhatsApp double tone)
   */
  playReceivedSound() {
    try {
      const ctx = this.getContext();
      const now = ctx.currentTime;

      // Tone 1
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(880, now); // A5
      gain1.gain.setValueAtTime(0.25, now);
      gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.1);

      // Tone 2
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1174.66, now + 0.12); // D6
      gain2.gain.setValueAtTime(0.25, now + 0.12);
      gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.28);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.12);
      osc2.stop(now + 0.28);
    } catch {
      // Audio autoplay policy fallback
    }
  }

  /**
   * Continuous Outgoing Call Ringback tone (classic gentle ringing dial tone)
   */
  startOutgoingRingtone() {
    this.stopRingtones();
    try {
      const playChime = () => {
        const ctx = this.getContext();
        const now = ctx.currentTime;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now); // A4
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.linearRampToValueAtTime(0.2, now + 0.4);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 1.2);
      };

      playChime();
      this.ringtoneInterval = window.setInterval(playChime, 3000);
    } catch {
      // Audio autoplay fallback
    }
  }

  /**
   * Continuous Incoming Call Ringtone (Melodic energetic ringtone)
   */
  startIncomingRingtone() {
    this.stopRingtones();
    try {
      const melodyNotes = [
        { note: 659.25, duration: 0.15, offset: 0 },    // E5
        { note: 783.99, duration: 0.15, offset: 0.18 }, // G5
        { note: 880.00, duration: 0.2, offset: 0.36 },  // A5
        { note: 783.99, duration: 0.15, offset: 0.60 }, // G5
        { note: 987.77, duration: 0.3, offset: 0.80 },  // B5
        { note: 880.00, duration: 0.4, offset: 1.15 },  // A5
      ];

      const playPhrase = () => {
        const ctx = this.getContext();
        const now = ctx.currentTime;

        melodyNotes.forEach(({ note, duration, offset }) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();

          osc.type = 'triangle';
          osc.frequency.setValueAtTime(note, now + offset);
          gain.gain.setValueAtTime(0.25, now + offset);
          gain.gain.exponentialRampToValueAtTime(0.01, now + offset + duration);

          osc.connect(gain);
          gain.connect(ctx.destination);

          osc.start(now + offset);
          osc.stop(now + offset + duration);
        });
      };

      playPhrase();
      this.ringtoneInterval = window.setInterval(playPhrase, 2200);
    } catch {
      // Audio autoplay fallback
    }
  }

  /**
   * Stops all active ringing
   */
  stopRingtones() {
    if (this.ringtoneInterval !== null) {
      clearInterval(this.ringtoneInterval);
      this.ringtoneInterval = null;
    }
    this.activeOscillators.forEach(osc => {
      try {
        osc.stop();
      } catch {
        // ignore
      }
    });
    this.activeOscillators = [];
  }

  /**
   * Call Connected Audio Chime
   */
  playCallConnected() {
    this.stopRingtones();
    try {
      const ctx = this.getContext();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.15); // G5

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.25);
    } catch {
      // ignore
    }
  }

  /**
   * Call Disconnect Beep
   */
  playCallDisconnected() {
    this.stopRingtones();
    try {
      const ctx = this.getContext();
      const now = ctx.currentTime;

      [0, 0.18, 0.36].forEach(offset => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(425, now + offset);
        gain.gain.setValueAtTime(0.2, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.01, now + offset + 0.12);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + offset);
        osc.stop(now + offset + 0.12);
      });
    } catch {
      // ignore
    }
  }
}

export const audioService = new AudioService();
