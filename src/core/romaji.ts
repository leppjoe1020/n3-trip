// 假名轉羅馬字（平文式，長音加橫線）。助詞は、へ、を 依發音寫成 wa、e、o。

const BASE: Record<string, string> = Object.fromEntries(
  ('あa いi うu えe おo かka きki くku けke こko さsa しshi すsu せse そso たta ちchi つtsu てte とto ' +
    'なna にni ぬnu ねne のno はha ひhi ふfu へhe ほho まma みmi むmu めme もmo やya ゆyu よyo ' +
    'らra りri るru れre ろro わwa ゐi ゑe をo んn がga ぎgi ぐgu げge ごgo ざza じji ずzu ぜze ぞzo ' +
    'だda ぢji づzu でde どdo ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo ゔvu ' +
    'きゃkya きゅkyu きょkyo しゃsha しゅshu しょsho ちゃcha ちゅchu ちょcho にゃnya にゅnyu にょnyo ' +
    'ひゃhya ひゅhyu ひょhyo みゃmya みゅmyu みょmyo りゃrya りゅryu りょryo ぎゃgya ぎゅgyu ぎょgyo ' +
    'じゃja じゅju じょjo びゃbya びゅbyu びょbyo ぴゃpya ぴゅpyu ぴょpyo ' +
    'ふぁfa ふぃfi ふぇfe ふぉfo てぃti でぃdi でゅdyu とぅtu どぅdu しぇshe じぇje ちぇche うぃwi うぇwe うぉwo ' +
    'つぁtsa つぇtse つぉtso ゔぁva ゔぃvi ゔぇve ゔぉvo ぁa ぃi ぅu ぇe ぉo ゃya ゅyu ょyo ' +
    '\u0001wa \u0002e')
    .split(' ')
    .map(s => [s.replace(/[a-z]+$/, ''), s.match(/[a-z]+$/)![0]]),
);
const MARK: Record<string, string> = { '、': ',', '。': '.', '？': '?', '！': '!', '…': '…', '「': '“', '」': '”', '（': '(', '）': ')', '　': ' ' };
const MACRON: Record<string, string> = { a: 'ā', i: 'ī', u: 'ū', e: 'ē', o: 'ō' };
const hira = (s: string) => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));

/**
 * 傳入一個詞塊的片段（漢字讀音與純假名分開），因為：
 *  - 助詞只會出現在純假名
 *  - 長音不能跨過漢字和送假名的界線：迷[まよ]う 是 mayou，不是 mayō
 */
export function toRomaji(segs: { kana: string; plain: boolean }[]): string {
  const ch = segs.flatMap((s, seg) => [...hira(s.kana)].map(c => ({ c, plain: s.plain, seg })));
  let end = ch.length - 1;
  while (end >= 0 && !/[ぁ-ゖー]/.test(ch[end].c)) end--;
  const laugh = ch.slice(0, end + 1).every(x => x.c === 'は' && x.plain); // ははは 是笑聲，母[はは]は 的は 還是助詞
  ch.forEach((x, i) => {
    if (!x.plain || i === 0 || laugh) return;
    const prev = ch[i - 1].c, next = ch[i + 1]?.c ?? '';
    if (x.c === 'は' && (i === end || (/[でにてとの]/.test(prev) && /[いあなだ、]/.test(next)))) x.c = '\u0001';
    if (x.c === 'へ' && i === end) x.c = '\u0002';
  });

  let out = '';
  let lastSeg = -1;
  for (let i = 0; i < ch.length; i++) {
    const { c, seg } = ch[i];
    if (c === 'っ') {
      const nx = BASE[(ch[i + 1]?.c ?? '') + (ch[i + 2]?.c ?? '')] ?? BASE[ch[i + 1]?.c ?? ''];
      out += !nx || /^[aiueo]/.test(nx) ? "'" : nx.startsWith('ch') ? 't' : nx[0];
      lastSeg = seg;
      continue;
    }
    if (c === 'ー') {
      out = out.replace(/[aiueo]$/, v => MACRON[v]);
      lastSeg = seg;
      continue;
    }
    const nx = ch[i + 1]?.c;
    const two = nx === undefined ? undefined : BASE[c + nx]; // 詞尾沒有下一個字，不能拿來湊拗音
    const syl = two ?? BASE[c];
    if (syl === undefined) {
      out += MARK[c] ?? c;
      lastSeg = -1;
      continue;
    }
    const tail = out.at(-1) ?? '';
    const merges = lastSeg === seg && ((c === 'う' && /[ou]/.test(tail)) || (c === 'お' && tail === 'o') || (c === 'あ' && tail === 'a') || (c === 'え' && tail === 'e'));
    if (merges && !two) out = out.slice(0, -1) + MACRON[tail];
    else {
      if (tail === 'n' && ch[i - 1]?.c === 'ん' && /^[aiueoy]/.test(syl)) out += "'";
      out += syl;
    }
    if (two) i++;
    lastSeg = c < '\u0003' ? -1 : seg; // 助詞後面不併長音：では＋あり 是 de wa ari
  }
  return space(out, segs);
}

