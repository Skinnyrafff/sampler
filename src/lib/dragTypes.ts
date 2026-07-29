export const DRAG_TYPE_REGION = 'region';
export const DRAG_TYPE_PAD = 'pad';
export const DRAG_TYPE_TIMELINE_BLOCK = 'timeline-block';

export interface RegionDragData {
  type: typeof DRAG_TYPE_REGION;
  regionId: string;
}

export interface PadDragData {
  type: typeof DRAG_TYPE_PAD;
  padIndex: number;
}

export interface TimelineBlockDragData {
  type: typeof DRAG_TYPE_TIMELINE_BLOCK;
  blockId: string;
}

export interface PadDropData {
  index: number;
}

export interface TrackDropData {
  trackIndex: number;
}
