/** Colour looks, as grading parameters rather than LUT files, so they stay tiny and crisp. */
export interface Look { id: string; name: string; group: string; sat?: number; con?: number; exp?: number; warm?: number; tint?: number; fade?: number; sh?: number[]; hi?: number[]; vig?: number; grain?: number; bw?: number; mul?: number[] }
export const LOOKS: Look[] = [
  { id: 'none', name: 'Original', group: '' },
  { id: 'clean', name: 'Clean', group: 'Natural', con: .14, sat: .08, exp: .04 },
  { id: 'porcelain', name: 'Porcelain', group: 'Natural', exp: .16, con: -.06, sat: -.06, hi: [.02, .01, .015], fade: .05 },
  { id: 'honey', name: 'Honey', group: 'Natural', warm: .2, con: .1, sat: .1, exp: .03, hi: [.03, .015, -.02] },
  { id: 'fresh', name: 'Fresh', group: 'Natural', warm: -.08, sat: .16, con: .08, exp: .08, sh: [-.01, .01, .02] },
  { id: 'teal', name: 'Blockbuster', group: 'Cinema', con: .2, sat: .04, sh: [-.045, .005, .05], hi: [.05, .012, -.045], vig: .22 },
  { id: 'dusk', name: 'Dusk', group: 'Cinema', con: .16, sat: -.06, exp: -.06, sh: [.015, -.01, .06], hi: [.05, .01, -.01], vig: .3 },
  { id: 'gold', name: 'Golden hour', group: 'Cinema', warm: .3, con: .12, sat: .12, exp: .02, sh: [.03, 0, -.01], hi: [.05, .025, -.05], vig: .18 },
  { id: 'noir', name: 'Noir', group: 'Cinema', bw: 1, con: .34, exp: -.02, vig: .34, grain: .22 },
  { id: 'velvet', name: 'Velvet', group: 'Cinema', con: .22, sat: -.14, exp: -.07, sh: [.03, -.01, .02], hi: [.03, .01, -.02], vig: .3 },
  { id: 'kodak', name: 'Film 200', group: 'Film', con: .08, sat: .1, warm: .1, fade: .1, sh: [.01, .012, -.01], hi: [.03, .015, -.03], grain: .2 },
  { id: 'fuji', name: 'Film 400', group: 'Film', con: .1, sat: .05, warm: -.03, fade: .08, sh: [-.015, .022, .012], hi: [.02, .01, .01], grain: .2 },
  { id: 'faded', name: 'Faded', group: 'Film', con: -.1, sat: -.2, fade: .24, warm: .06, sh: [.02, .01, .03], grain: .16 },
  { id: 'attic', name: 'Attic', group: 'Film', con: .05, sat: -.35, warm: .28, fade: .18, sh: [.05, .02, -.02], hi: [.03, .01, -.06], vig: .35, grain: .32 },
  { id: 'silver', name: 'Silver', group: 'Film', bw: 1, con: .08, fade: .1, exp: .05, sh: [.01, .008, 0], hi: [.012, .006, -.008], grain: .2 },
  { id: 'rose', name: 'Rosewater', group: 'Mood', exp: .08, sat: -.05, tint: .1, fade: .08, sh: [.03, -.005, .025], hi: [.03, -.005, .01] },
  { id: 'lilac', name: 'Lilac', group: 'Mood', sat: -.04, tint: .08, warm: -.1, fade: .08, sh: [.02, -.01, .06], hi: [.01, 0, .02] },
  { id: 'ocean', name: 'Ocean', group: 'Mood', warm: -.2, sat: .06, con: .1, sh: [-.03, .015, .05], hi: [0, .015, .015] },
  { id: 'neon', name: 'Neon', group: 'Mood', con: .26, sat: .32, sh: [.04, -.03, .1], hi: [.05, -.01, .05], vig: .26 },
  { id: 'forest', name: 'Forest', group: 'Mood', sat: -.12, con: .12, warm: .04, sh: [-.01, .03, .005], hi: [.03, .02, -.03], vig: .2 },
  { id: 'cream', name: 'Cream', group: 'Natural', exp: .1, con: -.04, sat: -.1, warm: .1, fade: .06, hi: [.03, .02, 0] },
  { id: 'crisp', name: 'Crisp', group: 'Natural', con: .22, sat: .12, exp: .03, sh: [-.01, 0, .01] },
  { id: 'peach', name: 'Peach', group: 'Natural', warm: .12, tint: .06, exp: .08, sat: .04, hi: [.04, .01, 0] },
  { id: 'desert', name: 'Desert', group: 'Cinema', warm: .26, con: .16, sat: -.12, sh: [.04, .015, -.02], hi: [.04, .02, -.05], vig: .2 },
  { id: 'midnight', name: 'Midnight', group: 'Cinema', exp: -.16, con: .2, warm: -.22, sat: -.1, sh: [-.02, .005, .07], hi: [0, .01, .03], vig: .36 },
  { id: 'opera', name: 'Opera', group: 'Cinema', con: .24, sat: .1, sh: [.05, -.02, .01], hi: [.04, .02, -.02], vig: .3 },
  { id: 'eighties', name: 'Eighties', group: 'Film', con: .06, sat: .14, tint: .05, fade: .16, sh: [.05, -.01, .05], hi: [.03, .02, -.03], grain: .26 },
  { id: 'matte', name: 'Matte', group: 'Film', con: .02, sat: -.14, fade: .3, sh: [.01, .015, .025], hi: [.015, .01, -.005] },
  { id: 'mint', name: 'Mint', group: 'Mood', sat: -.08, tint: -.1, exp: .08, fade: .08, sh: [-.01, .025, .015], hi: [.01, .025, .01] },
  { id: 'candy', name: 'Candy', group: 'Mood', sat: .3, exp: .08, tint: .07, con: .06, hi: [.03, 0, .025] },
];
export const look = (id: string) => LOOKS.find(l => l.id === id) || LOOKS[0];

