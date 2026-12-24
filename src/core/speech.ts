/** The sentence clearly goes on: "can you open", "search for", "a poster with a". */
/** People say an address as "sai at the rate gmail dot com", and speech recognition writes that down in many ways. */
export function spokenAddress(text: string): string {
  // A name before its number is written down with spaces in it.
  return joinName(text.replace(/(\d|\b(?!Look|Check|Open|Sign|Log|Mail|Arrive|Start|Point)\p{Lu}\p{L}+),?\s+at\s+(?=(?:gmail|yahoo|outlook|hotmail|icloud|rediffmail|protonmail)(?:\.| dot )\w)/gu, '$1@').replace(/\s*(?:@|\bat)\s*(?:the\s*)?rate(?:\s+of)?\s*(?=[a-z0-9-]+(?:\.|\s+dot\s+)[a-z]{2,})/gi, '@').replace(/(@[a-z0-9-]+)\s+dot\s+([a-z]{2,})\b/gi, '$1.$2').replace(/([\w.+-]+)\s*@\s*(?=[a-z0-9-]+\.[a-z]{2,})/gi, '$1@'));
}
const joinName = (t: string) => t.replace(/\b((?:e-?mail|gmail)(?: address| id)?(?:(?: is| to| as|:))? |\bto |^)((?:\p{Lu}[\p{L}]+,? ){1,4}\d{1,6})(?=@[\w-]+\.\w{2,})/gu, (_, before: string, name: string) => before + name.replace(/[ ,]/g, '').toLowerCase());

export const dangling = /(^|\s)(open|play|find|search|look|go|for|to|the|a|an|and|or|with|by|my|your|their|called|named|make|create|design|write|send|put|add|change|move|please|can you|could you|will you|i want|i need|so|like|then|but|because|if|when|is|are|um+|uh+)[.…,]*$|,\s*$/i;

/**
 * How long to stay silent before acting, in milliseconds. A command that is already complete runs almost at once. A
 * sentence that is not finished gets time to think. `near` is a longer one that is clear by itself and can still be joined
 * with what follows. Everything else gets a comfortable pause.
 */
export function pauseAfter(said: string, complete: boolean, near = false): number {
  const text = said.trim(), words = text.split(/\s+/).length;
  // A whole answer by itself: "yes", "stop", "go on".
  if (/^(yes|no|stop|cancel|continue|go on|ok(ay)?)[.!…]*$/i.test(text)) return 600;
  if (dangling.test(text)) return 6000;
  if (complete) return 450;
  // "Turn it on" is finished, "write a letter about" is not. A little longer settles it.
  if (/\b(this|that|in|on|at|of|his|her|from|about)[.…,]*$/i.test(text)) return 3000;
  if (near) return 800;
  // Whoever goes on after this is still heard as one sentence (see Pilot.request), so nobody waits for long.
  // A short beginning often has more to come: "make a poster", then for what.
  return words <= 5 ? 2200 : 1500;
}

/** "…and search for cats", "with a blue background": this goes on from what was said a moment ago. */
export const goesOn = (said: string) => /^(?:and|then|also|plus|or|but|so that|because|with|without|for|to|on|in|at|from|about|of|by|using|under|over|between|that|which|who|whose|where|when|while|until|after|before|as|like|saying|named|called|titled|not|maybe|actually|instead|except|including|especially|only|please)\b/i.test(said.trim()) && !/^(?:to be|in general|for example what)\b/i.test(said.trim());

/** Tells a voice from the room it is in, by how much louder it is than the quiet moments. */
export class Voice {
  private floor = 0.15;
  at = 0;
  hear(level: number, now = Date.now()): void {
    this.floor += (level - this.floor) * (level < this.floor ? 0.3 : 0.004);
    if (level > this.floor + 0.16 && level > 0.2) this.at = now;
  }
}

/** Only a beginning, such as "can you open", said and then left. "Press play" is short but whole. */
export const abandoned = (said: string) => dangling.test(said) && said.trim().split(/\s+/).length <= 3 && !/^(press|hit|click|tap)\b/i.test(said.trim());

