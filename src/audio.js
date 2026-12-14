export class Ambience {
    constructor() {
        this.context = null;
        this.master = null;
        this.droneFilter = null;
        this.droneGain = null;
        this.noiseGain = null;
        this.highGain = null;
        this.enabled = false;
        this.stage = 0;
        this.heartbeatTimer = 0;
    }

    createNoiseBuffer(context) {
        const length = context.sampleRate * 4;
        const buffer = context.createBuffer(1, length, context.sampleRate);
        const data = buffer.getChannelData(0);
        let last = 0;
        for (let index = 0; index < length; index += 1) {
            const white = Math.random() * 2 - 1;
            last = (last + 0.02 * white) / 1.02;
            data[index] = last * 3.2;
        }
        return buffer;
    }

    build() {
        if (this.context) {
            return;
        }

        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) {
            return;
        }

        const context = new AudioContextClass();
        this.context = context;

        const master = context.createGain();
        master.gain.value = 0;
        master.connect(context.destination);
        this.master = master;

        const droneFilter = context.createBiquadFilter();
        droneFilter.type = "lowpass";
        droneFilter.frequency.value = 210;
        droneFilter.Q.value = 1.2;

        const droneGain = context.createGain();
        droneGain.gain.value = 0.26;
        droneFilter.connect(droneGain);
        droneGain.connect(master);
        this.droneFilter = droneFilter;
        this.droneGain = droneGain;

        const baseFrequencies = [43.65, 55, 82.41];
        baseFrequencies.forEach((frequency, index) => {
            const oscillator = context.createOscillator();
            oscillator.type = index === 1 ? "sine" : "triangle";
            oscillator.frequency.value = frequency;
            oscillator.detune.value = index === 2 ? 7 : -3;
            const gain = context.createGain();
            gain.gain.value = index === 2 ? 0.1 : 0.18;
            oscillator.connect(gain);
            gain.connect(droneFilter);
            oscillator.start();
        });

        const noiseSource = context.createBufferSource();
        noiseSource.buffer = this.createNoiseBuffer(context);
        noiseSource.loop = true;
        const noiseFilter = context.createBiquadFilter();
        noiseFilter.type = "bandpass";
        noiseFilter.frequency.value = 420;
        noiseFilter.Q.value = 0.7;
        const noiseGain = context.createGain();
        noiseGain.gain.value = 0.018;
        noiseSource.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(master);
        noiseSource.start();
        this.noiseGain = noiseGain;

        const high = context.createOscillator();
        high.type = "sine";
        high.frequency.value = 1244;
        high.detune.value = -8;
        const highGain = context.createGain();
        highGain.gain.value = 0;
        const highTremolo = context.createOscillator();
        highTremolo.frequency.value = 0.17;
        const highTremoloDepth = context.createGain();
        highTremoloDepth.gain.value = 0.006;
        highTremolo.connect(highTremoloDepth);
        highTremoloDepth.connect(highGain.gain);
        high.connect(highGain);
        highGain.connect(master);
        high.start();
        highTremolo.start();
        this.highGain = highGain;

        this.heartbeatTimer = window.setInterval(() => {
            if (this.enabled) {
                this.heartbeat();
            }
        }, 1400);
    }

    heartbeat() {
        if (!this.context || !this.master) {
            return;
        }
        const context = this.context;
        const now = context.currentTime;
        const intensity = 0.05 + this.stage * 0.017;
        const pulse = (delay, level) => {
            const oscillator = context.createOscillator();
            oscillator.type = "sine";
            oscillator.frequency.setValueAtTime(58, now + delay);
            oscillator.frequency.exponentialRampToValueAtTime(34, now + delay + 0.22);
            const gain = context.createGain();
            gain.gain.setValueAtTime(0.0001, now + delay);
            gain.gain.exponentialRampToValueAtTime(level, now + delay + 0.025);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.32);
            oscillator.connect(gain);
            gain.connect(this.master);
            oscillator.start(now + delay);
            oscillator.stop(now + delay + 0.36);
        };
        pulse(0, intensity);
        pulse(0.2, intensity * 0.62);
    }

    async start() {
        this.build();
        if (!this.context) {
            return false;
        }
        if (this.context.state === "suspended") {
            await this.context.resume();
        }
        this.enabled = true;
        this.applyStage();
        const now = this.context.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
        this.master.gain.exponentialRampToValueAtTime(0.5, now + 1.2);
        this.heartbeat();
        return true;
    }

    stop() {
        if (!this.context || !this.master) {
            this.enabled = false;
            return;
        }
        const now = this.context.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
        this.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
        this.enabled = false;
    }

    async toggle() {
        if (this.enabled) {
            this.stop();
            return false;
        }
        try {
            return await this.start();
        } catch (error) {
            this.enabled = false;
            return false;
        }
    }

    async unlock() {
        this.build();
        if (!this.context) {
            return false;
        }
        try {
            if (this.context.state === "suspended") {
                await this.context.resume();
            }
            return true;
        } catch (error) {
            return false;
        }
    }

    scare() {
        this.build();
        if (!this.context) {
            return;
        }
        if (this.context.state === "suspended") {
            this.context.resume().catch(() => {});
        }

        const context = this.context;
        const now = context.currentTime;
        const output = context.createGain();
        output.gain.setValueAtTime(0.0001, now);
        output.gain.exponentialRampToValueAtTime(0.48, now + 0.012);
        output.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
        const compressor = context.createDynamicsCompressor();
        compressor.threshold.value = -18;
        compressor.knee.value = 18;
        compressor.ratio.value = 10;
        compressor.attack.value = 0.002;
        compressor.release.value = 0.24;
        output.connect(compressor);
        compressor.connect(context.destination);

        const shriek = context.createOscillator();
        shriek.type = "sawtooth";
        shriek.frequency.setValueAtTime(1760, now);
        shriek.frequency.exponentialRampToValueAtTime(320, now + 0.72);
        shriek.detune.setValueAtTime(14, now);
        const shriekGain = context.createGain();
        shriekGain.gain.setValueAtTime(0.0001, now);
        shriekGain.gain.exponentialRampToValueAtTime(0.22, now + 0.008);
        shriekGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.82);
        shriek.connect(shriekGain);
        shriekGain.connect(output);
        shriek.start(now);
        shriek.stop(now + 0.9);

        const sub = context.createOscillator();
        sub.type = "sine";
        sub.frequency.setValueAtTime(86, now);
        sub.frequency.exponentialRampToValueAtTime(26, now + 0.85);
        const subGain = context.createGain();
        subGain.gain.setValueAtTime(0.0001, now);
        subGain.gain.exponentialRampToValueAtTime(0.5, now + 0.03);
        subGain.gain.exponentialRampToValueAtTime(0.0001, now + 1);
        sub.connect(subGain);
        subGain.connect(output);
        sub.start(now);
        sub.stop(now + 1.05);

        const noise = context.createBufferSource();
        noise.buffer = this.createNoiseBuffer(context);
        const noiseFilter = context.createBiquadFilter();
        noiseFilter.type = "highpass";
        noiseFilter.frequency.setValueAtTime(650, now);
        noiseFilter.frequency.exponentialRampToValueAtTime(2600, now + 0.14);
        const noiseGain = context.createGain();
        noiseGain.gain.setValueAtTime(0.0001, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.42, now + 0.006);
        noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(output);
        noise.start(now);
        noise.stop(now + 0.48);
    }

    setStage(stage, progress = 0) {
        this.stage = stage;
        this.progress = progress;
        this.applyStage();
    }

    applyStage() {
        if (!this.context || !this.droneFilter) {
            return;
        }
        const now = this.context.currentTime;
        const stage = this.stage;
        const filterTarget = 190 + stage * 165;
        this.droneFilter.frequency.cancelScheduledValues(now);
        this.droneFilter.frequency.linearRampToValueAtTime(filterTarget, now + 1.6);
        if (this.noiseGain) {
            const noiseTarget = 0.012 + stage * 0.012;
            this.noiseGain.gain.cancelScheduledValues(now);
            this.noiseGain.gain.linearRampToValueAtTime(noiseTarget, now + 1.4);
        }
        if (this.highGain) {
            const highTarget = stage >= 4 ? 0.012 + stage * 0.004 : 0.0001;
            this.highGain.gain.cancelScheduledValues(now);
            this.highGain.gain.linearRampToValueAtTime(highTarget, now + 2);
        }
    }

    hit() {
        if (!this.enabled || !this.context || !this.master) {
            return;
        }
        const context = this.context;
        const now = context.currentTime;

        const oscillator = context.createOscillator();
        oscillator.type = "sawtooth";
        oscillator.frequency.setValueAtTime(210, now);
        oscillator.frequency.exponentialRampToValueAtTime(28, now + 0.75);
        const gain = context.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.42, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
        oscillator.connect(gain);
        gain.connect(this.master);
        oscillator.start(now);
        oscillator.stop(now + 1);

        const noiseSource = context.createBufferSource();
        noiseSource.buffer = this.createNoiseBuffer(context);
        const noiseFilter = context.createBiquadFilter();
        noiseFilter.type = "highpass";
        noiseFilter.frequency.value = 380;
        const noiseGain = context.createGain();
        noiseGain.gain.setValueAtTime(0.34, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        noiseSource.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.master);
        noiseSource.start(now);
        noiseSource.stop(now + 0.5);
    }
}
