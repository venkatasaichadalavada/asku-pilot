/** The sentence clearly goes on: "can you open", "search for", "a poster with a". */
/** People say an address as "sai at the rate gmail dot com", and speech recognition writes that down in many ways. */
export function spokenAddress(text: string): string {
  // A name before its number is written down with spaces in it.
  return joinName(text.replace(/(\d|\b(?!Look|Check|Open|Sign|Log|Mail|Arrive|Start|Point)\p{Lu}\p{L}+),?\s+at\s+(?=(?:gmail|yahoo|outlook|hotmail|icloud|rediffmail|protonmail)(?:\.| dot )\w)/gu, '$1@').replace(/\s*(?:@|\bat)\s*(?:the\s*)?rate(?:\s+of)?\s*(?=[a-z0-9-]+(?:\.|\s+dot\s+)[a-z]{2,})/gi, '@').replace(/(@[a-z0-9-]+)\s+dot\s+([a-z]{2,})\b/gi, '$1.$2').replace(/([\w.+-]+)\s*@\s*(?=[a-z0-9-]+\.[a-z]{2,})/gi, '$1@'));
}
const joinName = (t: string) => t.replace(/\b((?:e-?mail|gmail)(?: address| id)?(?:(?: is| to| as|:))? |\bto |^)((?:\p{Lu}[\p{L}]+,? ){1,4}\d{1,6})(?=@[\w-]+\.\w{2,})/gu, (_, before: string, name: string) => before + name.replace(/[ ,]/g, '').toLowerCase());

/**
 * Which of two hearings of one sentence counts. The second one knows more words and accents, but near silence it makes sentences
 * up or says one again and again. So it has to be about as long as the first.
 */