const verb = /\b(?:open|close|play|pause|stop|search|find|look|show|write|type|send|make|create|add|delete|remove|clear|move|put|keep|change|fill|call|message|email|remind|go|scroll|click|press|copy|paste|save|undo|turn|mute|start|run|read|tell|help|take|draw|translate|summari[sz]e|explain|check|set|book|order|buy|download|print|zoom|switch|restart|lock|calculate|asku|what|who|when|where|why|how|which|can|could|is|are|do|does)\b/i;
/** Asking in Hindi or Telugu, the way the recognizer writes it: "message karo", "song pettu", "batao". */
const indian = /\b(?:kar(?:o|do|na|ke|iye|dijiye)?|khol(?:o|na|do|iye)?|bata(?:o|na|iye)?|dikha(?:o|na|iye)?|bhej(?:o|na|do|iye)?|likh(?:o|na|do|iye)?|chala(?:o|na|iye)?|baja(?:o|na|iye)?|suna(?:o|na|iye)?|laga(?:o|na|iye)?|hata(?:o|na)?|dhoond(?:o|na)?|chahiye|band|kya|kaise|kahan?|kitn[aei]|kaun|che(?:y+i?|yandi|yyandi|yava|yyu|ppu|ppandi)|chepp\w*|chup\w*|chudu|chudandi|pett(?:u|andi)?|pamp(?:u|inchu|andi)?|teru|teruv\w*|terich\w*|raa?yi|raayandi|aapu|aapandi|vethuku|vetuku|kavali|enti|ela|ekkada|eppudu|entha|evaru)\b/i;
/** Things people name when they ask for them without a verb: "Telugu songs", "dark mode", "volume up". */
const wish = /\b(?:please|songs?|music|videos?|movies?|news|weather|map|directions?|posters?|pictures?|photos?|drawings?|logos?|modes?|volume|brightness|sound|louder|quieter|next|previous|back|again|tabs?|windows?|pages?|screen|files?|folders?|downloads|settings|notes?|sheets?|rows?|columns?|cells?|e-?mails?|timers?|alarms?|reminders?|calendar|wi-?fi|bluetooth|camera|website|app|browser|youtube|google|amazon|netflix|spotify|whatsapp|instagram|facebook|gmail|\w+\.(?:com|org|in|net)|near me|percent|times|plus|minus|divided)\b/i;
/** Small words of English. A sentence of four words or more without any of them was not English. */
const english = /\b(?:the|an?|to|in|of|for|with|without|and|or|not|no|yes|it|its|this|that|these|those|my|me|i|you|your|we|us|he|she|his|her|they|them|their|on|at|from|as|by|about|but|if|so|because|was|were|be|been|am|have|has|had|will|would|should|all|some|any|one|two|three|first|second|third|last|more|less|bigger|smaller|longer|shorter|better|other|same|red|blue|green|black|white|yellow|orange|pink|dark|light|today|tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|am|pm)\b/i;

