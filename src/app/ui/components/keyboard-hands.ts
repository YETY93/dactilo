import type { FingerId, LayoutKey, LayoutProfile } from '../../domain/model/contracts';

export type VisibleFingerId = Exclude<FingerId, 'thumb'>;
export type HandSide = 'left' | 'right';

export interface HandPoseOptions {
  layout: LayoutProfile;
  activeFingerIds: readonly FingerId[];
  nextKeyCode: string | null;
  pressedKeyCode: string | null;
  altHintKeys: readonly string[];
}

export interface FingerPose {
  id: VisibleFingerId;
  hand: HandSide;
  colorVar: string;
  targetCode: string;
  active: boolean;
  pressed: boolean;
  width: number;
  tipRadius: number;
  tipX: number;
  tipY: number;
  tipTransform: string;
  path: string;
}

export interface PalmPose {
  hand: HandSide;
  x: number;
  y: number;
  width: number;
  height: number;
  active: boolean;
}

/**
 * Resting position for every finger. The active finger leaves its home key and
 * moves to the key that must be pressed; all other fingers stay in home row.
 */
export const HOME_KEY_BY_FINGER: Record<VisibleFingerId, string> = {
  'pinky-left': 'KeyA',
  'ring-left': 'KeyS',
  'middle-left': 'KeyD',
  'index-left': 'KeyF',
  'thumb-left': 'Space',
  'thumb-right': 'Space',
  'index-right': 'KeyJ',
  'middle-right': 'KeyK',
  'ring-right': 'KeyL',
  'pinky-right': 'Semicolon',
};

const FINGER_ORDER: readonly VisibleFingerId[] = [
  'pinky-left',
  'ring-left',
  'middle-left',
  'index-left',
  'thumb-left',
  'thumb-right',
  'index-right',
  'middle-right',
  'ring-right',
  'pinky-right',
];

interface FingerGeometry {
  hand: HandSide;
  baseX: number;
  baseY: number;
  width: number;
}

const FINGER_GEOMETRY: Record<VisibleFingerId, FingerGeometry> = {
  'pinky-left': { hand: 'left', baseX: 2.0, baseY: 6.05, width: 0.34 },
  'ring-left': { hand: 'left', baseX: 3.0, baseY: 5.9, width: 0.39 },
  'middle-left': { hand: 'left', baseX: 4.0, baseY: 5.82, width: 0.42 },
  'index-left': { hand: 'left', baseX: 5.05, baseY: 5.92, width: 0.44 },
  'thumb-left': { hand: 'left', baseX: 5.85, baseY: 6.35, width: 0.48 },
  'thumb-right': { hand: 'right', baseX: 7.35, baseY: 6.35, width: 0.48 },
  'index-right': { hand: 'right', baseX: 8.15, baseY: 5.92, width: 0.44 },
  'middle-right': { hand: 'right', baseX: 9.2, baseY: 5.82, width: 0.42 },
  'ring-right': { hand: 'right', baseX: 10.2, baseY: 5.9, width: 0.39 },
  'pinky-right': { hand: 'right', baseX: 11.2, baseY: 6.05, width: 0.34 },
};

export const PALM_GEOMETRY: Record<HandSide, Omit<PalmPose, 'active'>> = {
  left: { hand: 'left', x: 1.55, y: 5.72, width: 4.85, height: 1.5 },
  right: { hand: 'right', x: 7.0, y: 5.72, width: 4.85, height: 1.5 },
};

function round(value: number): number {
  return Number(value.toFixed(3));
}

function isThumb(id: VisibleFingerId): boolean {
  return id === 'thumb-left' || id === 'thumb-right';
}

function matchesFinger(key: LayoutKey | undefined, id: VisibleFingerId): boolean {
  if (!key?.fingerId) return false;
  if (key.fingerId === 'thumb') return isThumb(id);
  return key.fingerId === id;
}

