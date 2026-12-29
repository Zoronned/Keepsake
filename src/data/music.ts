import type { Beats } from '../model';
export interface Song { id: string; name: string; mood: string; tone: [string, string]; dur: number; beats: Beats }
const s = (id: string, name: string, mood: string, tone: [string, string], dur: number, bpm: number, meter: number, bars: number, outro: number, sections: [number, number, number][]): Song => ({ id, name, mood, tone, dur, beats: { bpm, first: 0, meter, bars, outro, sections } });
export const SONGS: Song[] = [
  s('first-light', 'First Light', 'Tender piano and strings', ['#6b4a68', '#e9a59a'], 168.2, 76, 4, 52, 48, [[0, 8, .25], [8, 8, .4], [16, 8, .6], [24, 8, .6], [32, 8, .95], [40, 8, .8], [48, 4, .2]]),
  s('golden-hour', 'Golden Hour', 'Warm acoustic guitar', ['#8a4b2d', '#f5bf74'], 148, 100, 4, 60, 56, [[0, 8, .3], [8, 8, .5], [16, 8, .8], [24, 4, .5], [28, 12, .7], [40, 16, 1], [56, 4, .2]]),
  s('grand-day', 'Grand Day', 'Orchestra that builds', ['#1f2f52', '#d9a35c'], 152.6, 84, 4, 52, 48, [[0, 8, .2], [8, 8, .4], [16, 8, .65], [24, 8, .65], [32, 8, .9], [40, 8, 1], [48, 4, .25]]),
  s('little-steps', 'Little Steps', 'Playful plucks and marimba', ['#2f6a63', '#f3d27a'], 140, 120, 4, 68, 64, [[0, 8, .35], [8, 8, .55], [16, 8, .8], [24, 8, .6], [32, 8, .8], [40, 24, 1], [64, 4, .3]]),
  s('city-lights', 'City Lights', 'Modern and bright', ['#3a2a78', '#ff8fa3'], 149.7, 112, 4, 68, 64, [[0, 8, .3], [8, 8, .5], [16, 16, .8], [32, 8, .5], [40, 24, 1], [64, 4, .2]]),
  s('old-film', 'Old Film', 'A nostalgic waltz', ['#4a3a30', '#d8b98f'], 130.7, 108, 3, 76, 72, [[0, 8, .3], [8, 8, .45], [16, 16, .7], [32, 8, .5], [40, 32, .95], [72, 4, .2]]),
];
