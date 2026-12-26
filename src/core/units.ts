/** "Which is heavier, 3 pounds or 1 kilo?" Worked out here: models tend to answer first and count afterwards. */
type Kind = 'weight' | 'length' | 'volume' | 'time' | 'number';
const units: [RegExp, Kind, number, string][] = [
  [/^(?:kg|kgs|kilos?|kilograms?)$/, 'weight', 1000, 'kilograms'], [/^(?:g|gm|gms|grams?)$/, 'weight', 1, 'grams'], [/^(?:lb|lbs|pounds?)$/, 'weight', 453.59237, 'pounds'], [/^(?:oz|ounces?)$/, 'weight', 28.349523, 'ounces'], [/^(?:stones?)$/, 'weight', 6350.29318, 'stone'], [/^(?:quintals?)$/, 'weight', 100000, 'quintals'], [/^(?:tonnes?|metric tons?)$/, 'weight', 1e6, 'tonnes'],
  [/^(?:km|kms|kilomet(?:er|re)s?)$/, 'length', 1000, 'kilometers'], [/^(?:m|met(?:er|re)s?)$/, 'length', 1, 'meters'], [/^(?:cm|cms|centimet(?:er|re)s?)$/, 'length', 0.01, 'centimeters'], [/^(?:mm|millimet(?:er|re)s?)$/, 'length', 0.001, 'millimeters'], [/^(?:mi|miles?)$/, 'length', 1609.344, 'miles'], [/^(?:yd|yds|yards?)$/, 'length', 0.9144, 'yards'], [/^(?:ft|feet|foot)$/, 'length', 0.3048, 'feet'], [/^(?:in|inch|inches)$/, 'length', 0.0254, 'inches'],
  [/^(?:l|lit(?:er|re)s?)$/, 'volume', 1, 'liters'], [/^(?:ml|millilit(?:er|re)s?)$/, 'volume', 0.001, 'milliliters'],
  [/^cups?$/, 'volume', 0.2365882365, 'US cups'], [/^(?:tbsp|tablespoons?)$/, 'volume', 0.01478676478, 'US tablespoons'], [/^(?:tsp|teaspoons?)$/, 'volume', 0.00492892159, 'US teaspoons'], [/^gallons?$/, 'volume', 3.785411784, 'US gallons'],
  [/^lakhs?$/, 'number', 1e5, 'lakh'], [/^crores?$/, 'number', 1e7, 'crore'], [/^millions?$/, 'number', 1e6, 'million'], [/^billions?$/, 'number', 1e9, 'billion'],
  [/^(?:secs?|seconds?)$/, 'time', 1, 'seconds'], [/^(?:mins?|minutes?)$/, 'time', 60, 'minutes'], [/^(?:hrs?|hours?)$/, 'time', 3600, 'hours'], [/^days?$/, 'time', 86400, 'days'], [/^weeks?$/, 'time', 604800, 'weeks'],
];
const small: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, half: 0.5 };
const more: Record<Kind, string> = { weight: 'heavier', length: 'longer', volume: 'more', time: 'longer', number: 'more' }, less: Record<Kind, string> = { weight: 'lighter', length: 'shorter', volume: 'less', time: 'shorter', number: 'less' };
const round = (n: number) => Number(n >= 100 ? n.toFixed(0) : n.toPrecision(3)).toLocaleString('en-US');
export function compared(words: string): string | null {
  const s = words.toLowerCase().trim().replace(/[?.!]+$/, '').replace(/\b(kilos?|kgs?|kilograms?|pounds?|grams?|ounces?|tons?|tonnes?|lit(?:er|re)s?|gallons?|cups?) of [a-z]+/g, '$1'), amount = '(\\d+(?:\\.\\d+)?|an\\b|a\\b|one|two|three|four|five|six|seven|eight|nine|ten|half)(?: an?)? ?([a-z ]+?)';
  const m = new RegExp(`^(?:(?:so|and|hey asku|asku)[, ]+)*(?:which|what)(?: one)?(?: is|'s|s)? (?:the )?(heavier|lighter|bigger|smaller|longer|shorter|greater|larger|taller|farther|further|closer|more|less|heaviest|biggest|longest|largest)(?: one)?,? *(?:between )?${amount},? (?:or|vs\\.?|versus|and) ${amount}$`).exec(s); if (!m) return null;
  const read = (n: string, u: string) => { const unit = units.find(([r]) => r.test(u.trim())); return unit ? { said: `${n} ${u.trim()}`, base: (small[n] ?? Number(n)) * unit[2], kind: unit[1], unit } : null; };
  const a = read(m[2]!, m[3]!), b = read(m[4]!, m[5]!); if (!a || !b || a.kind !== b.kind) return null;
  if (Math.abs(a.base - b.base) < Math.max(a.base, b.base) * 1e-3) return `**They are the same.** ${cap(a.said)} is ${b.said}.`;
  const down = /^(?:light|small|short|less|clos)/.test(m[1]!), [big, little] = a.base > b.base ? [a, b] : [b, a], pick = down ? little : big, other = down ? big : little;
  return `**${cap(pick.said)} is ${(down ? less : more)[a.kind]}.** ${cap(pick.said)} ${pick.unit === other.unit ? `against ${other.said}` : `is about ${round(pick.base / other.unit[2])} ${other.unit[3]}`}.`;
}
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** "10 miles in kilometers", "how many ounces in a pound", "5 feet 8 inches in cm", "72 fahrenheit to celsius". */
export function converted(words: string): string | null {
  const s = words.toLowerCase().trim().replace(/[?.!]+$/, '').replace(/ degrees?\b/g, ''), n = '(-?\\d[\\d,]*(?:\\.\\d+)?|an?|one|two|three|four|five|six|seven|eight|nine|ten|half an?)', ask = '(?:(?:convert|what is|whats|how much is|how long is|how tall is) )?';
  const value = (w: string) => small[w.replace(/^half an?$/, 'half')] ?? Number(w.replace(/,/g, '')), unit = (w: string) => units.find(([r]) => r.test(w.trim())), show = (v: number) => (Math.abs(v) >= 1 ? v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : String(Number(v.toPrecision(3))));
  const F = '(f|fahrenheit|c|celsius|centigrade)', heat = new RegExp(`^${ask}(-?\\d+(?:\\.\\d+)?) ?${F} (?:in|to|into) ${F}$`).exec(s);
  if (heat) { const f = heat[2]![0] === 'f', v = Number(heat[1]); return f === (heat[3]![0] === 'f') ? null : f ? `${show(v)} °F is **${show(Number(((v - 32) / 1.8).toFixed(1)))} °C**.` : `${show(v)} °C is **${show(Number((v * 1.8 + 32).toFixed(1)))} °F**.`; }
  const tall = new RegExp(`^${ask}(\\d) ?(?:feet|foot|ft)(?: and)? (\\d{1,2})(?: ?(?:inches|inch|in))? (?:in|to|into) ([a-z]+)$`).exec(s);
  if (tall && Number(tall[2]) < 12) { const to = unit(tall[3]!); return to?.[1] === 'length' ? `${tall[1]} feet ${tall[2]} inches is **${show((Number(tall[1]) * 12 + Number(tall[2])) * 0.0254 / to[2])} ${to[3]}**.` : null; }
  const a = new RegExp(`^${ask}${n} ?([a-z]+(?: tons?)?) (?:in|to|into) ([a-z]+(?: tons?)?)$`).exec(s), b = a ? null : new RegExp(`^how many ([a-z]+(?: tons?)?) (?:(?:are|is|make|makes) )?(?:there )?(?:in )?${n} ([a-z]+(?: tons?)?)$`).exec(s); if (!a && !b) return null;
  const v = value((a?.[1] ?? b![2])!), from = unit((a?.[2] ?? b![3])!), to = unit((a?.[3] ?? b![1])!); if (!from || !to || from === to || from[1] !== to[1] || !Number.isFinite(v)) return null;
  const is = v * from[2] / to[2], feet = to[3] === 'feet' && is < 10 && from[3] !== 'inches' ? Math.round(is * 12) : 0, one = (u: string) => (v === 1 && u !== 'lakh' && u !== 'crore' && u !== 'million' ? (u === 'feet' ? 'foot' : u === 'inches' ? 'inch' : u.replace(/s$/, '')) : u);
  return `${show(v)} ${one(from[3])} is **${show(is)} ${to[3]}**${feet ? `, about ${Math.floor(feet / 12)} feet ${feet % 12} inches` : ''}.`;
}
