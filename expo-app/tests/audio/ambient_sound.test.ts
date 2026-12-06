import { describe, expect, it } from 'vitest';
import {
  AMBIENT_PRESETS,
  AMBIENT_VOLUME_LEVELS,
  AmbientSoundEngine,
} from '../../src/audio/ambientSoundEngine';

describe('AmbientSoundEngine', () => {
  it('exposes 5 Indonesian presets including off and 3 ordered volume levels', () => {
    expect(AMBIENT_PRESETS.map((p) => p.id)).toEqual([
      'off',
      'rain',
      'brown',
      'cafe',
      'forest',
    ]);
    expect(AMBIENT_VOLUME_LEVELS.map((v) => v.id)).toEqual([
      'low',
      'mid',
      'high',
    ]);
    expect(AMBIENT_VOLUME_LEVELS[0].gain).toBeLessThan(
      AMBIENT_VOLUME_LEVELS[1].gain,
    );
    expect(AMBIENT_VOLUME_LEVELS[1].gain).toBeLessThan(
      AMBIENT_VOLUME_LEVELS[2].gain,
    );
  });

  it('handles play/stop/chime/dispose safely when Web Audio is unavailable in Node', async () => {
    const engine = new AmbientSoundEngine();
    expect(engine.getPreset()).toBe('off');
    expect(await engine.play('off')).toBe(true);
    expect(await engine.play('rain', 0.3)).toBe(false);
    engine.setVolume(0.4);
    await expect(engine.playPhaseChime('break')).resolves.toBeUndefined();
    engine.dispose();
    expect(engine.getPreset()).toBe('off');
  });
});
