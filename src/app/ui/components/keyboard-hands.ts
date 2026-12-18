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
  /** Closed silhouette for the finger in its current pose (home or target key). */
  shapePath: string;
  /** Closed silhouette resting on its home key; used to cut the active finger free. */
  restShapePath: string;
  /** Open contour around the finger sides and tip, without a line across the knuckle. */
  outlinePath: string;
  nailX: number;
  nailY: number;
  nailRx: number;
  nailRy: number;
  nailTransform: string;
}

export interface PalmPose {
  hand: HandSide;
  path: string;
  active: boolean;
}

export interface FingerAssignment {
  id: VisibleFingerId;
  hand: HandSide;
  targetCode: string;
  active: boolean;
  pressed: boolean;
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
  /** Knuckle/root center, tucked inside the back of the hand. */
  baseX: number;
  baseY: number;
  /** Slender finger: narrow at the root, slightly tapered at the tip. */
  baseWidth: number;
  tipWidth: number;
  /** Small lateral bow so each finger keeps a natural curve. */
  bow: number;
}

/**
 * First-person view of both hands over the home row. Fingers are deliberately
 * slender (about half a key wide) and sit on the knuckles below the space row,
 * so they read as fingers rather than glove-shaped capsules.
 */
const FINGER_GEOMETRY: Record<VisibleFingerId, FingerGeometry> = {
  'pinky-left': {
    hand: 'left',
    baseX: 2.42,
    baseY: 6.62,
    baseWidth: 0.43,
    tipWidth: 0.34,
    bow: -0.022,
  },
  'ring-left': {
    hand: 'left',
    baseX: 3.18,
    baseY: 6.46,
    baseWidth: 0.46,
    tipWidth: 0.36,
    bow: -0.01,
  },
  'middle-left': {
    hand: 'left',
    baseX: 3.96,
    baseY: 6.38,
    baseWidth: 0.48,
    tipWidth: 0.38,
    bow: 0.004,
  },
  'index-left': {
    hand: 'left',
    baseX: 4.82,
    baseY: 6.5,
    baseWidth: 0.48,
    tipWidth: 0.38,
    bow: 0.018,
  },
  'thumb-left': {
    hand: 'left',
    baseX: 5.42,
    baseY: 7.12,
    baseWidth: 0.48,
    tipWidth: 0.37,
    bow: 0.034,
  },
  'thumb-right': {
    hand: 'right',
    baseX: 8.08,
    baseY: 7.12,
    baseWidth: 0.48,
    tipWidth: 0.37,
    bow: -0.034,
  },
  'index-right': {
    hand: 'right',
    baseX: 8.68,
    baseY: 6.5,
    baseWidth: 0.48,
    tipWidth: 0.38,
    bow: -0.018,
  },
  'middle-right': {
    hand: 'right',
    baseX: 9.54,
    baseY: 6.38,
    baseWidth: 0.48,
    tipWidth: 0.38,
    bow: -0.004,
  },
  'ring-right': {
    hand: 'right',
    baseX: 10.32,
    baseY: 6.46,
    baseWidth: 0.46,
    tipWidth: 0.36,
    bow: 0.01,
  },
  'pinky-right': {
    hand: 'right',
    baseX: 11.08,
    baseY: 6.62,
    baseWidth: 0.43,
    tipWidth: 0.34,
    bow: 0.022,
  },
};

/**
 * Backs of the hands and wrists in first-person perspective. They start at the
 * knuckles under the home-row fingers and run out through the bottom edge
 * (y = 8.5), so the wrist is cropped cleanly like edclub's hand guide. The
 * right hand mirrors the left around x = 6.75.
 */
export const PALM_PATHS: Record<HandSide, string> = {
  left: [
    'M 2.50 8.7',
    'C 2.56 8.12, 2.42 7.70, 2.16 7.28',
    'C 1.96 6.96, 1.98 6.58, 2.16 6.34',
    'C 2.36 6.12, 2.66 6.04, 2.94 6.12',
    'C 3.22 5.94, 3.56 5.92, 3.84 6.06',
    'C 4.16 5.86, 4.56 5.88, 4.86 6.06',
    'C 5.16 5.92, 5.50 6.02, 5.64 6.28',
    'C 5.76 6.54, 5.68 6.94, 5.46 7.20',
    'C 5.24 7.46, 5.10 7.98, 4.98 8.7',
    'Z',
  ].join(' '),
  right: [
    'M 11.00 8.7',
    'C 10.94 8.12, 11.08 7.70, 11.34 7.28',
    'C 11.54 6.96, 11.52 6.58, 11.34 6.34',
    'C 11.14 6.12, 10.84 6.04, 10.56 6.12',
    'C 10.28 5.94, 9.94 5.92, 9.66 6.06',
    'C 9.34 5.86, 8.94 5.88, 8.64 6.06',
    'C 8.34 5.92, 8.00 6.02, 7.86 6.28',
    'C 7.74 6.54, 7.82 6.94, 8.04 7.20',
    'C 8.26 7.46, 8.40 7.98, 8.52 8.7',
    'Z',
  ].join(' '),
};

