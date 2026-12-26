import { converted } from './units.ts';

/**
 * Small questions that have one right answer: dates, the time in another city, percentages, splitting a bill, spelling.
 * Worked out here, because small models count badly. A place or a day that could mean two things goes to the model.
 */
const counts = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
const N = `(\\d[\\d,]*(?:\\.\\d+)?|an?|${counts.slice(1).join('|')})`;
export const amount = (w: string): number => (/^an?$/.test(w) ? 1 : counts.includes(w) ? counts.indexOf(w) : Number(w.replace(/,/g, '')));
const show = (v: number, digits = 2) => v.toLocaleString('en-US', { maximumFractionDigits: digits }), money = (v: number) => (Math.abs(v - Math.round(v)) < 0.005 ? show(v, 0) : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const some = (n: number, what: string) => `${show(n)} ${what}${n === 1 ? '' : 's'}`;

// Only places with one clock and one well-known meaning. "Springfield", "the US" and "Portland" are not here.
const zones: Record<string, string> = Object.fromEntries(Object.entries({
  'America/New_York': 'new york,nyc,new york city,boston,hartford,atlanta,miami,philadelphia,washington dc,detroit,eastern time,est,edt', 'America/Chicago': 'chicago,dallas,houston,austin,central time,cst,cdt', 'America/Denver': 'denver,salt lake city,mountain time', 'America/Phoenix': 'phoenix',
  'America/Los_Angeles': 'los angeles,la,san francisco,seattle,san diego,las vegas,california,pacific time,pst,pdt', 'America/Toronto': 'toronto,montreal,ottawa', 'America/Vancouver': 'vancouver', 'America/Mexico_City': 'mexico city', 'America/Sao_Paulo': 'sao paulo,rio de janeiro', 'America/Argentina/Buenos_Aires': 'buenos aires',
  'Europe/London': 'london,england,the uk,uk,scotland', 'Europe/Dublin': 'dublin,ireland', 'Europe/Paris': 'paris', 'Europe/Berlin': 'berlin,germany,munich,frankfurt', 'Europe/Rome': 'rome,italy,milan', 'Europe/Madrid': 'madrid,barcelona', 'Europe/Amsterdam': 'amsterdam', 'Europe/Zurich': 'zurich,switzerland', 'Europe/Stockholm': 'stockholm,sweden', 'Europe/Moscow': 'moscow', 'Europe/Istanbul': 'istanbul,turkey',
  'Asia/Kolkata': 'india,delhi,new delhi,mumbai,hyderabad,bangalore,bengaluru,chennai,kolkata,pune,ahmedabad,vijayawada,visakhapatnam,jaipur,ist,indian standard time,indian time', 'Asia/Kathmandu': 'nepal,kathmandu', 'Asia/Dhaka': 'bangladesh,dhaka', 'Asia/Karachi': 'pakistan,karachi,lahore,islamabad', 'Asia/Colombo': 'sri lanka,colombo', 'Asia/Dubai': 'dubai,abu dhabi,uae,the uae', 'Asia/Qatar': 'qatar,doha', 'Asia/Riyadh': 'saudi arabia,riyadh,jeddah',
  'Asia/Singapore': 'singapore', 'Asia/Kuala_Lumpur': 'kuala lumpur', 'Asia/Bangkok': 'bangkok,thailand', 'Asia/Manila': 'manila,philippines,the philippines', 'Asia/Hong_Kong': 'hong kong', 'Asia/Shanghai': 'china,beijing,shanghai', 'Asia/Tokyo': 'japan,tokyo,osaka', 'Asia/Seoul': 'seoul,south korea', 'Australia/Sydney': 'sydney,canberra', 'Australia/Melbourne': 'melbourne', 'Pacific/Auckland': 'auckland', 'Africa/Cairo': 'egypt,cairo', 'Africa/Lagos': 'lagos,nigeria', 'Africa/Nairobi': 'nairobi,kenya', 'Africa/Johannesburg': 'johannesburg,cape town,south africa',
}).flatMap(([zone, all]) => all.split(',').map((n) => [n, zone])));
const place = (n: string) => (/^(?:la|uk|the uk|nyc|uae|the uae|ist|est|edt|cst|cdt|pst|pdt)$/.test(n) ? n.replace(/la|uk|nyc|uae|ist|e[sd]t|c[sd]t|p[sd]t/, (x) => x.toUpperCase()) : n.replace(/\b(?!de\b|the\b|time\b)[a-z]/g, (x) => x.toUpperCase()).replace(/\bDc\b/, 'DC'));

/** The clock of a place. "Hyderabad India" and "Boston USA" are the city: the country after it only says which one. */
const zoneOf = (said: string): [string, string] | null => { const n = said.trim(), city = /^(.+?),? (?:india|usa|us|america|uk|england|japan|china|germany|italy|canada|australia|uae|texas|telangana|karnataka|maharashtra|tamil nadu|massachusetts|connecticut|illinois|washington|florida|georgia)$/.exec(n)?.[1]; return zones[n] ? [n, zones[n]] : city && zones[city] ? [city, zones[city]] : null; };
const months = 'january february march april may june july august september october november december'.split(' ');
const ordinals = 'first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth'.split(' ');
const holidays: Record<string, [number, number]> = { christmas: [12, 25], 'christmas day': [12, 25], xmas: [12, 25], 'christmas eve': [12, 24], 'new year': [1, 1], 'new years': [1, 1], 'new years day': [1, 1], 'new years eve': [12, 31], halloween: [10, 31], 'valentines day': [2, 14], valentines: [2, 14] };
const today = (now: Date, plus = 0) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + plus, 12), apart = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86_400_000);
const long = (d: Date) => d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }), week = (d: Date) => d.toLocaleDateString('en-US', { weekday: 'long' });
/** "March 5", "the 5th of march 2027", "christmas". Without a year it is the next one that comes. */
function dayNamed(said: string, now: Date, from = today(now)): Date | null {
  const s = said.trim().replace(/^the /, ''), ordinal = `\\d{1,2}(?:st|nd|rd|th)?|(?:twenty |thirty )?(?:${ordinals.join('|')})`, month = months.map((m) => `${m}|${m.slice(0, 3)}`).join('|');
  const read = (d: string) => { const [a, b] = d.split(' '); return /^\d/.test(d) ? parseInt(d, 10) : b ? (a === 'thirty' ? 30 : 20) + ordinals.indexOf(b) + 1 : ordinals.indexOf(a!) + 1; };
  const m = new RegExp(`^(${month}) (?:the )?(${ordinal})(?:,? (\\d{4}))?$`).exec(s), t = m ? null : new RegExp(`^(${ordinal}) (?:of )?(${month})(?:,? (\\d{4}))?$`).exec(s), h = holidays[s];
  const at = h ? h[0] - 1 : m || t ? months.findIndex((x) => x.startsWith((m?.[1] ?? t![2])!.slice(0, 3))) : -1, day = h ? h[1] : m ? read(m[2]!) : t ? read(t[1]!) : 0, year = Number(m?.[3] ?? t?.[3] ?? 0);
  if (at < 0) return null;
  let d = new Date(year || from.getFullYear(), at, day, 12); if (!year && apart(from, d) < 0) d = new Date(from.getFullYear() + 1, at, day, 12);
  return d.getMonth() === at && day > 0 ? d : null;
}

