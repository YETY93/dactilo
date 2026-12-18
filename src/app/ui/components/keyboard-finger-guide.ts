import type { FingerId, LayoutKey } from '../../domain/model/contracts';
import { FINGERS } from '../../domain/keyboard/layout-data';
import {
  HOME_KEY_BY_FINGER,
  fingerTipPoint,
  resolveFingerAssignments,
  type HandPoseOptions,
  type HandSide,
  type VisibleFingerId,
} from './keyboard-hands';

export interface FingerGuideItem {
  id: VisibleFingerId;
  hand: HandSide;
  homeCode: string;
  targetCode: string;
  homeLegend: string;
  targetLegend: string;
  colorVar: string;
  active: boolean;
  pressed: boolean;
  homeX: number;
  homeY: number;
  targetX: number;
  targetY: number;
  tokenTransform: string;
  trailPath: string;
}

export interface FingerRailSlot {
  id: FingerId;
  colorVar: string;
  homeCode: string;
  targetCode: string;
  homeLegend: string;
  targetLegend: string;
  active: boolean;
  pressed: boolean;
}

export interface FingerRailModel {
  left: FingerRailSlot[];
  center: FingerRailSlot;
  right: FingerRailSlot[];
}

const LEFT_RAIL_ORDER: readonly VisibleFingerId[] = [
  'pinky-left',
  'ring-left',
  'middle-left',
  'index-left',
];

const RIGHT_RAIL_ORDER: readonly VisibleFingerId[] = [
  'index-right',
  'middle-right',
  'ring-right',
  'pinky-right',
];

function round(value: number): number {
  return Number(value.toFixed(3));
}

function keyLegend(key: LayoutKey): string {
  if (key.code === 'Space' || !key.legend) return '␣';
  return key.legend;
}

function buildTrail(home: { x: number; y: number }, target: { x: number; y: number }): string {
  if (home.x === target.x && home.y === target.y) return '';
  const midX = round((home.x + target.x) / 2);
  const lift = Math.min(0.42, 0.1 + Math.abs(home.x - target.x) * 0.16);
  const midY = round(Math.min(home.y, target.y) - lift);
  return `M ${home.x} ${home.y} Q ${midX} ${midY} ${target.x} ${target.y}`;
}

/**
 * Builds the visual data for the hand-free guide: a finger rail above the
 * keyboard plus a fingertip token that starts at the finger's home key and
 * points at the key it should press. It shares target resolution with the
 * optional hand overlay so both never disagree.
 */
export function buildFingerGuideItems(options: HandPoseOptions): FingerGuideItem[] {
  const byCode = new Map(options.layout.keys.map((key) => [key.code, key]));

  return resolveFingerAssignments(options).map(({ id, hand, targetCode, active, pressed }) => {
    const homeCode = HOME_KEY_BY_FINGER[id];
    const homeKey = byCode.get(homeCode);
    const targetKey = byCode.get(targetCode);
    if (!homeKey || !targetKey) {
      throw new Error(`Keyboard layout is missing guide key for finger ${id}`);
    }
    const home = fingerTipPoint(homeKey, id);
    const target = fingerTipPoint(targetKey, id);
    return {
      id,
      hand,
      homeCode,
      targetCode: targetKey.code,
      homeLegend: keyLegend(homeKey),
      targetLegend: keyLegend(targetKey),
      colorVar: `var(--${FINGERS[id].colorToken})`,
      active,
      pressed,
      homeX: home.x,
      homeY: home.y,
      targetX: target.x,
      targetY: target.y,
      tokenTransform: `translate(${target.x}px, ${target.y}px)`,
      trailPath: buildTrail(home, target),
    };
  });
}

/**
 * Groups finger guide items into the left four fingers, the shared thumb/space
 * slot and the right four fingers for the finger rail UI.
 */
export function buildFingerRail(items: readonly FingerGuideItem[]): FingerRailModel {
  const byId = new Map(items.map((item) => [item.id, item]));
  const toSlot = (id: VisibleFingerId): FingerRailSlot => {
    const item = byId.get(id);
    if (!item) throw new Error(`Finger guide is missing finger ${id}`);
    return {
      id,
      colorVar: item.colorVar,
      homeCode: item.homeCode,
      targetCode: item.targetCode,
      homeLegend: item.homeLegend,
      targetLegend: item.targetLegend,
      active: item.active,
      pressed: item.pressed,
    };
  };

  const thumbs = items.filter((item) => item.id === 'thumb-left' || item.id === 'thumb-right');
  const leftThumb = thumbs.find((item) => item.id === 'thumb-left') ?? thumbs[0];
  if (!leftThumb) throw new Error('Finger guide is missing thumb poses');
  const activeThumb = thumbs.find((item) => item.pressed) ?? thumbs.find((item) => item.active);
  const center: FingerRailSlot = {
    id: 'thumb',
    colorVar: `var(--${FINGERS.thumb.colorToken})`,
    homeCode: leftThumb.homeCode,
    targetCode: activeThumb ? activeThumb.targetCode : leftThumb.homeCode,
    homeLegend: leftThumb.homeLegend,
    targetLegend: activeThumb ? activeThumb.targetLegend : leftThumb.homeLegend,
    active: !!activeThumb,
    pressed: thumbs.some((item) => item.pressed),
  };

  return {
    left: LEFT_RAIL_ORDER.map(toSlot),
    center,
    right: RIGHT_RAIL_ORDER.map(toSlot),
  };
}

export function activeFingerGuideTokens(items: readonly FingerGuideItem[]): FingerGuideItem[] {
  return items.filter((item) => item.active);
}