const lead = '(?:oh|ah|ugh|man|bro|dude|yaar|arre|no|asku|and)', swear = "(?:what (?:the|da) (?:hell|heck|fuck|f\\w*)|wtf|oh my (?:god|goodness)|oh god|my god|omg|(?:holy )?shit|bull ?shit|damn(?: it)?|dammit|goddamn(?: it)?|crap|bloody hell|for (?:god|fuck|heaven).?s sake|jesus(?: christ)?|fuck(?: (?:it|this|that|off|you))?|fucking hell|seriously|come on|you know|i mean|let me see|let.?s see|this sucks)";
const swearing = new RegExp(`^(?:${lead}[, ]+)*${swear}(?:[,.! ]+(?:${lead}|${swear}|again|really))*$`, 'i');
const grumbling = new RegExp(`^(?:${lead}[, ]+)*(?:${swear}[, ]*)(?:(?:is|was) (?:this|that|it|going on|happening|wrong(?: with (?:this|that|it|you|him|her|them))?)|happened|(?:are|were) you (?:doing|saying|talking about)|(?:is )?(?:he|she|they|it) (?:doing|saying)|did you (?:just )?(?:do|say))(?: (?:now|here|again|${lead}))*$`, 'i');
/** Telling somebody something: "yeah he was there with us". */
const telling = /^(?:(?:yeah|yes|yep|no|nah|so|and|but|oh|okay|ok|well|actually|bro|man)[, ]+)*(?:i|he|she|we|you|they|it|there|that|this)(?:'(?:s|re|m|ll|d|ve)| (?:was|were|wasn't|weren't|had|has|have|am|will|would|just|never|also|really|got|went|came|said|told|thought|think|know|knew|guess|saw|did))\b/;
const bare = (said: string) => said.trim().replace(/[’]/g, "'").replace(/[.!?,…]+$/g, '').replace(/\s+/g, ' ').toLowerCase();
/** A swear word and nothing else. That is never for Asku, not even while he works. */
export const onlySwearing = (said: string) => swearing.test(bare(said));
/** Another language, which the recognizer wrote down as names and nonsense: nothing in it asks for anything. */
export function gibberish(said: string): boolean {
  const t = bare(said); if (/[^\p{Script=Latin}\p{N}\p{P}\p{S}\s]/u.test(t)) return false;
  return t.split(' ').length >= 4 && !asks(t) && !english.test(t) && !/@|\d{3}/.test(t);
}
/** Whether some words in it ask for something, in English or the way Hindi and Telugu speakers mix it. */
export const asks = (said: string) => [verb, wish, indian].some((r) => r.test(said));
/**
 * The microphone stays on, so it also hears the room. What people say to each other or to themselves is not a request:
 * a swear word, a sentence in another language, a story, or a lone "no" or "okay" long after Asku last said something.
 */
/** "Ask you, what's the time": the recognizer wrote his name as two words. At the start of what was said, it is his name. */
export const hearName = (said: string) => said.replace(/^((?:(?:hey|hi|hello|ok|okay|so|and|yo)[, ]+)*)(?:ask you|ask u|askoo|asko|as ku|ask who|askew|a ?sku)(?=[,.!? ]|$)[,.!? ]*(?=\S)/i, '$1Asku, ');
/** Said with his name in it, also the ways a recognizer writes it down. */
export const named = (said: string) => /\b(?:asku|askoo|asko|ask you|as ku|ascii pilot|asku pilot)\b/i.test(said) && !/\b(?:i|we|they|he|she) (?:will |would |can |could |did |do |just )?ask you\b/i.test(said);
const filler = /^(?:(?:yeah|yes|yep|yup|ok|okay|hmm+|mm+|uh+|um+|oh|right|sure|fine|cool|nice|great|no|nope|nah|bye|hello|hi|hey|thanks|thank you|sorry|what|really|exactly|true|correct|wait|one sec|one second|hold on|never ?mind|forget it|leave it|let it be)[, ]*){1,3}$/;
/** Words to a person: "you can call me directly", "I'll fix that", "was it restarted", "he said he would come". */
const toSomeone = /^(?:(?:yeah|yes|yep|no|nah|so|and|but|oh|okay|ok|well|actually|bro|man|dude|sir|madam|mom|dad|see|look|listen|never ?mind)[, ]+)*(?:you (?:can|could|should|may|might|must|have to|need to|know|said|told|always|never)|i'(?:ll|m|d|ve)|i (?:will|am|was|have|had|did|think|thought|guess|know|told|said|mean|just|already|can|could|should|don't|didn't)|we(?:'(?:re|ll|ve|d))?\b|(?:he|she|they)(?:'(?:s|re|ll|d|ve))?\b|it'?s (?:like|just|not|so|too|a|the)|(?:was|were|did|has|have|had) (?:it|he|she|they|you|we|that|this)\b|(?:call|tell|ask|text|ping|meet|see) (?:him|her|them)\b|call your\b)/;
const wants = /\b(?:please|i (?:want|need|would like|wish)|i (?:have|got) to|i gotta|i'd like|can you|could you|will you|would you|for me)\b/;
/** Words that are plainly for another person, or for nobody. With his name in them they are for him after all. */
export const aside = (said: string) => { const t = bare(said); return !named(t) && (filler.test(t) || toSomeone.test(t) && !wants.test(t)); };
/**
 * In a call the person talks to the other side all the time. There, only what names him is for him.
 */
export const inCall = (app: string, window: string) => /^(?:facetime|zoom(?:\.us)?|microsoft teams|teams|webex|skype|discord|whatsapp|telegram|signal|slack|google meet)$/i.test(app.trim()) && !/^(?:whatsapp|telegram|signal|slack|discord)$/i.test(app.trim()) || /\b(?:meet\.google\.com|google meet|zoom meeting|huddle|is calling|on a call|video call|voice call|in call)\b|^meet [-–] /i.test(window);
export function chatter(said: string, sinceAnswer: number, asked = false, call = false): boolean {
  const t = bare(said), recent = sinceAnswer < 45_000;
  if (onlySwearing(t)) return true;
  // He just asked something, so a row of names may well be the answer.
  if (recent && asked) return false;
  if (call && !named(t)) return true;
  // Seconds after he did something, a "no" or a remark is about that. Later, words to a person are words to a person.
  if (sinceAnswer > 8_000 && aside(t)) return true;
  if (gibberish(t)) return true;
  // Right after he did something, "what the hell is this" is about that.
  if (recent) return false;
  return grumbling.test(t) || telling.test(t) && !asks(t) && !/\b(?:want|need|would like|wish|prefer)\b/.test(t) || t.split(/\s+/).length <= 2 && !verb.test(t) && !indian.test(t);
}
/** Goes along with what an open microphone heard, for models that can judge it. */
export const heardNote = '\n\n(An open microphone heard this. If it is clearly not meant for you, such as part of a talk with someone else or a fragment that asks for nothing, do nothing and answer with the one word NOTHING. If it makes sense as a request, do it.)';
export const notForAsku = (reply: string) => /^\W*NOTHING\W*$/.test(reply);
/** An answer that only says there was nothing to do. Typed words get it, a voice in the room does not. */
export function noRequest(reply: string): boolean {
  const all = reply.replace(/[*_]/g, '').replace(/[’]/g, "'").trim().split(/(?<=[.?!])\s+/).filter(Boolean);
  // Anything else in it, such as who he is, is a real answer.
  return all.some((t) => nothing.some((r) => r.test(t))) && all.every((t) => [...nothing, polite].some((r) => r.test(t)));
}
const what = '(?:instructions?|tasks?|requests?|commands?|question|action)', clear = '(?:clear|specific|actual|valid|actionable|recognizable|understandable|complete|particular)', sorry = "(?:sorry,? |i'm sorry,? (?:but )?)?(?:but )?";
const nothing = [
  new RegExp(`^${sorry}(?:i|i'm|there|your?|this|that|it|please|no|the (?:request|message|text|input|task|words?))\\b(?=.*\\b(?:without|no|not(?: \\w+){0,3}|\\w+n't(?: \\w+){0,3}|lacks?|need|provide|give me) (?:an? |any |the |more )?(?:${clear},? (?:or |and )?)+(?:\\w+ ){0,2}${what}\\b)`, 'i'),
  /^(?:please |could you |can you |so )*(?:specify|clarify|tell me|let me know|explain|say|state|describe) (?:exactly |clearly )?what (?:you (?:want|need|would like|'d like|mean|are asking)|(?:task|action)|(?:i|to) (?:should |can )?do)\b(?! to (?:write|say|call|name|send|search|type))/i,
  new RegExp(`^${sorry}(?:i (?:do not|don't|did not|didn't|cannot|can't|could not|couldn't) (?:quite )?(?:understand|make sense of|make out) (?:that|you|it|what you|(?:the|your) (?:request|message|instruction|command|task|words?|question))\\b|i'm not sure (?:what you|i understand)|(?:that|this|it) (?:does not|doesn't|did not|didn't) (?:make sense|(?:seem|appear|look).*\\b${what}))`, 'i'),
  /^(?:what (?:would|do) you (?:like|want|need)(?: me)?(?: to do| help with)?(?: \w+){0,3}\?|how can i (?:help|assist)\b.*\?)$/i,
];
const polite = /^(?:sorry\b.{0,20}|i(?:'m| am)? (?:cannot|can't|unable to) (?:perform|do|help|assist|act|take|proceed)\b.*|(?:please |could you (?:please )?|can you (?:please )?)*(?:say|try|repeat|rephrase|provide|give me)\b.{0,80})$/i;
/** While such an answer is still being written, nobody has to see it begin. */
export const mayBeNothing = (soFar: string) => /^\W*(?:NOTH|(?:I|I['’]?m|I am)\b(?: \w+['’]?\w*){0,2}$|(?:I['’]?m |I am )?(?:sorry|not sure|unable)|I (?:can|could|do|did)(?:not|n['’]?t| not)|(?:please )?(?:specify|clarify|provide|tell me)|please\b|there (?:is|was|are)\b|no (?:clear|specific)\b|what (?:would|do) you|how can i)/i.test(soFar);