function dates(s: string, now: Date): string | null {
  let m: RegExpExecArray | null;
  if ((m = /^(?:whats |what is |what |what would be |what will be |what must be |is )?(?:the )?(?:current |local |exact )?time(?: is it| it is| would it be)?(?: right)?(?: now)?(?: there| over there| over| out there| back)? (?:in|at) ([a-z ]+?)(?: right now| now| right| at the moment| currently| at present| today)?$/.exec(s)) || (m = /^(?:whats |what is |what )?(?:the )?(?:current |local )?([a-z ]+?) time(?: right now| now| at the moment| currently)?$/.exec(s)) && zoneOf(m[1]!)) {
    const z = zoneOf(m[1]!); return z ? `It’s **${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: z[1] })}** in ${place(z[0])}, ${now.toLocaleDateString('en-US', { weekday: 'long', timeZone: z[1] })}.` : null;
  }
  if ((m = /^(?:whats |what is |what |which )?(?:the )?(?:date|day)(?: is it| it is| is today| today)?(?: right now| now| today)? in ([a-z ]+?)(?: right now| now| today)?$/.exec(s))) { const z = zoneOf(m[1]!); return z ? `It’s **${now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: z[1] })}** in ${place(z[0])}.` : null; }
  if ((m = /^when is (?:it )?(.+?)(?: this year| next)?$/.exec(s)) && holidays[m[1]!.replace(/^the /, '')]) { const d = dayNamed(m[1]!, now)!, n = apart(today(now), d); return `**${week(d)}, ${long(d)}**${n ? `, in ${some(n, 'day')}` : ', today'}.`; }
  if (/^is (?:this year|it) a leap year(?: this year)?$/.test(s)) { const y = now.getFullYear(); return new Date(y, 1, 29).getMonth() === 1 ? `**Yes**, ${y} is a leap year.` : `**No**, ${y} is not a leap year.`; }
  if ((m = /^(?:how many )?(days|weeks)(?: (?:are |is )?(?:there |left )?)? ?(?:until|till|til|to|before) (?:it is |its )?(.+)$/.exec(s)) || (m = /^(how long)(?: is it)? (?:until|till|til) (.+)$/.exec(s))) {
    const d = dayNamed(m[2]!, now); if (!d) return null; const n = apart(today(now), d);
    if (n < 0) return `${long(d)} was ${some(-n, 'day')} ago.`; if (!n) return 'That is **today**.';
    return m[1] === 'weeks' && n >= 7 ? `**${some(Math.floor(n / 7), 'week')}${n % 7 ? ` and ${some(n % 7, 'day')}` : ''}** until ${week(d)}, ${long(d)}.` : `**${some(n, 'day')}** until ${week(d)}, ${long(d)}.`;
  }
  if ((m = /^how many days (?:are )?(?:left|remaining|remain)(?: are)?(?: there)? (?:in|of) (?:this|the) (year|month)$/.exec(s))) { const end = m[1] === 'year' ? new Date(now.getFullYear(), 11, 31, 12) : new Date(now.getFullYear(), now.getMonth() + 1, 0, 12); return `**${some(apart(today(now), end), 'day')}** after today.`; }
  if ((m = /^how many days (?:are )?(?:there )?(?:between|from) (.+?) (?:and|to|until|till) (.+)$/.exec(s))) { const a = dayNamed(m[1]!, now, new Date(now.getFullYear(), 0, 1, 12)), b = a && dayNamed(m[2]!, now, a); return a && b && apart(a, b) >= 0 ? `**${some(apart(a, b), 'day')}** from ${long(a)} to ${long(b)}.` : null; }
  if ((m = /^(?:what|whats|which)(?: is| s| was| will)?(?: the)? (?:date|day)(?: is| was| will)?(?: it)?(?: be)? (tomorrow|yesterday|day after tomorrow|the day after tomorrow|the day before yesterday)$/.exec(s))) { const w = m[1]!, d = today(now, w === 'tomorrow' ? 1 : w === 'yesterday' ? -1 : w.includes('after') ? 2 : -2); return `${/yesterday/.test(w) ? 'That was' : 'That is'} **${week(d)}, ${long(d)}**.`; }
  if ((m = new RegExp(`^(?:what|whats|which)(?: is| was| will be)?(?: the)? (?:date|day)(?: is| was| will)?(?: it)?(?: be)? (?:in )?${N} (day|week)s?( from (?:now|today)| ago| later)?$`).exec(s)) && (m[3] || / in \S+ (?:day|week)/.test(s))) { const n = amount(m[1]!) * (m[2] === 'week' ? 7 : 1) * (m[3] === ' ago' ? -1 : 1); if (!Number.isInteger(n) || Math.abs(n) > 40_000) return null; const d = today(now, n); return `${n < 0 ? 'That was' : 'That is'} **${week(d)}, ${long(d)}**.`; }
  if ((m = /^(?:what|which) day(?: of the week)?(?: is| was| does| will)(?: it on)? (.+?)(?: on| fall on| be)?$/.exec(s))) { const d = dayNamed(m[1]!, now); return d ? `${long(d)} ${apart(today(now), d) < 0 ? 'was' : 'is'} a **${week(d)}**.` : null; }
  if ((m = /^(?:is|was|will) (\d{4})(?: be)? a leap year$/.exec(s))) { const y = Number(m[1]); return new Date(y, 1, 29).getMonth() === 1 ? `**Yes**, ${y} is a leap year.` : `**No**, ${y} is not a leap year.`; }
  if ((m = new RegExp(`^how many days (?:are |does )?(?:there )?(?:in )?(${months.join('|')})(?: have)?$`).exec(s))) { const at = months.indexOf(m[1]!); return at === 1 ? '**28 days**, and 29 in a leap year.' : `**${new Date(2025, at + 1, 0).getDate()} days**.`; }
  if ((m = /^how old (?:am i|would i be|is (?:someone|a person)) if (?:i was|i am|im|they were|he was|she was) born in (\d{4})$/.exec(s))) { const n = now.getFullYear() - Number(m[1]); return n > 0 && n < 121 ? `**${n}** after the birthday in ${now.getFullYear()}, and ${n - 1} before it.` : null; }
  return null;
}

