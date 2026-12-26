/**
 * General questions. A model behind an API key knows most answers itself. A small one on this computer makes numbers up, so for
 * what changes from day to day, such as subscribers, prices and scores, the web is opened first and it answers from that page.
 */
const asking = /^(?:(?:hey|hi|ok|okay|so|and|asku|now|please|tell me|do you know|can you tell me|i want to know|find out|check)[, ]+)*(?:price of|latest score|what|what['’]?s|whats|who|who['’]?s|when|where|which|how|is|are|was|were|did|does|do|has|have|will|tell me|give me|find out|check)\b/i;
const changes = /\b(?:subscribers?|subs|followers?|(?:total|how many) views|net worth|worth|prices?|cost of|how much (?:is|are|does|do) (?:an? |the )?.{2,40}(?: cost)?$|(?:earn|makes?|making|earning)\b.*\b(?:money|month|year|day)|makes the most money|stocks?|shares? of|market cap|sensex|nifty|nasdaq|dow jones|exchange rate|dollar rate|gold rate|bitcoin|bitcoin['’]?s|ethereum|scores?|who won|winner|standings|points table|top of the|(?:match|game|final) (?:started|over)|(?:winning|playing in) the|(?:play|playing) next|next (?:\w+ ){0,3}(?:match|game)|box office|weather|temperature (?:in|today|now)|forecast|raining|will it (?:rain|snow)|news|headlines|release date|coming out|out yet|population|rich(?:er|est)|wealth(?:ier|iest)|prime minister|president|ceo|captain|latest|newest|current(?:ly)?|right now|today|tonight|tomorrow|this (?:week|month|year)|yesterday|election|flight|traffic|open now)\b/i;
/** What never changes any more, and what a word means. "Right now" and the like win over it. */
const settled = /\b(?:first|second|third|\d+(?:st|nd|rd|th)) (?:ever )?(?:president|prime minister|ceo|captain|king|queen)\b|\bworld war\b|\bduring\b|\bwho (?:was|were)\b|\b(?:1\d{3}|200\d|201\d|202[0-4])\b|^what(?:['’]?s| is| are) (?:an? )?(?:stocks?|shares?|president|prime minister|ceo|bitcoin|ethereum|net worth|election|forecast)$|\bmean(?:s|ing)?\b|\b(?:titanic|boiling|freezing)\b/i, live = /\b(?:right now|today|tonight|tomorrow|yesterday|current(?:ly)?|latest|this (?:week|month|year))\b/i;
/** "How much is 5 times 6" and "how much is a dozen" are sums. */
const sums = /^how much (?:is|are|does|do) (?:[\d$€£₹]|(?:an? )?(?:dozen|kilo|pound|litre|liter|gallon|ounce)\b)|\b(?:times|plus|minus|percent|divided)\b|\bhow much (?:is|are|does|do) (?:it|this|that|these|those)\b/i;
/** About what is in front, about themselves, or something this computer knows better than the web. */
const near = /\b(?:(?:do|did|have|am|should|can) i|my|mine|his|her|their|me and|this (?:video|page|channel|tab|song|file|document|email|site|website|screen|app|window|computer|mac|laptop)|that (?:video|page|channel|file)|on (?:the|my) screen|here|battery|volume|brightness|wi-?fi|bluetooth|storage|disk|calendar|reminders?|unread|what(?:['’]?s| is) the (?:time|date|day)|what (?:time|day|date) is it)\b/i;
/** "When will he reach 200 billion views". */
const goal = /\bwhen\b.*\b(?:reach|hit|get|cross|pass|have)\b.*\b\d+.*\b(?:views|subscribers|followers)\b/i;
/** "Dollar to rupee rate", "petrol price in Hyderabad": the name of a thing and no order, which is a question all the same. */
const rate = /\b(?:rate|price|score|value)$|\b(?:dollars?|rupees?|euros?|pounds?|yen|dirhams?|usd|inr|eur|gbp|aed) (?:to|in|vs) (?:dollars?|rupees?|euros?|pounds?|yen|dirhams?|usd|inr|eur|gbp|aed)\b/i;
const bare = (said: string) => said.split(/\s+/).length >= 2 && said.split(/\s+/).length <= 8 && (rate.test(said) || /^(?:gold|silver|petrol|diesel|bitcoin|weather|live|latest|today['’]?s)\b/i.test(said)) && !/^(?:search|look|find|google|open|go|show|play|put|add|write|type|enter|sort|make|set|send|create|change|delete|remove|sum|fill|insert|click|press|select|copy|turn|start|stop|close|read|watch|name|item)\b/i.test(said);
/** Sizes and distances: a small model gives a number, and often a wrong one. */
const measure = /\bhow (?:tall|high|deep|long|wide|far|big|heavy|large|fast) (?:is|are|was) (?:the |mount |lake )?\p{L}/iu;
/** Languages the model on this computer writes badly. */
const foreign = /^(?:(?:hey|ok|okay|asku|now|please|can you|could you)[, ]+)*(?:translate|say|how (?:do|would) (?:you|i|we) say|what is) (.{1,120}?) (?:in|into|to) (telugu|hindi|tamil|kannada|malayalam|marathi|bengali|gujarati|punjabi|urdu)$/i;
/** What to look up, or null when no look at the web is needed. */
export function lookUp(words: string): string | null {
  const said = words.trim().replace(/[?.!\s]+$/, ''), into = foreign.exec(said); if (into && !near.test(into[1]!) && !/\b(?:this|that|page|screen|here|it|document|email|message|file|selection|selected)\b/i.test(into[1]!)) return `translate ${into[1]} to ${into[2]}`;
  if (!asking.test(said) && !bare(said) || !changes.test(said) && !rate.test(said) && !measure.test(said) && !goal.test(said) || near.test(said) || sums.test(said) || settled.test(said) && !live.test(said)) return null;
  // "When will he reach 200 billion views" is a guess, and the number of today is what it starts from.
  const reach = /\bwhen (?:will|would|might|can) (.+?) (?:reach|hit|get|cross|pass|have)\b.*\b(views|subscribers|followers)\b/i.exec(said) ?? /\bwhen (.+?) (?:will|would|might) (?:reach|hit|get|cross|pass|have)\b.*\b(views|subscribers|followers)\b/i.exec(said); if (reach) return `${reach[1]!.trim()} total ${reach[2]!.toLowerCase()}`;
  const what = said.replace(/^(?:(?:hey|hi|ok|okay|so|and|asku|now|please|tell me|do you know|can you tell me|i want to know|find out|check)[, ]+)+/i, '').trim(); return what.split(/\s+/).length >= 2 ? what.slice(0, 200) : null;
}

/** A question about the world and not about this computer or what is on its screen. Anyone can answer it without looking. */
const machine = /\b(?:apps?|windows?|tabs?|buttons?|click|screen|files?|folders?|computer|mac|pc|laptop|settings|downloads?|install|browser|page|website|menu|icon|cursor|mouse|keyboard|shortcut|email|inbox|calendar|meetings?|reminders?|notes?|excel|word|sheet|photoshop|premiere|asku|you|your)\b/i, doing = /^(?:how (?:do|can|could|should) (?:i|we|you)|how to|show me|teach me)\b/i, daily = /\b(?:cook|boil|bake|fry|make (?:tea|coffee|rice|bread|pasta|biryani|soup)|clean|stain|tie a|sleep|lose weight|learn|remove a (?:stain|scratch)|grow|save money)\b/i;
export function general(words: string): boolean {
  const said = words.trim().replace(/[?.!\s]+$/, '').replace(/^(?:(?:hey|hi|ok|okay|so|and|asku|now|please|do you know|can you tell me|i want to know|what do you think|do you think|remind me(?= (?:what|who|when|where|why|how|which)\b))[, ]+)+/i, '').replace(/\bthe words? (?=\S+ (?:means?|stands?)\b)/i, '').replace(/\bthe (?:word|meaning of(?: the word)?) /i, 'meaning of ');
  if (!/^(?:what|who|whose|when|where|which|why|how|is|are|was|were|did|does|do|can|could|should|will|would|explain|define|describe|tell me|recommend)\b/i.test(said) || said.split(/\s+/).length < 3) return false;
  const rest = said.replace(/^(?:how (?:(?:long|much|many|often|far) (?:[a-z]+ )?)?(?:do|can|could|should) (?:i|we)|should i)\b/i, '').replace(/\blike i(?:['’]?m| am)\b.*$/i, '');
  if (machine.test(said) || near.test(rest) || /\b(?:it|its|this|that|these|those|he|she|him|they|them|here|there|(?:this|that|which|the|first|second|last|next|other|another) ones?|above|below|i|we|us|me)\b/i.test(rest.replace(/^(?:tell|explain to) me /i, ''))) return false;
  return !doing.test(said) || daily.test(said);
}
