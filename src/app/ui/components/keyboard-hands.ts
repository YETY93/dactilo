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
  fillVar: string;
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
  path: string;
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
  'pinky-left': { hand: 'left', baseX: 2.0, baseY: 6.05, width: 0.27 },
  'ring-left': { hand: 'left', baseX: 3.0, baseY: 5.9, width: 0.31 },
  'middle-left': { hand: 'left', baseX: 4.0, baseY: 5.82, width: 0.33 },
  'index-left': { hand: 'left', baseX: 5.05, baseY: 5.92, width: 0.35 },
  'thumb-left': { hand: 'left', baseX: 5.85, baseY: 6.35, width: 0.39 },
  'thumb-right': { hand: 'right', baseX: 7.35, baseY: 6.35, width: 0.39 },
  'index-right': { hand: 'right', baseX: 8.15, baseY: 5.92, width: 0.35 },
  'middle-right': { hand: 'right', baseX: 9.2, baseY: 5.82, width: 0.33 },
  'ring-right': { hand: 'right', baseX: 10.2, baseY: 5.9, width: 0.31 },
  'pinky-right': { hand: 'right', baseX: 11.2, baseY: 6.05, width: 0.27 },
};

/** Organic hand silhouettes; the right hand mirrors the left around x = 6.6. */
export const PALM_PATHS: Record<HandSide, string> = {
  left: [
    'M 1.85 9.2',
    'C 1.65 7.75, 1.55 6.95, 1.75 6.35',
    'C 1.85 5.95, 2.10 5.65, 2.50 5.50',
    'C 2.95 5.30, 3.45 5.42, 3.85 5.55',
    'C 4.35 5.35, 4.95 5.40, 5.35 5.62',
    'C 5.75 5.45, 6.20 5.62, 6.35 6.00',
    'C 6.55 6.40, 6.35 6.85, 6.00 7.20',
    'C 5.65 7.75, 5.35 8.45, 5.25 9.2',
  ].join(' '),
  right: [
    'M 11.35 9.2',
    'C 11.55 7.75, 11.65 6.95, 11.45 6.35',
    'C 11.35 5.95, 11.10 5.65, 10.70 5.50',
    'C 10.25 5.30, 9.75 5.42, 9.35 5.55',
    'C 8.85 5.35, 8.25 5.40, 7.85 5.62',
    'C 7.45 5.45, 7.00 5.62, 6.85 6.00',
    'C 6.65 6.40, 6.85 6.85, 7.20 7.20',
    'C 7.55 7.75, 7.85 8.45, 7.95 9.2',
  ].join(' '),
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
      colorVar: active ? 'var(--primary)' : 'var(--hand-outline)',
      fillVar: active ? 'var(--hand-active-fill)' : 'var(--hand-fill)',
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
    hand,
    path: PALM_PATHS[hand],
    active: poses.some((pose) => pose.hand === hand && pose.active),
  }));
}