/** "Twenty five" as 25, for sums that were said and not typed. */
const digits = (s: string) => s.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[ -](one|two|three|four|five|six|seven|eight|nine))?\b/g, (_, t: string, o?: string) => String((['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'].indexOf(t) + 2) * 10 + (o ? counts.indexOf(o) : 0))).replace(/\b(?:a |one )?hundred\b(?! (?:and|\d))/g, '100').replace(new RegExp(`\\b(${counts.slice(2).join('|')})\\b(?= percent)`, 'g'), (w) => String(counts.indexOf(w)));
function sums(raw: string): string | null {
  // "85 dollars" and "$85" are 85 here. The currency was theirs, so it is not said again.
  const s = digits(raw).replace(/[$₹€£](?=\d)/g, '').replace(/(\d) ?(?:dollars?|bucks|rupees|rs|euros?)\b/g, '$1'), pc = '(\\d+(?:\\.\\d+)?) percent', D = '(\\d[\\d,]*(?:\\.\\d+)?)', v = (x: string | undefined) => amount(x ?? '');
  let m: RegExpExecArray | null;
  if ((m = new RegExp(`^(?:can you )?(?:split|divide|share) (?:(?:a|the|my|our) )?(?:(?:bill|check|cost|total|amount)(?: of)? )?${D} (?:equally |evenly )?(?:(?:between|among|amongst|by|for|into) )?${N}(?: of us| people| persons| friends| ways| guys| roommates| kids)?(?: equally| evenly)?(?: (?:with|plus|and)(?: an?)? ${pc} tip)?$`).exec(s)) && /between|among| ways| people| friends|bill|check|roommates|of us/.test(s)) {
    const total = v(m[1]), n = v(m[2]), tip = Number(m[3] ?? 0), all = total * (1 + tip / 100); if (n < 2 || !Number.isInteger(n)) return null;
    return `**${money(all / n)} each**, for ${show(n)} people.${tip ? ` With the ${show(tip)}% tip the total is ${money(all)}.` : ''}`;
  }
  if ((m = new RegExp(`^(?:what is |whats |calculate |how much is |add )?(?:an? |the )?${pc} (tip|gst|tax|vat|discount|off) (?:on |of |off |for |from |to )?(?:an? |the )?(?:bill of )?${D}$`).exec(s)) || (m = new RegExp(`^(?:how much is |whats |what is )?(?:an? |the )?(tip) on ${D} at ${pc}$`).exec(s))) {
    const turned = m[1] === 'tip', rate = v(turned ? m[3] : m[1]), base = v(turned ? m[2] : m[3]), part = base * rate / 100, less = /off|discount/.test(m[2]!); return `${show(rate)}% of ${show(base)} is ${money(part)}. ${less ? 'You pay' : 'Together that is'} **${money(less ? base - part : base + part)}**.`;
  }
  if ((m = new RegExp(`^(?:how much (?:should i |do i |to )?tip|whats a (?:good|normal) tip|what is a (?:good|normal) tip) (?:on|for) (?:an? )?(?:bill of )?${D}$`).exec(s))) { const b = v(m[1]); return `On ${show(b)}: 15% is ${money(b * 0.15)}, 18% is ${money(b * 0.18)} and **20% is ${money(b * 0.2)}**.`; }
  if ((m = new RegExp(`^(?:what is |whats |i got |i scored )?${D} out of ${D}(?: marks)? (?:in |as |to )?(?:an? |what )?(?:percentage|percent)(?: is (?:that|it))?$`).exec(s)) || (m = new RegExp(`^(?:what|which) (?:percent|percentage) is ${D} (?:out )?of ${D}$`).exec(s))) return v(m[2]) ? `**${show(v(m[1]) / v(m[2]) * 100)}%**` : null;
  if ((m = new RegExp(`^(?:what|which) (?:percent|percentage) of ${D} is ${D}$`).exec(s))) return v(m[1]) ? `**${show(v(m[2]) / v(m[1]) * 100)}%**` : null;
  // "If I save 200 a month how much is that in 3 years"
  const every = '(?:a|per|every|each) (day|week|month|year)', put = `(?:i |we |you )?(?:save|saved|spend|spent|earn|earned|make|get|pay|put away|put aside)`, much = '(?:how much (?:is that|will i have|would i have|do i have|will that be|would that be|is it|that is|will it be|do i save|do i spend)|what is that|whats that|what will i have)';
  if ((m = new RegExp(`^(?:if |suppose |say )?${put} ${D} ${every} (?:then )?${much} (?:in|after|over|for|within) ${N} (day|week|month|year)s?$`).exec(s)) || (m = new RegExp(`^${D} ${every} (?:for|in|over) ${N} (day|week|month|year)s?$`).exec(s))) {
    const inOne: Record<string, Record<string, number>> = { year: { year: 1, month: 12, week: 52, day: 365 }, month: { month: 1 }, week: { week: 1, day: 7 }, day: { day: 1 } }, times = inOne[m[4]!]?.[m[2]!]; if (times) return `**${show(v(m[1]) * times * v(m[3]))}**, which is ${show(v(m[1]))} a ${m[2]} for ${show(v(m[3]))} ${m[4]}${v(m[3]) === 1 ? '' : 's'}.`;
  }
  if ((m = new RegExp(`^(increase|decrease|reduce) ${D} by ${pc}$`).exec(s))) return `**${show(v(m[2]) * (1 + (m[1] === 'increase' ? 1 : -1) * v(m[3]) / 100))}**`;
  const ask = '(?:what is |whats |what will be |what would be |calculate |find |work out )?(?:the )?';
  if ((m = new RegExp(`^${ask}(sum|total|product|difference|average|mean) (?:of|between) ${D} (?:and|plus|with|to) ${D}$`).exec(s))) { const a = v(m[2]), b = v(m[3]); return `**${show(/sum|total/.test(m[1]!) ? a + b : m[1] === 'product' ? a * b : m[1] === 'difference' ? Math.abs(a - b) : (a + b) / 2, 6)}**`; }
  if ((m = new RegExp(`^${ask}${D} (plus|minus) ${pc}(?: gst| tax| vat| tip| discount| interest)?$`).exec(s))) return `**${show(v(m[1]) * (1 + (m[2] === 'plus' ? 1 : -1) * Number(m[3]) / 100))}**`;
  if ((m = new RegExp(`^${ask}${pc} of ${D}$`).exec(s)) && digits(raw) !== raw) return `**${show(Number(m[1]) * v(m[2]) / 100)}**`;
  if ((m = new RegExp(`^${ask}(square|cube) root of ${D}$`).exec(s))) return `**${show(m[1] === 'square' ? Math.sqrt(v(m[2])) : Math.cbrt(v(m[2])), 4)}**`;
  if ((m = new RegExp(`^${ask}${D} (squared|cubed)$`).exec(s))) return `**${show(v(m[1]) ** (m[2] === 'squared' ? 2 : 3))}**`;
  if ((m = new RegExp(`^${ask}(half|double|a third|a quarter) (?:of )?${D}$`).exec(s))) return `**${show(v(m[2]) * ({ half: 1 / 2, double: 2, 'a third': 1 / 3, 'a quarter': 1 / 4 }[m[1]!]!))}**`;
  if ((m = new RegExp(`^(add|subtract|multiply|divide) ${D} (and|to|from|by|with) ${D}$`).exec(s))) { const a = v(m[2]), b = v(m[4]), by = `${m[1]} ${m[3]}`, r = /^add (?:and|to|with)$/.test(by) ? a + b : by === 'subtract from' ? b - a : /^multiply (?:by|with|and)$/.test(by) ? a * b : by === 'divide by' && b ? a / b : null; return r === null ? null : `**${show(r, 6)}**`; }
  return null;
}