interface Vec {
  x: number;
  y: number;
}

const SIDE_SAMPLES = 9;
const CAP_SAMPLES = 7;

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

export function fingerTipPoint(key: LayoutKey, id: VisibleFingerId): { x: number; y: number } {
  let x = key.x + key.w / 2;
  // Thumbs rest on opposite halves of Space, emerging from each inner palm.
  // The hand axis (between F and J) sits at x = 6.75, slightly left of Space.
  if (key.code === 'Space' && isThumb(id)) {
    x = id === 'thumb-left' ? 6.25 : 7.25;
  }
  // Keep the fingertip in the lower part of the key so its legend stays visible.
  const y = key.y + key.h * 0.78;
  return { x: round(x), y: round(y) };
}

function pointText(point: Vec): string {
  return `${round(point.x)} ${round(point.y)}`;
}

function add(a: Vec, b: Vec, scale = 1): Vec {
  return { x: a.x + b.x * scale, y: a.y + b.y * scale };
}

function cubicPoint(p0: Vec, p1: Vec, p2: Vec, p3: Vec, t: number): Vec {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  };
}

function cubicTangent(p0: Vec, p1: Vec, p2: Vec, p3: Vec, t: number): Vec {
  const u = 1 - t;
  const x = 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x);
  const y = 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y);
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

/**
 * Smooth Catmull-Rom spline through sampled boundary points, emitted as cubic
 * Beziers so the browser can interpolate the `d` attribute between poses.
 */
function smoothPath(points: readonly Vec[], closed: boolean): string {
  const count = points.length;
  if (count < 2) return '';
  const at = (index: number): Vec => points[(index + count) % count]!;
  const segment = (from: Vec, to: Vec, control1: Vec, control2: Vec): string =>
    ` C ${pointText(control1)}, ${pointText(control2)}, ${pointText(to)}`;

  const parts: string[] = [`M ${pointText(points[0]!)}`];
  if (closed) {
    for (let i = 0; i < count; i++) {
      const p0 = at(i);
      const p1 = at(i + 1);
      const prev = at(i - 1);
      const next = at(i + 2);
      const c1 = { x: p0.x + (p1.x - prev.x) / 6, y: p0.y + (p1.y - prev.y) / 6 };
      const c2 = { x: p1.x - (next.x - p0.x) / 6, y: p1.y - (next.y - p0.y) / 6 };
      parts.push(segment(p0, p1, c1, c2));
    }
    parts.push(' Z');
    return parts.join(' ');
  }

  for (let i = 0; i < count - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(count - 1, i + 2)]!;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    parts.push(segment(p1, p2, c1, c2));
  }
  return parts.join(' ');
}

interface LimbShape {
  fillPath: string;
  outlinePath: string;
}

/**
 * Builds an organic, slender finger silhouette along a gently curved
 * centerline. The root is hidden inside the palm, the body tapers toward a
 * rounded fingertip and the outline stays open at the knuckle.
 */
function buildLimbShape(
  base: Vec,
  tip: Vec,
  baseWidth: number,
  tipWidth: number,
  bow: number,
): LimbShape {
  const dx = tip.x - base.x;
  const dy = tip.y - base.y;
  const length = Math.hypot(dx, dy) || 1;
  const dir: Vec = { x: dx / length, y: dy / length };
  // Normal pointing to the right when the limb grows upward.
  const normal: Vec = { x: -dir.y, y: dir.x };
  const p1 = add(add(base, dir, length * 0.32), normal, bow * length);
  const p2 = add(add(tip, dir, -length * 0.28), normal, bow * length * 0.65);

  const radiusAt = (t: number): number => {
    const eased = Math.pow(t, 0.85);
    return (baseWidth + (tipWidth - baseWidth) * eased) / 2;
  };

  const startSide: Vec[] = [];
  const endSide: Vec[] = [];
  for (let i = 0; i < SIDE_SAMPLES; i++) {
    const t = i / SIDE_SAMPLES;
    const center = cubicPoint(base, p1, p2, tip, t);
    const tangent = cubicTangent(base, p1, p2, tip, t);
    const sideNormal: Vec = { x: -tangent.y, y: tangent.x };
    const radius = radiusAt(t);
    startSide.push(add(center, sideNormal, radius));
    endSide.push(add(center, sideNormal, -radius));
  }

  const tipTangent = cubicTangent(base, p1, p2, tip, 1);
  const tipNormal: Vec = { x: -tipTangent.y, y: tipTangent.x };
  const tipRadius = tipWidth / 2;
  const tipCap: Vec[] = [];
  for (let i = 1; i < CAP_SAMPLES; i++) {
    const angle = (Math.PI * i) / CAP_SAMPLES;
    tipCap.push({
      x: tip.x + (tipNormal.x * Math.cos(angle) + tipTangent.x * Math.sin(angle)) * tipRadius,
      y: tip.y + (tipNormal.y * Math.cos(angle) + tipTangent.y * Math.sin(angle)) * tipRadius,
    });
  }

  const baseTangent: Vec = cubicTangent(base, p1, p2, tip, 0);
  const baseNormal: Vec = { x: -baseTangent.y, y: baseTangent.x };
  const baseRadius = baseWidth / 2;
  const baseCap: Vec[] = [];
  for (let i = 1; i < CAP_SAMPLES; i++) {
    const angle = Math.PI + (Math.PI * i) / CAP_SAMPLES;
    baseCap.push({
      x: base.x + (baseNormal.x * Math.cos(angle) + baseTangent.x * Math.sin(angle)) * baseRadius,
      y: base.y + (baseNormal.y * Math.cos(angle) + baseTangent.y * Math.sin(angle)) * baseRadius,
    });
  }

  const openPoints = [...startSide, ...tipCap, ...[...endSide].reverse()];
  const closedPoints = [...openPoints, ...baseCap];
  return {
    fillPath: smoothPath(closedPoints, true),
    outlinePath: smoothPath(openPoints, false),
  };
}