function isActiveFinger(id: VisibleFingerId, activeIds: readonly FingerId[]): boolean {
  return activeIds.includes(id) || (isThumb(id) && activeIds.includes('thumb'));
}

function shiftCodeFor(id: VisibleFingerId): string | null {
  if (id === 'pinky-left') return 'ShiftLeft';
  if (id === 'pinky-right') return 'ShiftRight';
  return null;
}

function targetPoint(key: LayoutKey, id: VisibleFingerId): { x: number; y: number } {
  let x = key.x + key.w / 2;
  // Thumbs rest on opposite ends of Space instead of stacking on its center.
  if (key.code === 'Space' && isThumb(id)) {
    x = id === 'thumb-left' ? key.x + 1.05 : key.x + key.w - 1.05;
  }
  // Keep the fingertip in the lower part of the key so its legend stays visible.
  const y = key.y + key.h * 0.78;
  return { x: round(x), y: round(y) };
}

/**
 * Computes SVG geometry for translucent hands drawn over the keyboard.
 * `nextKeyCode` guides the finger; `pressedKeyCode` temporarily takes priority
 * so the hand also follows an incorrect physical keypress.
 */
export function buildFingerPoses(options: HandPoseOptions): FingerPose[] {
  const byCode = new Map(options.layout.keys.map((key) => [key.code, key]));
  const nextKey = options.nextKeyCode ? byCode.get(options.nextKeyCode) : undefined;
  const pressedKey = options.pressedKeyCode ? byCode.get(options.pressedKeyCode) : undefined;

  return FINGER_ORDER.map((id) => {
    const geometry = FINGER_GEOMETRY[id];
    const activeByGuidance = isActiveFinger(id, options.activeFingerIds);
    let targetCode = HOME_KEY_BY_FINGER[id];
    let active = activeByGuidance;
    let pressed = false;

    if (nextKey && activeByGuidance) {
      if (matchesFinger(nextKey, id)) {
        targetCode = nextKey.code;
      } else {
        // The second active finger in a uppercase/symbol resolution is Shift.
        const shiftCode = shiftCodeFor(id);
        if (shiftCode) targetCode = shiftCode;
      }
    }

    // Alt-code help has no single next physical key. Move the matching modifier
    // finger (normally the left thumb) to Alt while numpad keys stay highlighted.
    if (activeByGuidance && !nextKey) {
      const hintCode = options.altHintKeys.find((code) => matchesFinger(byCode.get(code), id));
      if (hintCode) targetCode = hintCode;
    }

    if (matchesFinger(pressedKey, id)) {
      targetCode = pressedKey?.code ?? targetCode;
      active = true;
      pressed = true;
    }

    const targetKey = byCode.get(targetCode) ?? byCode.get(HOME_KEY_BY_FINGER[id]);
    if (!targetKey) {
      throw new Error(`Keyboard layout is missing home/target key for finger ${id}`);
    }
    const tip = targetPoint(targetKey, id);
    const tipY = round(tip.y + (pressed ? 0.08 : 0));
    const midY = round((geometry.baseY + tipY) / 2);
    const path = [
      `M ${geometry.baseX} ${geometry.baseY}`,
      `C ${geometry.baseX} ${midY}, ${tip.x} ${midY}, ${tip.x} ${tipY}`,
    ].join(' ');

    return {
      id,
      hand: geometry.hand,
      colorVar: `var(--finger-${id})`,
      targetCode: targetKey.code,
      active,
      pressed,
      width: geometry.width + (pressed ? 0.05 : 0),
      tipRadius: round(geometry.width * 0.43),
      tipX: tip.x,
      tipY,
      tipTransform: `translate(${tip.x}px, ${tipY}px)`,
      path,
    };
  });
}

export function buildPalmPoses(poses: readonly FingerPose[]): PalmPose[] {
  return (['left', 'right'] as const).map((hand) => ({
    ...PALM_GEOMETRY[hand],
    active: poses.some((pose) => pose.hand === hand && pose.active),
  }));
}