/** Words people often ask for, with the ways they are often written. A word that is not here may have been misheard. */
const spellings = 'accommodate,accomodate,acommodate accommodation,accomodation,acommodation achieve,acheive acquire,aquire address,adress argument,arguement beautiful,beautifull,beutiful beginning,begining believe,beleive bureaucracy business,buisness,bussiness calendar,calender category,catagory colleague,collegue committee,commitee,comittee conscience conscious convenience definitely,definately,definatly,defiantely disappear,dissapear disappoint,dissapoint embarrass,embarass entrepreneur,enterpreneur,entreprenuer environment,enviroment February,february,febuary foreign,foriegn government,goverment grammar,grammer guarantee,garantee,gaurantee height,heigth immediately,immediatly independent,independant knowledge,knowlege license maintenance,maintainance,maintenence necessary,neccessary,necesary neighbor occasion,ocassion,occassion occurred,occured parallel,paralell pneumonia,neumonia possession,posession privilege,priviledge probably,probly pronunciation,pronounciation questionnaire,questionaire receive,recieve recommend,reccomend,recomend restaurant,restaraunt,resturant rhythm,rythm schedule,shedule secretary,secratary separate,seperate successful,succesful,sucessful surprise,suprise tomorrow,tommorow,tommorrow unnecessary vacuum,vaccum Wednesday,wednesday,wensday weird,wierd'.split(' ').map((x) => x.split(','));
function chance(s: string): string | null {
  if (/^(?:flip|toss)(?: me)? a coin(?: for me)?$|^heads or tails$/.test(s)) return Math.random() < 0.5 ? '**Heads**' : '**Tails**';
  if (/^(?:roll|throw) (?:a|the) (?:dice|die)$/.test(s)) return `**${1 + Math.floor(Math.random() * 6)}**`;
  const m = /^(?:pick|choose|give me|tell me|generate) (?:a|any) (?:random )?number (?:between|from) (\d{1,6}) (?:and|to) (\d{1,6})$/.exec(s), a = Number(m?.[1]), b = Number(m?.[2]); return m && b > a ? `**${a + Math.floor(Math.random() * (b - a + 1))}**` : null;
}

