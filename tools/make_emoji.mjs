// Writes src/data/emoji.json: every regular emoji in the order of a phone's keyboard. The app holds only this list; the pictures are those of the device.
// Get the list with `npm pack unicode-emoji-json`, unpack it, then: node tools/make_emoji.mjs <path to data-by-group.json>
import { readFileSync, writeFileSync } from 'node:fs';
const G = JSON.parse(readFileSync(process.argv[2], 'utf8')), list = Array.isArray(G) ? G : Object.entries(G).map(([slug, x]) => ({ slug, name: slug, emojis: x.emojis || x }));
const T = [['smile', 'Smileys', /smileys/i], ['people', 'People', /people/i], ['nature', 'Nature', /animals/i], ['food', 'Food', /food/i], ['play', 'Activity', /activities/i], ['travel', 'Travel', /travel/i], ['objects', 'Objects', /objects/i], ['symbols', 'Symbols', /symbols/i], ['flags', 'Flags', /flags/i]];
// "+" after an emoji: it comes in skin tones. "?" after it: newer than 2021, so an older phone may not have it.
writeFileSync(new URL('../src/data/emoji.json', import.meta.url), JSON.stringify(T.map(([id, name, re]) => ({ id, name, all: list.find(g => re.test(g.name)).emojis.map(e => e.emoji + (e.skin_tone_support ? '+' : '') + (+e.emoji_version >= 14 ? '?' : '')).join(' ') }))));
