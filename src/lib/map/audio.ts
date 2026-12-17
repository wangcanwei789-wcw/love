/**
 * 轻量 Web Audio 复古像素音效（零外部音频文件）：
 * 柔和的木质点击音、草地/石板脚步声、打开界面轻响、收获/贴贴星露谷风和弦。
 */

let audioCtx: AudioContext | null = null;
let muted = false;

function getCtx(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundMuted(): boolean {
  return muted;
}

export function setSoundMuted(next: boolean): void {
  muted = next;
}

function tone(freq: number, dur: number, type: OscillatorType, gainVal: number, delay = 0, slideTo?: number) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

/** 柔和脚步声 */
export function playStep(onStone: boolean) {
  tone(onStone ? 240 : 155, 0.055, 'triangle', 0.032, 0, onStone ? 160 : 95);
}

/** 星露谷木质按钮/打开界面音效 */
export function playOpenSound() {
  tone(392, 0.08, 'triangle', 0.06, 0, 523);
  tone(523, 0.11, 'triangle', 0.055, 0.06, 659);
}

/** 贴贴 / 完成愿望的温暖三连和弦 */
export function playHeartChime() {
  tone(523.25, 0.14, 'sine', 0.07, 0);
  tone(659.25, 0.14, 'sine', 0.07, 0.08);
  tone(783.99, 0.22, 'sine', 0.08, 0.16);
  tone(1046.5, 0.28, 'triangle', 0.05, 0.24);
}

/** 木质轻点 */
export function playClick() {
  tone(460, 0.045, 'square', 0.025, 0, 320);
}