export function clearer(first: string, second: string, silence = 0): string {
  const count = (t: string) => t.match(/[\p{L}\p{N}]+/gu)?.length ?? 0, a = count(first), b = count(second), t = second.replace(/\s+/g, ' ').trim();
  if (!b || silence > 0.6 || b * 2 < a || b > a * 1.6 + 2 || /^[\[(♪]/.test(t) || /^(?:thank you(?: (?:so much|for watching))?|thanks for watching|you|bye)[.!]*$/i.test(t)) return first;
  return t.replace(/(\d)\.(?=\d\d\b(?!\d| ?(?:percent|%|dollars?|rupees?|million|billion|crore|lakh)))/g, (m, d: string, at: number) => (/\bat \d?$/i.test(t.slice(0, at)) ? `${d}:` : m)).replace(/\.$/, '');
}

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
  // Only his name: he answers at once, and a sentence that goes on after it is a request like any other.
  if (called(text)) return 700;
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

/** What one tells a computer to do. */
const does = 'open|close|play|pause|stop|search|find|look|show|write|type|send|make|create|add|delete|remove|clear|move|put|keep|change|fill|call|message|email|remind|go|scroll|click|press|copy|paste|save|undo|turn|mute|start|run|read|tell|help|take|draw|translate|summari[sz]e|explain|check|set|book|order|buy|download|print|zoom|switch|restart|lock|calculate|unmute|minimi[sz]e|maximi[sz]e|select|cancel|continue|resume|skip|hide|quit|exit|refresh|reload|rename|share|record|connect|disconnect|install|update|enable|disable|reply|forward|repeat|edit|insert|sort|highlight|convert|upload|attach|schedule|google|text|dial|facetime|snooze|dismiss|increase|decrease|shuffle|rewind|replay';
const verb = new RegExp(`\\b(?:${does}|asku|what|who|when|where|why|how|which|can|could|is|are|do|does)\\b`, 'i');
/** Asking in Hindi or Telugu, the way the recognizer writes it: "message karo", "song pettu", "batao". */
const indian = /\b(?:kar(?:o|do|na|ke|iye|dijiye)?|khol(?:o|na|do|iye)?|bata(?:o|na|iye)?|dikha(?:o|na|iye)?|bhej(?:o|na|do|iye)?|likh(?:o|na|do|iye)?|chala(?:o|na|iye)?|baja(?:o|na|iye)?|suna(?:o|na|iye)?|laga(?:o|na|iye)?|hata(?:o|na)?|dhoond(?:o|na)?|chahiye|band|kya|kaise|kahan?|kitn[aei]|kaun|che(?:y+i?|yandi|yyandi|yava|yyu|ppu|ppandi)|chepp\w*|chup\w*|chudu|chudandi|pett(?:u|andi)?|pamp(?:u|inchu|andi)?|teru|teruv\w*|terich\w*|raa?yi|raayandi|aapu|aapandi|vethuku|vetuku|kavali|enti|ela|ekkada|eppudu|entha|evaru)\b/i;
/** Things people name when they ask for them without a verb: "Telugu songs", "dark mode", "volume up". */
const wish = /\b(?:please|songs?|music|videos?|movies?|news|weather|map|directions?|posters?|pictures?|photos?|drawings?|logos?|modes?|volume|brightness|sound|louder|quieter|bigger|smaller|faster|slower|next|previous|back|again|tabs?|windows?|pages?|screen|files?|folders?|downloads|settings|notes?|sheets?|rows?|columns?|cells?|e-?mails?|timers?|alarms?|reminders?|calendar|wi-?fi|bluetooth|camera|website|app|browser|youtube|google|amazon|netflix|spotify|whatsapp|instagram|facebook|gmail|\w+\.(?:com|org|in|net)|near me|percent|times|plus|minus|divided)\b/i;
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
/** Orders of one to three words, said whole. "Bold this" is one, "like that" in the room is not. */
const order = /^(?:please |can you |now |just |asku |and )*(?:log ?(?:out|in|off)|sign (?:out|in|up)|shut down|restart|hang up|pick up|answer|(?:bold|underline|italici[sz]e|highlight|cut|copy|paste|archive|star|pin|forward|duplicate|crop|resize|rotate|flip|share|bookmark|download|upload|submit|print|attach|rename|compress|unsubscribe from|subscribe to|dislike|erase) (?:it|this|that|them|these|here)|like (?:it|this(?: (?:video|post|one))?)|(?:un)?subscribe|dislike|(?:half|double|normal|full) speed|auto ?play (?:on|off)|(?:subtitles|captions|wi-?fi|bluetooth|dark mode|night shift) (?:on|off)|new (?:paragraph|line|page|tab|window|note|email|folder|layer)|(?:only|just) prime|(?:next|previous) (?:one|page|field|slide|tab|step)|(?:first|second|third|last) one|(?:(?:hit|press) (?:the )?)?(?:enter|return|escape|space ?(?:bar)?|backspace)|too (?:bright|dark|dim|loud|quiet|small|big|fast|slow)|(?:his|her|their|the) (?:newest|latest|oldest|best|most viewed|most popular)(?: (?:one|video))?|(?:older|newer|shorter|longer|cheaper|better) ones?|(?:choose|pick|select|tick|untick|check|uncheck|sum|filter|sort|cent(?:er|re)|indent|align|accept|reject|freeze|merge|wrap|scratch|insert|clear|remove|hide|unhide) [\w'’-]+|submit|option [a-z\d]|bold|italics?|underline|double spac(?:ed|ing)|new (?:document|doc|event|list|sheet|message|row|column|reminder)|go on|keep going|carry on|try again|say (?:that|it) again)(?: please| now)*$/i;
/** Whether some words in it ask for something, in English or the way Hindi and Telugu speakers mix it. */
export const asks = (said: string) => [verb, wish, indian].some((r) => r.test(said));
/**
 * The microphone stays on, so it also hears the room. What people say to each other or to themselves is not a request:
 * a swear word, a sentence in another language, a story, or a lone "no" or "okay" long after Asku last said something.
 */
/**
 * His name the way a recognizer writes it. The first kind is no English, so it is his name wherever a sentence begins or
 * ends. The second kind is English too ("ask you", "a school", "ASCII"), so it is his name only where a name stands and
 * words for him follow: "Ask you what's the time", never "ask you later" or "ASCII table".
 */
const odd = 'askoo|ascoo|as ?koo|as coo|ask ?koo|oscue|ask ?cue|ascue|as ku|ask ku|ascu|askyou', wordy = 'ask you|ask u|ask your|ask q|askew|asko|asco', rare = 'ask who|a school|a sku|ascii';
const hails = '(?:(?:hey|hi|hello|ok|okay|so|and|yo|yeah|yes|no|now|please|alright|all right)[, ]+)*', asked = 'what|what\'s|whats|who|who\'s|when|where|where\'s|why|how|how\'s|which|can|could|please';
const heardAtStart = new RegExp(`^(${hails})(?:(?:${odd})(?=[,.!? ]|$)|(?:${wordy})(?=[,.!? ]+(?:${does}|${asked}|is|are|was|do|does|did|will|would|have|has|i|i'm|you|there)\\b)|(?:${rare})(?=[,.!? ]+(?:${does}|${asked})\\b))[,.!? ]*(?=\\S)`, 'i');
const heardAtEnd = new RegExp(`(^|[\\s,.!?])(?:${odd}|asko|asco)((?:[, ]+(?:please|now|thanks|thank you))?[.!?]*)$`, 'i');
/** "What's the time, ask you": at the end it is his name after a comma, or where nobody is said to ask anybody. */
const askYouAtEnd = /^(.*?)([,.!?]?)\s+ask (?:you|u)((?:[, ]+(?:please|now))?[.!?]*)$/i, someoneAsks = /\b(?:i|we|they|he|she|to|will|would|can|could|did|do|does|just|not|never|always|should|may|might|must|gonna|wanna|me|and|or|then|also|let|lemme|only|ever|still|please|[a-z]+'(?:ll|d|t))$/i;
/** "Ask you, what's the time": the recognizer wrote his name as other words. Where his name stands, it is his name. */
export function hearName(said: string): string {
  let t = said.replace(heardAtStart, '$1Asku, ').replace(heardAtEnd, '$1Asku$2');
  const m = askYouAtEnd.exec(t);
  if (m && m[1]!.trim() && !/\basku\b/i.test(m[1]!) && (m[2] || !m[1]!.trim().split(/\s+/).slice(-4).some((w) => someoneAsks.test(w.replace(/’/g, "'"))))) t = `${m[1]}${m[2] || ','} Asku${m[3]}`;
  return t;
}
/** His name and nothing else, "Asku?": he is being called, and what they want comes next. */
const nameAlone = new RegExp(`^(?:(?:hey|ok|okay)[, ]+)?(?:asku|${odd}|${wordy})[\\s,.!?…]*$`, 'i');
export const called = (said: string) => nameAlone.test(said.trim());
/** Said with his name in it, also the ways a recognizer writes it down. */
export const named = (said: string) => /\b(?:asku|ascii pilot)\b/i.test(hearName(said.trim()));
const nameWithin = new RegExp(`(?:\\b(?:hey|ok|okay)[, ]+)?\\b(?:asku|ascii pilot|${odd})\\b[,.!?…]*`, 'gi');
/**
 * What is meant for him while a film is playing: the words from his name on, or null when nobody said it. With his name at the
 * end, "pause the video, Asku", it is the longest run of words before it that is clear by itself.
 */
export function withName(said: string, clear: (words: string) => boolean): string | null {
  const t = hearName(said.trim()), at = [...t.matchAll(nameWithin)].at(-1); if (!at) return null;
  const after = t.slice(at.index + at[0].length).trim(); if (/[\p{L}\p{N}]/u.test(after)) return `Asku, ${after}`;
  const before = t.slice(0, at.index).trim().split(/\s+/).slice(-14);
  for (let i = 0; i < before.length; i++) { const words = before.slice(i).join(' ').replace(/[,.!?]+$/, ''); if (words && clear(words)) return `Asku, ${words}`; }
  return 'Asku';
}
const filler = /^(?:(?:yeah|yes|yep|yup|ok|okay|alright|all right|hmm+|mm+|mhm|uh huh|uh+|um+|oh|ah+|ha+|(?:ha ?){2,}|wow|ugh|oops|right|sure|fine|cool|nice|great|no|nope|nah|bye|hello|hi|hey|thanks|thank you|sorry|what|really|exactly|true|correct|wait|one sec|one second|hold on|never ?mind|forget it|leave it|let it be|i see|i know|i guess|i know right|got it|makes sense|no way|of course|not really|not again|never again|maybe|maybe later|no idea|same here|same|good (?:morning|afternoon|evening|night)|see you(?: later| soon| tomorrow)?|take care|bless you|excuse me|pardon|after you|you too|you first|you take care|my bad|oh well|whatever|anyway|so anyway|by the way|guess what|you know what|long story short|to be honest|honestly|literally|basically|i swear|trust me|believe me|no problem|no worries|all good|sounds good|good idea|good job|well done|give me a (?:minute|second|sec|moment)|come here|sit down|wake up|hurry up|love you(?: too)?|miss you(?: too)?|(?:talk to|call|catch) you later|speak soon|have a (?:good|nice|great) (?:day|night|evening|one|weekend)|have fun|drive safe|sleep well|happy birthday|congratulations|congrats|all the best|best of luck|a+c+h+a+|haan|ji|theek hai|thik hai|sare|sari|avunu|ledu|kaadu)[, ]*){1,3}$/;
/** Said to oneself while working. */
const toSelf = /^(?:(?:okay|ok|so|now|right|and|oh|ah)[, ]+)*(?:there we go|here we go|that should do it|where was i|what was i (?:saying|doing)|one thing at a time|almost (?:there|done)|so (?:tired|boring|sleepy)|too much)$/;
const starts = '(?:(?:yeah|yes|yep|no|nah|so|and|but|oh|okay|ok|well|actually|bro|man|dude|sir|madam|mom|dad|see|look|listen|hello|hi|hey|never ?mind)[, ]+)*';
/** Words to a person: "you can call me directly", "I'll fix that", "was it restarted", "he said he would come". */
const toSomeone = new RegExp(`^${starts}(?:you (?:can|could|should|may|might|must|have to|need to|know|said|told|always|never)|you(?:'re| are) (?:on mute|muted|breaking up|frozen|not audible)|i'(?:ll|m|d|ve)|i (?:will|am|was|have|had|gotta|did|think|thought|guess|know|told|said|mean|meant|just|already|can|could|should|don't|didn't)|we(?:'(?:re|ll|ve|d))?\\b|(?:he|she|they)(?:'(?:s|re|ll|d|ve))?\\b|it'?s (?:like|just|not|so|too|a|the)|(?:was|were|did|has|have|had) (?:it|he|she|they|you|we|that|this)\\b|(?:is|are|does|do|will|would) (?:he|she|they)\\b|(?:call|tell|ask|text|ping|meet|see) (?:him|her|them)\\b|call your\\b)`);
const wants = /\b(?:please|i (?:(?:just|only|also|really|still|actually) )?(?:want|need|would like|wish)|i (?:have|got) to|i gotta|i'd like|we (?:need|want|would like)|can you|could you|will you|would you|for me)\b/;
/** "I have to go" wants nothing from him. */
const leaving = /\bi (?:have to|got to|gotta|need to|want to) (?:go|leave|run|head out|get going|hang up|take this)(?: now| soon| home| back)?$/;
/** Stuck with the computer, which is asking for help: "I can't find my resume", "I'm looking for the invoice". */
const stuck = /\bi (?:can't|cannot|can not|couldn't|could not) (?:find|open|access|connect|log ?in|sign ?in|figure out|see (?:the|my|any))\b|\bi(?:'m| am) (?:not able to|unable to|stuck|getting an? (?:error|message|warning))\b|\bi (?:have|got) an error\b|\bi(?:'ll| will|'m going to| am going to) (?:dictate|tell you what to)\b|\bi (?:don't|do not) know (?:how to|where (?:my|the|it|i))\b|\bi(?:'m| am) (?:looking for|searching for|trying to)\b|\bi have a (?:question|doubt|problem|request)\b|\bi was (?:wondering|asking)\b|\bi (?:had )?(?:told|asked) you to\b/;
/** About what the computer shows or plays: "it's too loud", "that's not right", "it's the wrong one". */
const complaint = /^(?:it'?s|it is|this is|that'?s|that is) (?:(?:still|way|a bit|a little|much) )?(?:(?:too|so|very) (?:loud|quiet|bright|dark|dim|small|big|large|tiny|fast|slow|low|high|soft|long|short)|(?:the )?wrong|not (?:working|playing|loading|opening|connecting|sending|showing|saving|responding|right|correct|what i|the (?:right|one))|still (?:loading|playing|open|running|downloading))\b/;
/** "You can close it now": told to him the polite way. With "me" or "him" in it, it is for a person. */
const youDo = new RegExp(`^${starts}you (?:can|could|should|may|need to|have to|must) (?:now |just |also )?(?:open|close|stop|send|scroll|delete|save|continue|play|pause|skip|remove|type|click|press|submit|post|print|mute|unmute|cancel|undo|search|show|turn|switch|restart|download|copy|paste)\\b`), aPerson = /\b(?:me|him|her|them|us|he|she|they|his|their|we|your|yourself)\b/;
/** "Call him on WhatsApp" names where, which only he can do. */
const through = /^(?:call|tell|ask|text|ping|message) (?:him|her|them)\b.*\b(?:whatsapp|e-?mail|gmail|mail|sms|imessage|slack|teams|telegram|signal|facetime|instagram|messenger|linkedin|notes?|zoom|skype|discord)\b/;
/** "I'm late, text Maya": what follows the comma is the request. */
const thenDoes = new RegExp(`^(?:(?:so|and|then|please|just|now)\\s+)*(?:${does})\\b`);
/** Asking how it went, which he may be asked any time: "did you send the email", "has it finished downloading". */
const checksUp = /^(?:(?:so|and|but|okay|ok|hey)[, ]+)*(?:(?:did|have) you (?:send|sent|find|found|save|saved|open|opened|finish|finished|do it|done it|book|booked|order|ordered|download|downloaded|reply|replied|email|emailed|message|messaged|delete|deleted|post|posted|pay|paid|check|checked)\b|(?:did|has|is) it (?:work|worked|go through|gone through|send|sent|save|saved|finish|finished|done|ready|download|downloaded|downloading|upload|uploaded)\b)/;
const forHim = (t: string) => wants.test(t) && !leaving.test(t) || stuck.test(t) || checksUp.test(t) || complaint.test(t) || youDo.test(t) && !aPerson.test(t) || through.test(t) || t.split(/[,;.?!]\s+/).slice(1).some((c) => thenDoes.test(c) && !toSomeone.test(c));
/** Words that are plainly for another person, or for nobody. With his name in them they are for him after all. */
export const aside = (said: string) => { const t = bare(said); return !named(t) && (filler.test(t) || toSelf.test(t) || toSomeone.test(t) && !forHim(t)); };
/** Asked or put right a moment after he did something: "did you send it", "I said Hyderabad", "I meant the other one". */
const followUp = /^(?:(?:so|and|but|okay|ok|wait|hey|no|yes|yeah)[, ]+)*(?:(?:did|have|were|are) you|(?:did|has|is) it|was that|i (?:said|meant|mean(?! (?:it|i|he|she|we|they|you|if|like|come on|seriously)\b)|think (?:it|you|this|that)|did(?:n't| not) (?:ask|say|mean)|asked for|told you|already told you))\b/;
/**
 * In a call the person talks to the other side all the time. There, only what names him is for him.
 */
export const inCall = (app: string, window: string) => /^(?:facetime|zoom(?:\.us)?|microsoft teams|teams|webex|skype|discord|whatsapp|telegram|signal|slack|google meet)$/i.test(app.trim()) && !/^(?:whatsapp|telegram|signal|slack|discord)$/i.test(app.trim()) || /\b(?:meet\.google\.com|google meet|zoom meeting|huddle|is calling|on a call|video call|voice call|in call)\b|^meet [-–] /i.test(window);
/** A voice from a video or a text read out: a long sentence that tells something, where no part begins as an order, a question or a wish. */
const opens = new RegExp(`(?:^|[,;.?!] |\\b(?:and|then|to|asku|please|so|now|but|first|also|just) )(?:please |just |also |then |now )*(?:${does}|${asked}|is|are|do|does|did|will|would|should|let|use|bring|leave|pick|choose|wake|log|sign)\\b`);
const narrated = (t: string) => t.split(' ').length >= 9 && !named(t) && !wish.test(t) && !telling.test(t) && !opens.test(t) && !wants.test(t) && !indian.test(t) && !forHim(t) && !/@|\b(?:i|i'm|i've|my|me|you|your)\b/.test(t);
export function chatter(said: string, sinceAnswer: number, asked = false, call = false): boolean {
  const t = bare(said), recent = sinceAnswer < 45_000;
  if (onlySwearing(t)) return true; if (order.test(t) && (!call || named(t))) return false;
  // He just asked something, so a row of names may well be the answer.
  if (recent && asked) return false;
  if (call && !named(t)) return true;
  // Seconds after he did something, a "no" or a remark is about that. Later, words to a person are words to a person.
  if (sinceAnswer > 8_000 && aside(t) && !(recent && followUp.test(t) && !/\b(?:him|her|them|he|she|they|his|their)\b/.test(t))) return true;
  // A name called out twice is somebody in the room.
  if (gibberish(t) || narrated(t) || /^(\S{3,}),? \1$/.test(t) && !asks(t) && !named(t)) return true;
  // Right after he did something, "what the hell is this" is about that.
  if (recent) return false;
  return grumbling.test(t) || telling.test(t) && !asks(t) && !/\b(?:want|need|would like|wish|prefer)\b/.test(t) && !forHim(t) || t.split(/\s+/).length <= 2 && !asks(t);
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

/**
 * What they said also stands in the text box in front, so it was dictated there, for whoever reads that box: a chat,
 * another assistant, a document. Two recognizers hear a little differently, so most of the words is enough.
 */
export function dictated(said: string, field: string): boolean {
  const words = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, ' ').split(/\s+/).filter((w) => w.length > 2);
  const mine = words(said); if (mine.length < 4) return false;
  const theirs = new Set(words(field.slice(-Math.max(600, said.length * 4))));
  return mine.filter((w) => theirs.has(w)).length / mine.length >= 0.6;
}

// What people say on the way to what they want: "Oh, one more thing, Asku. I forgot. Open your settings."
const shortStart = "o+h|a+h|u+m+|u+h+|hm+|so|ok|okay|asku|hey asku|hi asku|ok asku|okay asku";
const sentenceStart = `${shortStart}|well|right|alright|all right|hey|hi|hello|yeah|yes|listen|look|wait|sorry|actually|also|and|now|then|(?:(?:and |oh |just |but )?(?:one|1) (?:more|last|other|final) thing|another thing|(?:and )?(?:the )?last thing|(?:oh )?by the way|before i forget|(?:i|i've|i have)(?: just)? (?:almost |nearly |completely |totally )?(?:forgot|forgotten)(?: (?:something|one thing|to (?:say|ask|mention|tell you)(?: (?:this|something))?))?|(?:i )?(?:almost|nearly) forgot|i just remembered|that reminds me|while (?:you're|you are|we're|we are|i'm|i am) at it|(?:one |a )?quick (?:one|thing|question|favou?r)|real quick|if you don't mind|(?:thanks|thank you|great|good|nice|perfect|cool|lovely)(?: asku)?)(?: asku)?`;
const offlineSaid = "(?:i'm|i am|we're|we are|it's|it is)(?: (?:still|now|currently|completely))? offline(?: (?:now|here|right now|again))?|(?:there's|there is|i have|i've got|we have|i got|got) no (?:internet|wi-?fi|connection|network|signal)(?: (?:here|now|right now|again))?|(?:the|my) (?:internet|wi-?fi|connection|network) (?:is|went|has gone|is still) (?:down|off|out|gone|dead)|no (?:internet|wi-?fi)(?: (?:here|now|right now))?|off-?line";
const startA = new RegExp(`^(?:${shortStart})(?:[\\s,.!;:…-]+|$)`, 'i'), startB = new RegExp(`^(?:${sentenceStart})(?:\\s*[,.!;:…-]+\\s*|$)`, 'i'), startOff = new RegExp(`^(?:${offlineSaid})(?:\\s*[,.!;:…-]+\\s*(?:(?:so|and|but)[, ]+)?|$)`, 'i');
/**
 * The request without the talk before it. `named` when his name was in what went, `offline` when they said there is
 * no internet. Only whole phrases from a short list go, and only when a request is left: "I forgot my password" stays.
 */
export function toThePoint(said: string): { text: string; named: boolean; offline: boolean } {
  // "Off-line off-line open camera", said twice without a pause, is the same as "offline, open camera".
  let s = said.trim().replace(/’/g, "'").replace(/^off-?line(?:[\s,.]+off-?line)+[\s,.]+/i, 'offline, '), name = false, offline = false, phrase = false;
  for (let i = 0; i < 12; i++) {
    const off = startOff.exec(s), m = off ?? startB.exec(s) ?? startA.exec(s); if (!m || m[0].length >= s.length) break;
    if (off) offline = true; else if (/\basku\b/i.test(m[0])) name = true; if (off || / /.test(m[0].replace(/[\s,.!;:…-]+$/, '').replace(/\basku\b/i, '').trim())) phrase = true;
    s = s.slice(m[0].length).trim();
  }
  // "Can you still turn my notes into a list?" after "I'm offline" asks for it, not whether it could be done.
  if (offline) s = s.replace(/^(?:(?:but |so |and )?(?:can|could|will|would) you (?:still|anyway|even so|nevertheless)(?: (?:please|just|go ahead and|manage to|try to))?|(?:please )?still) /i, '');
  if (!phrase && !offline) return { text: said.trim(), named: named(said), offline: false };
  s = s.charAt(0).toUpperCase() + s.slice(1);
  return { text: name ? `Asku, ${s.charAt(0).toLowerCase() === s.charAt(0) ? s : /^(?:I|I'[a-z]+)\b/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1)}` : s, named: name, offline };
}

const bye = "(?:(?:i think |i guess |i believe |ok(?:ay)? |so |and |well |alright |all right )*(?:that's|that is|that'll be|that will be|this is|we're|we are|i'm|i am)(?: about)? (?:all|it|everything|done|finished)(?: i (?:need|needed|wanted))?(?: (?:for|from) (?:today|now|tonight|the day|the moment|me))?|(?:nothing|no) (?:else|more)(?: for (?:today|now|tonight))?|(?:good ?)?bye(?: bye)?(?: for now)?|good ?night|see you(?: (?:later|soon|tomorrow|then))?|(?:talk|speak) to you (?:later|tomorrow|soon)|(?:have a (?:good|nice|great) (?:night|evening|day|one|weekend))|i'm (?:off|leaving|going)(?: (?:now|home|to bed))?)";
const rest = "(?:(?:(?:now |so |and |then )?(?:you can|you may|you should|go and|go|please|time to|feel free to) )?(?:take a (?:rest|break|nap)|get some rest|have a rest|rest(?: now| a bit| for a while)?|relax(?: now)?|go (?:to|back to) (?:rest|sleep|bed)|stand down|sign off|call it a (?:day|night))|(?:you can|you may) (?:sleep|go|stop|stop listening)(?: now)?|(?:go to sleep|sleep well|sleep tight))(?: (?:now|for today|for now|for tonight|then))?";
const kind = "(?:(?:thanks|thank you)(?: (?:so much|a lot|very much|for (?:today|everything|your help|the help)))?|(?:good|great|nice) (?:job|work)(?: today)?|well done|you (?:did|were) (?:great|well|good)(?: today)?)";
/** "I think that's all for today. You can take a rest, Asku.": a friendly goodbye and nothing to do. `toHim` when it is said to him and to no one else in the room. */
export function farewell(said: string): { toHim: boolean } | null {
  const t = hearName(said.trim()).toLowerCase().replace(/’/g, "'"), parts = t.split(/[.!?;…]+|,(?= *(?:you|asku|thanks|thank|bye|good|see|take|go|rest|have|i'm|that))/).map((p) => p.replace(/[,]+/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean); if (!parts.length || parts.length > 5 || t.length > 140) return null;
  let leave = false, you = false, name = false;
  for (const raw of parts) {
    const p = raw.replace(/^(?:(?:hey|ok|okay|oh|so|well|and|alright) )*asku\b ?| ?\basku$/g, '').trim(); if (p !== raw) name = true; if (!p) continue;
    if (new RegExp(`^${rest}$`).test(p)) { leave = true; you ||= /\byou\b|^(?:take|get|have|rest|relax|go|stand|sign)\b/.test(p); }
    else if (new RegExp(`^${bye}$`).test(p)) leave = true;
    else if (!new RegExp(`^${kind}$`).test(p)) return null;
  }
  return leave ? { toHim: name || you } : null;
}
