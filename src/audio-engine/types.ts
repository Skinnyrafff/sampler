export interface AudioRegionRef {
  id: string;
  startSample: number;
  endSample: number;
}

export interface TriggerOptions {
  gain?: number;
  loop?: boolean;
}

export interface ActiveVoice {
  stop: (fadeOutSeconds?: number) => void;
}