const leadIn = /^(?:(?:hey |hi |ok |okay )?(?:asku|ask you|ask u),? |(?:please|kindly|just|so|and|also|well|now|ok|okay|hey|quickly|actually|by the way|right now|currently|at the moment),? |(?:can|could|would|will) (?:you|u) (?:please |kindly |just |quickly )?(?:tell me|tell us|let me know|check|find out|work out|calculate)(?: (?:quickly|once|again))? |(?:tell me|tell us|let me know|may i know)(?: (?:quickly|once|again))? |do (?:you|u) (?:happen to )?know |(?:have you )?any idea |i (?:want|need|would like|wanna|wanted)(?: you)? to (?:know|check|find out|tell me) |id like to know |i was wondering |(?:to )?know (?=(?:the|what|whats|how|if|whether)\b)|what do (?:you|i|we) get (?:if|when) (?:you|i|we) )/i;
const leadOut = /[, ]+(?:please|pls|for me|thanks|thank you|asku|exactly|only|by the way|if you can|can you|could you|do you know|tell me|quickly|once)$/i;
/**
 * A question without what is said around it: "Asku, can you tell me what's the time in Hyderabad right now please" is
 * "whats the time in Hyderabad right now". The letters stay as they were. "Now" stays too: it is part of "3 days from now".
 */
