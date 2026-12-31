/** The stickers the app offers, by occasion. All are quiet drawings and thin lettering of our own ("art:s-" in soft.ts, "say:s" in engine/art.ts). Regular emoji have a page of their own. */
const A = (s: string) => s.split(' ').map(k => 'art:s-' + k), W = (s: string) => s.split(' ').map(k => 'say:s' + k);
export const SETS: { id: string; name: string; art: string[] }[] = [
  { id: 'soft', name: 'Simple', art: [...W('mem memar mom beaut happy alh'), ...A('spark sparks heart hearti heartline star stars3 dots moon butterfly butterfly2 bow bowi pearls swirl under ring arch cloud sun')] },
  { id: 'new', name: 'New Year', art: [...W('year hello hny hny2 nyar wish more'), ...A('firework sparks spark clock stars3 dots confetti star bow')] },
  { id: 'ramadan', name: 'Ramadan', art: [...W('rk rkar rkar2 mub mubar iftar ghabqa gerg alh'), ...A('moon moonline moonstar lantern lantern2 lanterns garland mosque mosque2 window star8 beads dates finjan palm')] },
  { id: 'eid', name: 'Eid', art: [...W('em em2 emar emar2 asak tq'), ...A('moonstar moon garland star8 mosque2 window gift letter finjan bow jasmine palm')] },
  { id: 'birthday', name: 'Birthday', art: [...W('hbd hbd2 hbdar hbdar2 hbdar3'), ...A('cake candle balloon balloons gift bunting confetti bow'), ...W('n1 n2 n3 n4 n5 n6 n7 n8 n9 n0')] },
  { id: 'love', name: 'Love', art: [...W('love lovear mine minear life ever us'), ...A('heart hearti heartline hearts hearts2 wing infinity letter rose dove')] },
  { id: 'wedding', name: 'Wedding', art: [...W('mab mr do ann'), ...A('rings dove roses wreathf wreath laurel branch hearts2 bowi pearls arch')] },
  { id: 'baby', name: 'Baby', art: [...W('baby babyar babyg first masha'), ...A('bear bunny feet dummy cloud rainbow balloon stars3 bow butterfly')] },
  { id: 'flowers', name: 'Flowers', art: A('rose roses tulip daisy blossom jasmine lavender poppy wreathf wreath sprig euca branch palm leaf butterfly butterfly2') },
  { id: 'nature', name: 'Nature', art: [...W('beaut'), ...A('sun sunrise moon cloud rainbow mountain wave shell leaf sprig euca dove butterfly flake')] },
  { id: 'family', name: 'Family', art: [...W('fam famar mum mumar dadar home'), ...A('house hearts cup letter wreath roses heartline')] },
  { id: 'travel', name: 'Travel', art: [...W('trip hol mom'), ...A('plane route pin camera mountain wave shell sunrise palm sun')] },
  { id: 'grad', name: 'Well done', art: [...W('grad proud mab masha'), ...A('cap laurel medal sparks star confetti roses')] },
  { id: 'winter', name: 'Winter', art: [...W('wint cosy'), ...A('flake flakes cup cloud mountain moonline sprig')] },
];
