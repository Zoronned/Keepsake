import type { Free, Node, PhotoDoc, TextItem } from '../model';
/* Layouts are written as lines. V and H are a line down and a line across; the numbers say where it starts and ends. */
const V = (a: number, x: Node, y: Node, b = a): Node => ({ d: 'v', a, b, x, y }), H = (a: number, x: Node, y: Node, b = a): Node => ({ d: 'h', a, b, x, y });
export const row = (n: number, f: (i: number) => Node = () => 0, d: 'v' | 'h' = 'v', i = 0): Node => n - i <= 1 ? f(i) : { d, a: 1 / (n - i), b: 1 / (n - i), x: f(i), y: row(n, f, d, i + 1) };
const col = (n: number, f?: (i: number) => Node) => row(n, f, 'h');
export const count = (n: Node): number => n ? count(n.x) + count(n.y) : 1;
export const LAYOUTS: { id: string; n: number; root: Node }[] = ([
  ['one', 0], ['v2', V(.5, 0, 0)], ['h2', H(.5, 0, 0)], ['h2a', H(.64, 0, 0)], ['v2a', V(.36, 0, 0)], ['s2', V(.62, 0, 0, .38)], ['s2h', H(.6, 0, 0, .4)],
  ['top', H(.6, 0, V(.5, 0, 0))], ['bottom', H(.4, V(.5, 0, 0), 0)], ['left', V(.6, 0, H(.5, 0, 0))], ['right', V(.4, H(.5, 0, 0), 0)], ['v3', row(3)], ['h3', col(3)], ['s3', V(.4, 0, V(.46, 0, 0, .38), .3)], ['s3h', H(.38, 0, H(.42, 0, 0, .55), .28)],
  ['g4', H(.5, V(.5, 0, 0), V(.5, 0, 0))], ['top4', H(.64, 0, row(3))], ['left4', V(.64, 0, col(3))], ['wind4', H(.58, V(.4, 0, 0), V(.6, 0, 0))], ['h4', col(4)], ['v4', row(4)], ['mid4', H(.27, 0, H(.63, V(.5, 0, 0), 0))], ['s4', H(.52, V(.56, 0, 0, .44), V(.56, 0, 0, .44), .48)],
  ['five', H(.55, V(.5, 0, 0), row(3))], ['five2', V(.5, H(.5, 0, 0), col(3))], ['cross5', V(.3, H(.5, 0, 0), V(.572, 0, H(.5, 0, 0)))], ['big5', H(.6, 0, row(4))], ['big5b', V(.6, H(.6, 0, 0), col(3))],
  ['g6', col(3, () => V(.5, 0, 0))], ['g6b', H(.5, row(3), row(3))], ['big6', H(.667, V(.667, 0, H(.5, 0, 0)), row(3))], ['band6', H(.3, row(3), H(.571, 0, V(.5, 0, 0)))], ['wind6', V(.5, H(.38, 0, H(.5, 0, 0)), H(.31, 0, H(.45, 0, 0)))],
  ['seven', H(.33, row(3), H(.5, 0, row(3)))], ['eight', col(4, () => V(.5, 0, 0))], ['mid8', H(.25, row(3), H(.667, V(.333, 0, 0), row(3)))], ['g9', col(3, () => row(3))], ['hero9', V(.6, H(.6, 0, V(.5, 0, 0)), H(.2, 0, H(.25, 0, H(.333, 0, H(.5, 0, 0)))))],
] as [string, Node][]).map(([id, root]) => ({ id, root, n: count(root) }));
export const layoutFor = (id: string) => LAYOUTS.find(l => l.id === id) || LAYOUTS[0];
export const SHAPES: [number, string, string][] = [[1, 'Square', '1:1'], [.8, 'Portrait', '4:5'], [.75, 'Tall', '3:4'], [9 / 16, 'Story', '9:16'], [4 / 3, 'Classic', '4:3'], [1.5, 'Print', '3:2'], [16 / 9, 'Wide', '16:9'], [2 / 3, 'Poster', '2:3']];

