import type { Beats } from '../model';
export interface Song { id: string; name: string; mood: string; tone: [string, string]; dur: number; beats: Beats; calm?: boolean }
const s = (id: string, name: string, mood: string, tone: [string, string], dur: number, bpm: number, meter: number, bars: number, outro: number, sections: [number, number, number][], calm = false): Song => ({ id, name, mood, tone, dur, beats: { bpm, first: 0, meter, bars, outro, sections }, calm });
export const SONGS: Song[] = [
  s('first-light', 'First Light', 'Tender piano and strings', ['#6b4a68', '#e9a59a'], 168.2, 76, 4, 52, 48, [[0, 8, .25], [8, 8, .4], [16, 8, .6], [24, 8, .6], [32, 8, .95], [40, 8, .8], [48, 4, .2]]),
  s('golden-hour', 'Golden Hour', 'Warm acoustic guitar', ['#8a4b2d', '#f5bf74'], 148, 100, 4, 60, 56, [[0, 8, .3], [8, 8, .5], [16, 8, .8], [24, 4, .5], [28, 12, .7], [40, 16, 1], [56, 4, .2]]),
  s('grand-day', 'Grand Day', 'Orchestra that builds', ['#1f2f52', '#d9a35c'], 152.6, 84, 4, 52, 48, [[0, 8, .2], [8, 8, .4], [16, 8, .65], [24, 8, .65], [32, 8, .9], [40, 8, 1], [48, 4, .25]]),
  s('little-steps', 'Little Steps', 'Playful plucks and marimba', ['#2f6a63', '#f3d27a'], 140, 120, 4, 68, 64, [[0, 8, .35], [8, 8, .55], [16, 8, .8], [24, 8, .6], [32, 8, .8], [40, 24, 1], [64, 4, .3]]),
  s('city-lights', 'City Lights', 'Modern and bright', ['#3a2a78', '#ff8fa3'], 149.7, 112, 4, 68, 64, [[0, 8, .3], [8, 8, .5], [16, 16, .8], [32, 8, .5], [40, 24, 1], [64, 4, .2]]),
  s('old-film', 'Old Film', 'A nostalgic waltz', ['#4a3a30', '#d8b98f'], 130.7, 108, 3, 76, 72, [[0, 8, .3], [8, 8, .45], [16, 16, .7], [32, 8, .5], [40, 32, .95], [72, 4, .2]]),
  // Calm and elegant, made with tools/make_calm.py
  s('still-water', 'Still Water', 'Soft piano, quiet and close', ['#2f4a5e', '#a9c8cf'], 135.4, 66, 4, 36, 32, [[0, 8, .18], [8, 8, .32], [16, 8, .52], [24, 8, .42], [32, 4, .18]], true),
  s('evening-tide', 'Evening Tide', 'Slow piano and cello', ['#2b3358', '#d99a86'], 148.5, 60, 4, 36, 32, [[0, 8, .18], [8, 8, .32], [16, 8, .52], [24, 8, .42], [32, 4, .18]], true),
  s('moonlit', 'Moonlit', 'Harp and cello, a little wistful', ['#23284a', '#9aa6d6'], 143.6, 88, 3, 68, 64, [[0, 8, .18], [8, 8, .32], [16, 8, .32], [24, 8, .42], [32, 8, .52], [40, 8, .42], [48, 8, .52], [56, 8, .42], [64, 4, .18]], true),
  s('quiet-garden', 'Quiet Garden', 'Nylon guitar and flute', ['#3c5a42', '#d9d39a'], 160.5, 80, 4, 52, 48, [[0, 8, .18], [8, 8, .32], [16, 8, .42], [24, 8, .42], [32, 8, .52], [40, 8, .32], [48, 4, .18]], true),
  s('morning-letters', 'Morning Letters', 'Elegant strings', ['#6a4a3f', '#ecd0b0'], 132.0, 96, 3, 68, 64, [[0, 8, .18], [8, 8, .32], [16, 8, .32], [24, 8, .42], [32, 8, .42], [40, 8, .32], [48, 8, .52], [56, 8, .42], [64, 4, .18]], true),
  s('soft-focus', 'Soft Focus', 'Warm, floating and modern', ['#57466e', '#e6b8c4'], 151.2, 72, 4, 44, 40, [[0, 8, .18], [8, 8, .32], [16, 8, .42], [24, 8, .32], [32, 8, .52], [40, 4, .18]], true),
  s('lantern', 'Paper Lantern', 'A music box lullaby', ['#5b3d52', '#f2c98f'], 115.9, 84, 3, 52, 48, [[0, 8, .18], [8, 8, .32], [16, 8, .42], [24, 8, .32], [32, 8, .52], [40, 8, .42], [48, 4, .18]], true),
  s('slow-dance', 'Slow Dance', 'Late evening clarinet and piano', ['#3b2a3a', '#c98d6b'], 143.4, 76, 4, 44, 40, [[0, 8, .18], [8, 8, .32], [16, 8, .52], [24, 8, .42], [32, 8, .32], [40, 4, .18]], true),
];
