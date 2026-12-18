import { describe, expect, it } from 'vitest';
import { ANSI_US_96_LAYOUT } from '../../domain/keyboard/layout-data';
import {
  activeFingerGuideTokens,
  buildFingerGuideItems,
  buildFingerRail,
} from './keyboard-finger-guide';

const baseOptions = {
  layout: ANSI_US_96_LAYOUT,
  activeFingerIds: [],
  nextKeyCode: null,
  pressedKeyCode: null,
  altHintKeys: [],
};

describe('keyboard finger guide', () => {
  it('places every finger on its home key with no trail at rest', () => {
    const items = buildFingerGuideItems(baseOptions);
    expect(items).toHaveLength(10);
    for (const item of items) {
      expect(item.active).toBe(false);
      expect(item.homeCode).toBe(item.targetCode);
      expect(item.targetLegend).toBe(item.homeLegend);
      expect(item.trailPath).toBe('');
    }
    expect(items.find((item) => item.id === 'index-left')?.homeLegend).toBe('f');
    expect(items.find((item) => item.id === 'index-left')?.colorVar).toBe(
      'var(--finger-index-left)',
    );
    expect(items.find((item) => item.id === 'thumb-left')?.homeLegend).toBe('␣');
  });

  it('draws a trail from home to the target key for the active finger', () => {
    const items = buildFingerGuideItems({
      ...baseOptions,
      activeFingerIds: ['pinky-left'],
      nextKeyCode: 'KeyQ',
    });
    const pinky = items.find((item) => item.id === 'pinky-left');
    const keyQ = ANSI_US_96_LAYOUT.keys.find((key) => key.code === 'KeyQ');
    expect(pinky?.active).toBe(true);
    expect(pinky?.targetCode).toBe('KeyQ');
    expect(pinky?.targetLegend).toBe('q');
    expect(pinky?.targetX).toBe(keyQ!.x + keyQ!.w / 2);
    expect(pinky?.trailPath).toContain('Q');
    expect(pinky?.tokenTransform).toContain('translate(');
    expect(activeFingerGuideTokens(items).map((item) => item.id)).toEqual(['pinky-left']);
  });

  it('skips the trail when the active finger stays on its home key', () => {
    const items = buildFingerGuideItems({
      ...baseOptions,
      activeFingerIds: ['pinky-left'],
      nextKeyCode: 'KeyA',
    });
    expect(items.find((item) => item.id === 'pinky-left')?.trailPath).toBe('');
  });

  it('moves the opposite pinky to Shift for an uppercase target', () => {
    const items = buildFingerGuideItems({
      ...baseOptions,
      activeFingerIds: ['pinky-left', 'pinky-right'],
      nextKeyCode: 'KeyA',
    });
    expect(items.find((item) => item.id === 'pinky-left')?.targetCode).toBe('KeyA');
    expect(items.find((item) => item.id === 'pinky-right')?.targetCode).toBe('ShiftRight');
    expect(activeFingerGuideTokens(items).map((item) => item.id)).toEqual([
      'pinky-left',
      'pinky-right',
    ]);
  });

  it('follows the physical pressed key, including an incorrect one', () => {
    const items = buildFingerGuideItems({
      ...baseOptions,
      activeFingerIds: ['pinky-left'],
      nextKeyCode: 'KeyA',
      pressedKeyCode: 'KeyS',
    });
    const ring = items.find((item) => item.id === 'ring-left');
    expect(ring?.targetCode).toBe('KeyS');
    expect(ring?.active).toBe(true);
    expect(ring?.pressed).toBe(true);
    expect(items.find((item) => item.id === 'pinky-left')?.targetCode).toBe('KeyA');
  });

  it('groups the rail as four left fingers, a thumb slot and four right fingers', () => {
    const items = buildFingerGuideItems({
      ...baseOptions,
      activeFingerIds: ['ring-left'],
      nextKeyCode: 'KeyS',
    });
    const rail = buildFingerRail(items);
    expect(rail.left.map((slot) => slot.id)).toEqual([
      'pinky-left',
      'ring-left',
      'middle-left',
      'index-left',
    ]);
    expect(rail.right.map((slot) => slot.id)).toEqual([
      'index-right',
      'middle-right',
      'ring-right',
      'pinky-right',
    ]);
    const ring = rail.left.find((slot) => slot.id === 'ring-left');
    expect(ring?.active).toBe(true);
    expect(ring?.targetLegend).toBe('s');
    expect(rail.center.id).toBe('thumb');
    expect(rail.center.active).toBe(false);
    expect(rail.center.homeLegend).toBe('␣');
  });

  it('lights the shared thumb slot for the space bar', () => {
    const items = buildFingerGuideItems({
      ...baseOptions,
      activeFingerIds: ['thumb'],
      nextKeyCode: 'Space',
    });
    const rail = buildFingerRail(items);
    expect(rail.center.active).toBe(true);
    expect(rail.center.targetCode).toBe('Space');
    expect(rail.center.targetLegend).toBe('␣');
    const thumbs = activeFingerGuideTokens(items).filter((item) => item.id.startsWith('thumb'));
    expect(thumbs).toHaveLength(2);
    expect(thumbs[0]!.targetX).toBeLessThan(thumbs[1]!.targetX);
  });
});