type T = Partial<TextItem>; interface Item { text?: T; stamp?: string; sticker?: string; x: number; y: number; scale?: number; rot?: number }
export interface Template { id: string; name: string; group: 'Clean' | 'Story' | 'Memories' | 'Magazine' | 'Celebrate' | 'Travel'; r: number; root?: Node; lay?: string; free?: Free[]; doc?: Partial<PhotoDoc>; items?: Item[] }
const P = '"', w = (text: string, x: number, y: number, size: number, o: T = {}, rot = 0): Item => ({ x, y, rot, text: { text, size, look: 'plain', sub: '', ...o } }); void P;
const paper = { k: 'color' as const, c: '#f7f1ea' }, ink = '#2a1f30', white = { k: 'color' as const, c: '#ffffff' };
const pr = (x: number, y: number, ww: number, h: number, r = 0, print = true): Free => ({ x, y, w: ww, h, r, print });
/** Finished designs. Every word is a placeholder, and nothing is fixed: photos, lines, words and colours can all be changed. */
export const TEMPLATES: Template[] = [
  { id: 'white', name: 'White border', group: 'Clean', r: .8, doc: { edge: .06, bg: white } },
  { id: 'hero', name: 'One and two', group: 'Clean', r: .8, lay: 'top', doc: { gap: .018, edge: .035, bg: white } },
  { id: 'quad', name: 'Four squares', group: 'Clean', r: 1, lay: 'g4', doc: { gap: .02, edge: .035, bg: white } },
  { id: 'soft', name: 'Soft corners', group: 'Clean', r: .8, lay: 'wind4', doc: { gap: .022, edge: .045, round: .05, bg: { k: 'grad', c: '#ffe3d6', c2: '#f3c4d4' } } },
  { id: 'night', name: 'Dark gallery', group: 'Clean', r: .8, lay: 'left', doc: { gap: .012, edge: .05, bg: { k: 'color', c: '#17131c' } } },
  { id: 'arch', name: 'Arches', group: 'Clean', r: .8, lay: 'v2', doc: { gap: .05, edge: .08, mask: 'arch', bg: { k: 'color', c: '#e9ddd0' } } },
  { id: 'polaroid', name: 'Instant photo', group: 'Memories', r: .84, doc: { edge: 0, box: [.06, .05, .06, .2], bg: { k: 'color', c: '#fdfbf6' } }, items: [w('Write something', .5, .9, .085, { font: 'Caveat', color: ink })] },
  { id: 'scrap', name: 'Three prints', group: 'Memories', r: .8, free: [pr(.33, .28, .5, .4, -7), pr(.68, .5, .5, .4, 6), pr(.34, .73, .48, .38, -3)], doc: { bg: { k: 'color', c: '#d9c7b4' } }, items: [w('good days', .74, .86, .12, { font: 'Great Vibes', color: '#5b3a30' }, -6)] },
  { id: 'scrap4', name: 'Table of prints', group: 'Memories', r: 1, free: [pr(.28, .29, .42, .42, -8), pr(.71, .27, .4, .4, 5), pr(.3, .72, .4, .4, 4), pr(.72, .71, .43, .43, -5)], doc: { bg: { k: 'grad', c: '#8b6f63', c2: '#4d3a3a' } } },
  { id: 'strip4', name: 'Photo booth', group: 'Memories', r: .5, lay: 'h4', doc: { gap: .035, edge: .06, box: [0, 0, 0, .1], bg: white }, items: [w('the two of us', .5, .938, .115, { font: 'Caveat', color: ink })] },
  { id: 'film', name: 'Film strip', group: 'Memories', r: .62, lay: 'h3', doc: { gap: .03, edge: 0, box: [.13, .02, .13, .02], round: .02, line: 'film', bg: { k: 'color', c: '#15110f' } } },
  { id: 'month', name: 'Month in photos', group: 'Memories', r: .8, lay: 'g9', doc: { gap: .012, edge: 0, box: [.05, .2, .05, .05], bg: paper }, items: [w('December', .5, .1, .1, { font: 'Bodoni Moda', color: ink, sub: 'in nine photos', }) ] },
  { id: 'cover', name: 'Cover', group: 'Magazine', r: .75, doc: { bg: white }, items: [w('MOMENT', .5, .1, .2, { font: 'Bodoni Moda', color: '#ffffff', caps: true, look: 'shadow' }), w('The good days issue', .08, .84, .07, { font: 'Playfair Display', align: 'left', look: 'shadow', sub: 'Small stories, kept close' })] },
  { id: 'edit', name: 'Editorial', group: 'Magazine', r: .8, lay: 'v2a', doc: { gap: .02, edge: 0, box: [.07, .07, .07, .26], bg: paper }, items: [w('Slow mornings', .07, .845, .1, { font: 'Bodoni Moda', color: ink, align: 'left', sub: 'A page from our days' })] },
  { id: 'poster', name: 'Poster', group: 'Magazine', r: 2 / 3, doc: { box: [.07, .05, .07, .27], edge: 0, bg: { k: 'color', c: '#e0566f' } }, items: [w('SUMMER', .5, .83, .3, { font: 'Anton', color: '#fff4ea', caps: true }), w('every single day', .5, .94, .055, { font: 'Josefin Sans', color: '#fff4ea', spacing: .2 })] },
  { id: 'quote', name: 'Words beside', group: 'Magazine', r: 1, doc: { box: [.05, .05, .5, .05], edge: 0, bg: { k: 'color', c: '#c5ddd7' } }, items: [w('small\nthings,\nbig love', .75, .5, .105, { font: 'Playfair Display', color: '#24423c' })] },
  { id: 'story1', name: 'Day in a story', group: 'Story', r: 9 / 16, lay: 'h3', doc: { gap: .02, edge: 0, bg: white }, items: [{ stamp: 'all', x: .34, y: .87, scale: .95 }] },
  { id: 'story2', name: 'Blurred story', group: 'Story', r: 9 / 16, doc: { box: [.08, .16, .08, .2], edge: 0, round: .05, bg: { k: 'blur', c: '#222222' } }, items: [w('today', .5, .88, .17, { font: 'Great Vibes', look: 'shadow' })] },
  { id: 'story3', name: 'Slanted story', group: 'Story', r: 9 / 16, lay: 's3h', doc: { gap: .02, edge: 0, bg: white } },
  { id: 'story4', name: 'Arch story', group: 'Story', r: 9 / 16, doc: { box: [.1, .1, .1, .24], edge: 0, mask: 'arch', bg: { k: 'color', c: '#f0d9d2' } }, items: [w('A little note', .5, .86, .13, { font: 'Playfair Display', color: '#6d3a3a', sub: 'write here' })] },
  { id: 'heart', name: 'With love', group: 'Celebrate', r: 1, doc: { box: [.1, .06, .1, .2], edge: 0, mask: 'heart', bg: { k: 'grad', c: '#ffd9d9', c2: '#f19aa8' } }, items: [w('with love', .5, .885, .15, { font: 'Great Vibes', color: '#8f2f45' })] },
  { id: 'bday', name: 'Birthday', group: 'Celebrate', r: .8, lay: 'top', doc: { gap: .025, edge: 0, box: [.06, .22, .06, .05], round: .04, bg: { k: 'grad', c: '#ffe9a8', c2: '#ffb8a3' } }, items: [w('Happy birthday', .5, .115, .125, { font: 'Great Vibes', color: '#8a3b2a' }), { sticker: '🎈', x: .1, y: .16, scale: .75, rot: -10 }, { sticker: '🎂', x: .9, y: .16, scale: .7, rot: 8 }] },
  { id: 'eid', name: 'عيد مبارك', group: 'Celebrate', r: .8, doc: { box: [.12, .08, .12, .26], edge: 0, mask: 'arch', bg: { k: 'grad', c: '#143c3a', c2: '#0c2424' } }, items: [w('عيد مبارك', .5, .85, .17, { font: 'Aref Ruqaa', color: '#f0d28c' }), { sticker: '🌙', x: .14, y: .13, scale: .7 }] },
  { id: 'newyear', name: 'New year', group: 'Celebrate', r: .8, lay: 'g4', doc: { gap: .015, edge: 0, box: [.06, .06, .06, .24], bg: { k: 'grad', c: '#191430', c2: '#3a2350' } }, items: [w('Our year', .5, .865, .13, { font: 'Bodoni Moda', color: '#ffe3b0', sub: 'and all that comes next' }), { sticker: '✨', x: .1, y: .86, scale: .6 }, { sticker: '✨', x: .9, y: .86, scale: .6 }] },
  { id: 'baby', name: 'Little one', group: 'Celebrate', r: 1, lay: 'left', doc: { gap: .03, edge: 0, box: [.05, .05, .05, .2], round: .08, bg: { k: 'color', c: '#d7e6f3' } }, items: [w('little moments', .5, .895, .11, { font: 'Caveat', color: '#3e5a78' })] },
  { id: 'post', name: 'Postcard', group: 'Travel', r: 1.5, lay: 'v2a', doc: { gap: .02, edge: .05, bg: { k: 'color', c: '#fdf8ee' } }, items: [{ stamp: 'mark', x: .86, y: .23, scale: .85 }, { stamp: 'script', x: .19, y: .8, scale: .7 }] },
  { id: 'trip', name: 'Trip', group: 'Travel', r: .8, lay: 'top4', doc: { gap: .014, edge: 0, bg: white }, items: [{ stamp: 'line', x: .3, y: .08, scale: .62 }, { stamp: 'temp', x: .85, y: .08, scale: .7 }] },
  { id: 'map', name: 'Been here', group: 'Travel', r: 9 / 16, doc: { bg: white }, items: [{ stamp: 'sky', x: .32, y: .1, scale: .95 }, { stamp: 'strip', x: .5, y: .93, scale: .85 }] },
];
export const GROUPS = ['Clean', 'Memories', 'Story', 'Magazine', 'Celebrate', 'Travel'] as const;