interface NailShape {
  x: number;
  y: number;
  rx: number;
  ry: number;
  transform: string;
}

/** Small back-of-hand nail near the tip so fingers read as human, not tubes. */
function buildNail(base: Vec, tip: Vec, tipWidth: number): NailShape {
  const dx = tip.x - base.x;
  const dy = tip.y - base.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const x = round(tip.x - ux * Math.min(0.24, length * 0.3));
  const y = round(tip.y - uy * Math.min(0.24, length * 0.3));
  const rx = round(tipWidth * 0.24);
  const ry = round(Math.max(0.095, tipWidth * 0.36));
  const angle = round((Math.atan2(-ux, uy) * 180) / Math.PI);
  return {
    x,
    y,
    rx,
    ry,
    transform: `rotate(${angle} ${x} ${y})`,
  };
}

/**
 * Resolves which key each finger should point at for the current prompt and
 * physical key press. Shared by the hand geometry and the finger rail/tokens
 * so both guides always agree.
 */
export function resolveFingerAssignments(options: HandPoseOptions): FingerAssignment[] {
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
    return {
      id,
      hand: geometry.hand,
      targetCode: targetKey.code,
      active,
      pressed,
    };
  });
}

/**
 * Computes SVG geometry for the hands: a resting silhouette is built from the
 * palm plus each finger's home pose; the active finger is drawn separately on
 * top so it can reach any key while keeping a clean outline.
 */
export function buildFingerPoses(options: HandPoseOptions): FingerPose[] {
  const byCode = new Map(options.layout.keys.map((key) => [key.code, key]));

  return resolveFingerAssignments(options).map((assignment) => {
    const { id, hand, targetCode, active, pressed } = assignment;
    const geometry = FINGER_GEOMETRY[id];
    const homeKey = byCode.get(HOME_KEY_BY_FINGER[id]);
    const targetKey = byCode.get(targetCode) ?? homeKey;
    if (!homeKey || !targetKey) {
      throw new Error(`Keyboard layout is missing home/target key for finger ${id}`);
    }

    const base: Vec = { x: geometry.baseX, y: geometry.baseY };
    const homeTip = fingerTipPoint(homeKey, id);
    const targetTip = fingerTipPoint(targetKey, id);
    const tipY = round(targetTip.y + (pressed ? 0.07 : 0));
    const width = geometry.baseWidth + (pressed ? 0.025 : 0);
    const tipWidth = geometry.tipWidth + (pressed ? 0.02 : 0);

    const restShape = buildLimbShape(
      base,
      homeTip,
      geometry.baseWidth,
      geometry.tipWidth,
      geometry.bow,
    );
    const targetPoint: Vec = { x: targetTip.x, y: tipY };
    const targetShape = active
      ? buildLimbShape(base, targetPoint, width, tipWidth, geometry.bow)
      : restShape;
    const nail = buildNail(
      base,
      active ? targetPoint : homeTip,
      active ? tipWidth : geometry.tipWidth,
    );

    return {
      id,
      hand,
      colorVar: active ? 'var(--primary)' : 'var(--hand-outline)',
      fillVar: 'var(--hand-fill)',
      targetCode: targetKey.code,
      active,
      pressed,
      width: round(width),
      tipRadius: round(tipWidth * 0.43),
      tipX: targetTip.x,
      tipY,
      tipTransform: `translate(${targetTip.x}px, ${tipY}px)`,
      shapePath: targetShape.fillPath,
      restShapePath: restShape.fillPath,
      outlinePath: targetShape.outlinePath,
      nailX: nail.x,
      nailY: nail.y,
      nailRx: nail.rx,
      nailRy: nail.ry,
      nailTransform: nail.transform,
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
