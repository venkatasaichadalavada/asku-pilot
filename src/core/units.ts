/** "Which is heavier, 3 pounds or 1 kilo?" Worked out here: models tend to answer first and count afterwards. */
type Kind = 'weight' | 'length' | 'volume' | 'time';
const units: [RegExp, Kind, number, string][] = [
  [/^(?:kg|kgs|kilos?|kilograms?)$/, 'weight', 1000, 'kilograms'], [/^(?:g|gm|gms|grams?)$/, 'weight', 1, 'grams'], [/^(?:lb|lbs|pounds?)$/, 'weight', 453.59237, 'pounds'], [/^(?:oz|ounces?)$/, 'weight', 28.349523, 'ounces'], [/^(?:stones?)$/, 'weight', 6350.29318, 'stone'], [/^(?:quintals?)$/, 'weight', 100000, 'quintals'], [/^(?:tonnes?|metric tons?)$/, 'weight', 1e6, 'tonnes'],
  [/^(?:km|kms|kilomet(?:er|re)s?)$/, 'length', 1000, 'kilometers'], [/^(?:m|met(?:er|re)s?)$/, 'length', 1, 'meters'], [/^(?:cm|cms|centimet(?:er|re)s?)$/, 'length', 0.01, 'centimeters'], [/^(?:mm|millimet(?:er|re)s?)$/, 'length', 0.001, 'millimeters'], [/^(?:mi|miles?)$/, 'length', 1609.344, 'miles'], [/^(?:yd|yds|yards?)$/, 'length', 0.9144, 'yards'], [/^(?:ft|feet|foot)$/, 'length', 0.3048, 'feet'], [/^(?:in|inch|inches)$/, 'length', 0.0254, 'inches'],
  [/^(?:l|lit(?:er|re)s?)$/, 'volume', 1, 'liters'], [/^(?:ml|millilit(?:er|re)s?)$/, 'volume', 0.001, 'milliliters'],
  [/^(?:secs?|seconds?)$/, 'time', 1, 'seconds'], [/^(?:mins?|minutes?)$/, 'time', 60, 'minutes'], [/^(?:hrs?|hours?)$/, 'time', 3600, 'hours'], [/^days?$/, 'time', 86400, 'days'], [/^weeks?$/, 'time', 604800, 'weeks'],
];
const small: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, half: 0.5 };
const more: Record<Kind, string> = { weight: 'heavier', length: 'longer', volume: 'more', time: 'longer' }, less: Record<Kind, string> = { weight: 'lighter', length: 'shorter', volume: 'less', time: 'shorter' };
const round = (n: number) => Number(n >= 100 ? n.toFixed(0) : n.toPrecision(3)).toLocaleString('en-US');
export function compared(words: string): string | null {
  const s = words.toLowerCase().trim().replace(/[?.!]+$/, ''), amount = '(\\d+(?:\\.\\d+)?|an\\b|a\\b|one|two|three|four|five|six|seven|eight|nine|ten|half)(?: an?)? ?([a-z ]+?)';
  const m = new RegExp(`^(?:(?:so|and|hey asku|asku)[, ]+)*(?:which|what)(?: one)?(?: is|'s|s)? (?:the )?(heavier|lighter|bigger|smaller|longer|shorter|greater|larger|taller|farther|further|closer|more|less|heaviest|biggest|longest|largest)(?: one)?,? *(?:between )?${amount},? (?:or|vs\\.?|versus|and) ${amount}$`).exec(s); if (!m) return null;
  const read = (n: string, u: string) => { const unit = units.find(([r]) => r.test(u.trim())); return unit ? { said: `${n} ${u.trim()}`, base: (small[n] ?? Number(n)) * unit[2], kind: unit[1], unit } : null; };
  const a = read(m[2]!, m[3]!), b = read(m[4]!, m[5]!); if (!a || !b || a.kind !== b.kind) return null;
  if (Math.abs(a.base - b.base) < Math.max(a.base, b.base) * 1e-3) return `**They are the same.** ${cap(a.said)} is ${b.said}.`;
  const down = /^(?:light|small|short|less|clos)/.test(m[1]!), [big, little] = a.base > b.base ? [a, b] : [b, a], pick = down ? little : big, other = down ? big : little;
  return `**${cap(pick.said)} is ${(down ? less : more)[a.kind]}.** ${cap(pick.said)} ${pick.unit === other.unit ? `against ${other.said}` : `is about ${round(pick.base / other.unit[2])} ${other.unit[3]}`}.`;
}
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