export const FX: { id: string; name: string }[] = [
  { id: 'none', name: 'None' }, { id: 'leak', name: 'Light leak' }, { id: 'dreamy', name: 'Dreamy glow' }, { id: 'rays', name: 'Sun rays' }, { id: 'dust', name: 'Golden dust' },
  { id: 'bokeh', name: 'Bokeh' }, { id: 'petals', name: 'Petals' }, { id: 'snow', name: 'Snow' }, { id: 'film', name: 'Old film' }, { id: 'vhs', name: 'Camcorder' }, { id: 'prism', name: 'Prism' }, { id: 'pulse', name: 'Pulse' }, { id: 'handheld', name: 'Handheld' },
  { id: 'rain', name: 'Rain' }, { id: 'confetti', name: 'Confetti' }, { id: 'hearts', name: 'Hearts' }, { id: 'fireflies', name: 'Fireflies' }, { id: 'mirror', name: 'Mirror' }, { id: 'rush', name: 'Speed blur' }, { id: 'duotone', name: 'Duotone' },
];
export const TRANS_GROUPS = ['Elegant', 'Soft', 'Light', 'Camera', 'Move', 'Shape', 'Play'];
export const TRANS: { id: string; name: string; group: string }[] = [
  { id: 'none', name: 'Cut', group: '' },
  { id: 'silk', name: 'Silk', group: 'Elegant' }, { id: 'breath', name: 'Breath', group: 'Elegant' }, { id: 'drift', name: 'Drift', group: 'Elegant' }, { id: 'rise', name: 'Rise', group: 'Elegant' }, { id: 'dusk', name: 'Dusk', group: 'Elegant' }, { id: 'dawn', name: 'Dawn', group: 'Elegant' }, { id: 'mist', name: 'Mist', group: 'Elegant' }, { id: 'feather', name: 'Feather', group: 'Elegant' }, { id: 'shade', name: 'Soft sweep', group: 'Elegant' }, { id: 'tone', name: 'Through grey', group: 'Elegant' },
  { id: 'dissolve', name: 'Dissolve', group: 'Soft' }, { id: 'blur', name: 'Blur', group: 'Soft' }, { id: 'glow', name: 'Glow', group: 'Soft' }, { id: 'dream', name: 'Dream', group: 'Soft' }, { id: 'veil', name: 'Veil', group: 'Soft' }, { id: 'black', name: 'Fade to black', group: 'Soft' }, { id: 'white', name: 'Fade to white', group: 'Soft' }, { id: 'ink', name: 'Ink', group: 'Soft' },
  { id: 'leak', name: 'Light leak', group: 'Light' }, { id: 'flash', name: 'Flash', group: 'Light' }, { id: 'sunflare', name: 'Sun flare', group: 'Light' }, { id: 'sweep', name: 'Light sweep', group: 'Light' }, { id: 'sparkle', name: 'Mosaic', group: 'Light' }, { id: 'prism', name: 'Prism', group: 'Light' }, { id: 'burn', name: 'Film burn', group: 'Light' },
  { id: 'zoom', name: 'Zoom through', group: 'Camera' }, { id: 'zoomout', name: 'Pull back', group: 'Camera' }, { id: 'whip', name: 'Whip left', group: 'Camera' }, { id: 'whipright', name: 'Whip right', group: 'Camera' }, { id: 'whipup', name: 'Whip up', group: 'Camera' }, { id: 'whipdown', name: 'Whip down', group: 'Camera' }, { id: 'spin', name: 'Spin', group: 'Camera' }, { id: 'dolly', name: 'Fisheye', group: 'Camera' }, { id: 'shake', name: 'Shake', group: 'Camera' }, { id: 'roll', name: 'Film roll', group: 'Camera' },
  { id: 'push', name: 'Push left', group: 'Move' }, { id: 'pushright', name: 'Push right', group: 'Move' }, { id: 'pushup', name: 'Push up', group: 'Move' }, { id: 'pushdown', name: 'Push down', group: 'Move' }, { id: 'cover', name: 'Cover', group: 'Move' }, { id: 'carousel', name: 'Carousel', group: 'Move' }, { id: 'doors', name: 'Doors', group: 'Move' }, { id: 'stripes', name: 'Ribbons', group: 'Move' }, { id: 'cube', name: 'Cube', group: 'Move' }, { id: 'flip', name: 'Flip', group: 'Move' }, { id: 'page', name: 'Page turn', group: 'Move' },
  { id: 'wipe', name: 'Soft wipe', group: 'Shape' }, { id: 'iris', name: 'Circle', group: 'Shape' }, { id: 'heart', name: 'Heart', group: 'Shape' }, { id: 'star', name: 'Star', group: 'Shape' }, { id: 'diamond', name: 'Diamond', group: 'Shape' }, { id: 'clock', name: 'Clock', group: 'Shape' }, { id: 'honey', name: 'Honeycomb', group: 'Shape' }, { id: 'blinds', name: 'Blinds', group: 'Shape' }, { id: 'brush', name: 'Brush', group: 'Shape' },
  { id: 'ripple', name: 'Ripple', group: 'Play' }, { id: 'swirl', name: 'Swirl', group: 'Play' }, { id: 'kaleido', name: 'Kaleidoscope', group: 'Play' }, { id: 'melt', name: 'Melt', group: 'Play' }, { id: 'pixel', name: 'Pixels', group: 'Play' }, { id: 'glitch', name: 'Glitch', group: 'Play' }, { id: 'static', name: 'TV static', group: 'Play' },
];
/** The number each transition has in the shader. Only ever add to the end. */
export const TRANS_ORDER = 'none dissolve blur black white glow leak burn ink flash zoom zoomout whip whipup spin push pushup cover wipe iris heart ripple glitch blinds dream veil sunflare prism sparkle sweep roll whipdown whipright dolly pushdown pushright carousel cube flip doors page diamond star clock stripes honey brush pixel kaleido swirl melt shake static silk breath drift rise dusk dawn mist feather shade tone'.split(' ');
export const transLength = (id: string, was: number) => ({ flash: .45, glitch: .5, shake: .5, static: .55, whip: .5, whipright: .5, whipup: .5, whipdown: .5, page: 1, cube: .9, flip: .9, brush: 1, honey: 1, melt: 1, sunflare: 1, sparkle: 1, silk: .9, breath: 1, drift: 1, rise: 1, dusk: 1.1, dawn: 1.1, mist: 1.1, feather: 1, shade: 1.1, tone: 1.1 } as Record<string, number>)[id] ?? was;
