import { describe, expect, it } from 'vitest';
import { ANSI_US_96_LAYOUT } from '../../domain/keyboard/layout-data';
import { buildFingerPoses, buildPalmPoses, HOME_KEY_BY_FINGER } from './keyboard-hands';

const baseOptions = {
  layout: ANSI_US_96_LAYOUT,
  activeFingerIds: [],
  nextKeyCode: null,
  pressedKeyCode: null,
  altHintKeys: [],
};

describe('keyboard hand geometry', () => {
  it('places every finger on its home-row key at rest', () => {
    const poses = buildFingerPoses(baseOptions);
    for (const pose of poses) {
      expect(pose.targetCode).toBe(HOME_KEY_BY_FINGER[pose.id]);
      expect(pose.active).toBe(false);
    }
  });

  it('moves the left pinky over KeyA when A is next', () => {
    const poses = buildFingerPoses({
      ...baseOptions,
      activeFingerIds: ['pinky-left'],
      nextKeyCode: 'KeyA',
    });
    const pinky = poses.find((pose) => pose.id === 'pinky-left');
    const keyA = ANSI_US_96_LAYOUT.keys.find((key) => key.code === 'KeyA');
    expect(pinky?.targetCode).toBe('KeyA');
    expect(pinky?.active).toBe(true);
    expect(pinky?.tipX).toBe(keyA!.x + keyA!.w / 2);
    expect(pinky?.tipY).toBeCloseTo(keyA!.y + keyA!.h * 0.78, 3);
    expect(poses.find((pose) => pose.id === 'ring-left')?.targetCode).toBe('KeyS');
  });

  it('moves the opposite pinky to Shift for an uppercase character', () => {
    const poses = buildFingerPoses({
      ...baseOptions,
      activeFingerIds: ['pinky-left', 'pinky-right'],
      nextKeyCode: 'KeyA',
    });
    expect(poses.find((pose) => pose.id === 'pinky-left')?.targetCode).toBe('KeyA');
    expect(poses.find((pose) => pose.id === 'pinky-right')?.targetCode).toBe('ShiftRight');
  });

  it('follows the physical pressed key, including an incorrect one', () => {
    const poses = buildFingerPoses({
      ...baseOptions,
      activeFingerIds: ['pinky-left'],
      nextKeyCode: 'KeyA',
      pressedKeyCode: 'KeyS',
    });
    const ring = poses.find((pose) => pose.id === 'ring-left');
    expect(ring?.targetCode).toBe('KeyS');
    expect(ring?.active).toBe(true);
    expect(ring?.pressed).toBe(true);
    expect(poses.find((pose) => pose.id === 'pinky-left')?.targetCode).toBe('KeyA');
  });

  it('places both thumbs on opposite ends of Space', () => {
    const poses = buildFingerPoses({
      ...baseOptions,
      activeFingerIds: ['thumb'],
      nextKeyCode: 'Space',
    });
    const left = poses.find((pose) => pose.id === 'thumb-left');
    const right = poses.find((pose) => pose.id === 'thumb-right');
    expect(left?.targetCode).toBe('Space');
    expect(right?.targetCode).toBe('Space');
    expect(left!.tipX).toBeLessThan(right!.tipX);
  });

  it('moves the left thumb to AltLeft for an Alt-code hint', () => {
    const poses = buildFingerPoses({
      ...baseOptions,
      activeFingerIds: ['thumb-left'],
      altHintKeys: ['AltLeft', 'Numpad1', 'Numpad6', 'Numpad4'],
    });
    expect(poses.find((pose) => pose.id === 'thumb-left')?.targetCode).toBe('AltLeft');
  });

  it('highlights only the palms with an active finger', () => {
    const poses = buildFingerPoses({
      ...baseOptions,
      activeFingerIds: ['pinky-left'],
      nextKeyCode: 'KeyA',
    });
    const palms = buildPalmPoses(poses);
    expect(palms.find((palm) => palm.hand === 'left')?.active).toBe(true);
    expect(palms.find((palm) => palm.hand === 'right')?.active).toBe(false);
  });
});