const NOUNISH = /([ァ-ヶー]|ここ|そこ|どこ|ちら|っち|これ|それ|あれ|どれ|あなた|みんな|ところ|もの|こと|とき|あと|ごみ|おすすめ|かぎ|だち|たち|さん|つもり)$/;
const TAIL = /(kara|made|yori)?(ni|de|to|no)?(wa|ga|o|ni|e|to|de|mo|no|kara|made|yori|ya)(?=[,.?!…]*$)/;

/** 助詞與です 前面空一格，比較好讀：nimotsu o、hayashi desu ga */
function space(r: string, segs: { kana: string; plain: boolean }[]): string {
  const text = segs.map(s => (s.plain ? s.kana : '\u0004')).join('').replace(/[、。？！…「」（）　]+$/u, '');
  const m = text.match(/^(.*?)((?:から|まで|より)?(?:に|で|と|の)?(?:は|が|を|に|へ|と|で|も|の|から|まで|より|や))$/u);
  if (m && m[1] && (m[1].endsWith('\u0004') || NOUNISH.test(m[1]) || /[はをへ]$/.test(m[2]))) r = r.replace(TAIL, (_, a, b, c) => ' ' + [a, b, c].filter(Boolean).join(' '));
  return r
    .replace(/(?<=[a-zāīūēō])(desu|deshita|deshō)/g, ' $1')
    .replace(/(desu|deshita|deshō|masu|mashita|masen)(ga|ka|ne|yo|kedo)/g, '$1 $2')
    .replace(/(?<=[a-z'])(te|de)(?=imas|iru|ita|inai|iku|ikimas|kudasa|morae|moraimas|itadak|shimai|shimat|shimau|arimas|aru)/g, '$1 ')
    .replace(/(de|ni)wa(?=ari|nai|ika|iki)/g, '$1 wa ')
    .replace(/(?<=[a-z])(wake)(de|ni)( wa)/g, ' $1 $2$3')
    .replace(/ {2,}/g, ' ');
}

/** 羅馬字 → 假名。前面這組是常見的其他打法，優先於平文式（wo 要是を，不是うぉ） */
const FROM: [string, string][] = (
  'wo を si し ti ち tu つ hu ふ zi じ du づ di ぢ sya しゃ syu しゅ syo しょ tya ちゃ tyu ちゅ tyo ちょ zya じゃ zyu じゅ zyo じょ jya じゃ jyu じゅ jyo じょ cya ちゃ'
    .split(' ')
    .reduce<[string, string][]>((acc, x, i, all) => (i % 2 ? acc : [...acc, [x, all[i + 1]]]), [])
)
  .concat(
    Object.entries(BASE)
      .filter(([k]) => k > '\u0003' && (!/[ぁぃぅぇぉゃゅょゐゑを]$/.test(k) || /^.[ゃゅょぁぃぅぇぉ]$/.test(k)))
      .map(([k, v]): [string, string] => [v, k]),
  )
  .sort((x, y) => y[0].length - x[0].length);

/** 羅馬字轉平假名，讓沒裝日文輸入法的人也能作答。看不懂的字原樣留著 */
export function fromRomaji(src: string): string {
  const s = src.toLowerCase().replace(/ā/g, 'aa').replace(/ī/g, 'ii').replace(/ū/g, 'uu').replace(/ē/g, 'ee').replace(/ō/g, 'ou');
  let out = '';
  for (let i = 0; i < s.length; ) {
    const c = s[i], n = s[i + 1] ?? '';
    if (/[a-z]/.test(c) && c === n && !/[aiueon]/.test(c)) { out += 'っ'; i++; continue; }
    if (c === 't' && n === 'c') { out += 'っ'; i++; continue; }
    if (c === 'n' && !/[aiueoy]/.test(n)) { out += 'ん'; i += n === "'" || (n === 'n' && !/[aiueoy]/.test(s[i + 2] ?? '')) ? 2 : 1; continue; }
    const hit = FROM.find(([r]) => s.startsWith(r, i));
    if (hit) { out += hit[1]; i += hit[0].length; } else { out += c; i++; }
  }
  return out;
}