export function asked(words: string): string {
  let s = words.replace(/[’‘']/g, '').replace(/[?!.…]+$/, '').trim();
  for (let was = ''; was !== s; ) { was = s; s = s.replace(leadIn, '').replace(leadOut, '').trim(); }
  // "Do you know what 48 times 17 is": the way a question is put inside another one.
  return s.replace(/^(?:if|whether) (?=\d{4} )/i, 'is ').replace(/^(what|how much) (?!is\b|s\b|are\b|time\b|day\b|date\b|percent|was\b|will\b)(.+) (is|are)$/i, '$1 $3 $2');
}

const tensSaid = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
/** Numbers that were said, as digits: "twelve times twelve" is "12 times 12", "five hundred" is "500". Only for sums, where every word has to be a number or a sign. */
export function numerals(text: string): string {
  const unit = counts.join('|'), ten = tensSaid.join('|'), word = `(?:${unit}|${ten}|hundred|thousand|lakh|million)`;
  return text.replace(new RegExp(`\\b${word}(?:(?:[ -]| and )${word})*\\b`, 'gi'), (run) => {
    let total = 0, part = 0;
    for (const w of run.toLowerCase().split(/[ -]/)) {
      if (w === 'and') continue;
      if (counts.includes(w)) part += counts.indexOf(w); else if (tensSaid.includes(w)) part += (tensSaid.indexOf(w) + 2) * 10; else if (w === 'hundred') part = (part || 1) * 100;
      else { total += (part || 1) * (w === 'thousand' ? 1000 : w === 'lakh' ? 100_000 : 1_000_000); part = 0; }
    }
    return String(total + part);
  });
}

export function facts(words: string, now: Date): string | null {
  if (words.length > 140) return null;
  const s = asked(words.toLowerCase().replace(/[’‘']/g, '').replace(/%/g, ' percent').replace(/,(?!\d{2,3}\b)|[?!]|\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim().replace(/^what s /, 'whats '));
  const m = /^(?:how (?:do|would|can) (?:you|i|we) spell|spell|what is the spelling of|whats the spelling of|(?:the )?spelling of|how is) (?:the word )?([a-z]+)(?: spelled| spelt)?$/.exec(s), word = m && !(/^how is/.test(s) && !/spel/.test(s)) && spellings.find((x) => x.includes(m[1]!) || x[0] === m[1]);
  if (word) return `**${word[0]}**: ${[...word[0]!.toUpperCase()].join(' ')}`;
  const n = numerals(s);
  return dates(s, now) ?? sums(s) ?? converted(s) ?? chance(s) ?? (n !== s ? sums(n) ?? converted(n) ?? chance(n) : null);
}

const coins: Record<string, string> = { dollar: 'dollars', dollars: 'dollars', 'us dollar': 'US dollars', 'us dollars': 'US dollars', usd: 'US dollars', bucks: 'dollars', rupee: 'rupees', rupees: 'rupees', inr: 'rupees', 'indian rupees': 'rupees', rs: 'rupees', euro: 'euros', euros: 'euros', eur: 'euros', pound: 'pounds', pounds: 'pounds', gbp: 'British pounds', 'british pounds': 'British pounds', yen: 'yen', 'canadian dollars': 'Canadian dollars', 'australian dollars': 'Australian dollars', dirhams: 'dirhams', aed: 'dirhams', yuan: 'yuan', bitcoin: 'bitcoin', bitcoins: 'bitcoin' };
/** "100 dollars in rupees". The rate changes all day, so it is looked up and never guessed. Two pounds or two kinds of the same coin are not money here. */
export function exchange(words: string): { search: string; say: string } | null {
  const s = asked(words.toLowerCase()), C = Object.keys(coins).sort((a, b) => b.length - a.length).join('|');
  const m = new RegExp(`^(?:convert |how much is |how much are |what is |whats )?${N} (${C}) (?:in|to|into) (${C})$`).exec(s), t = m ? null : new RegExp(`^how many (${C}) (?:is|are|in|for)(?: there in)? ${N} (${C})$`).exec(s);
  const from = coins[(m?.[2] ?? t?.[3]) ?? ''], to = coins[(m?.[3] ?? t?.[1]) ?? ''], n = m?.[1] ?? t?.[2];
  const one = amount(n ?? '') === 1 && from ? from.replace(/s$/, '') : from;
  if (from && to && from !== to && n) return { search: `${amount(n)} ${from} to ${to}`, say: `**Exchange rates change all day, so I looked it up on the web.** Today’s amount for ${show(amount(n), 6)} ${one} in ${to} is on the page.` };
  const r = new RegExp(`^(?:what is |whats |show me |check )?(?:the )?(?:todays )?(${C}) (?:exchange )?(?:rate|price)(?: today| now| right now| to (?:${C}))?(?: today)?$`).exec(s);
  return r ? { search: s.replace(/^(?:what is|whats|show me|check) (?:the )?/, ''), say: '**This rate changes all day, so I looked it up on the web.** Today’s is on the page.' } : null;
}
