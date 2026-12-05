/**
 * Reproduz um toque suave de conclusão de ciclo Pomodoro usando Web Audio API,
 * funcionando 100% offline sem precisar de arquivos externos.
 */
export function playCycleCompleteSound(phaseEnded: 'focus' | 'break'): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const notes = phaseEnded === 'focus' ? [523.25, 659.25, 783.99] : [659.25, 523.25];
    const startAt = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startAt + idx * 0.16);

      gain.gain.setValueAtTime(0.001, startAt + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.16, startAt + idx * 0.16 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + idx * 0.16 + 0.42);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt + idx * 0.16);
      osc.stop(startAt + idx * 0.16 + 0.45);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1500);
  } catch {
    // Ignora silenciosamente se o navegador bloquear áudio automático
  }
}
