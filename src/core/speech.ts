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
 * sentence that is not finished gets time to think. Everything else gets a comfortable pause.
 */
export function pauseAfter(said: string, complete: boolean): number {
  const text = said.trim(), words = text.split(/\s+/).length;
  // A whole answer by itself: "yes", "stop", "go on".
  if (/^(yes|no|stop|cancel|continue|go on|ok(ay)?)[.!…]*$/i.test(text)) return 600;
  if (dangling.test(text)) return 6000;
  if (complete) return 450;
  // "Turn it on" is finished, "write a letter about" is not. A little longer settles it.
  if (/\b(this|that|in|on|at|of|his|her|from|about)[.…,]*$/i.test(text)) return 3000;
  // A short beginning often has more to come: "make a poster", then for what.
  return words <= 5 ? 3400 : 3100;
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
/**
 * The microphone stays on, so it also hears the room. What people say to each other or to themselves is not a request:
 * a swear word, or a lone "no" or "okay" long after Asku last said something.
 */
export function chatter(said: string, sinceAnswer: number): boolean {
  const t = said.trim().replace(/[.!?,…]+$/g, '').toLowerCase();
  if (/^(?:oh |ah |man |bro )*(?:what the (?:hell|heck|fuck|f\w*)|oh my god|oh god|my god|omg|shit|damn(?: it)?|fuck(?: (?:it|this|off))?|for god.?s sake|seriously|come on|you know|i mean|let me see|let.?s see)(?: (?:man|bro|is this|is that|happened))?$/.test(t)) return true;
  if (sinceAnswer < 45_000) return false;
  return t.split(/\s+/).length <= 2 && !verb.test(t);
}
/** Goes along with what an open microphone heard, for models that can judge it. */
export const heardNote = '\n\n(An open microphone heard this. If it is clearly not meant for you, such as part of a talk with someone else or a fragment that asks for nothing, do nothing and answer with the one word NOTHING. If it makes sense as a request, do it.)';
export const notForAsku = (reply: string) => /^\W*NOTHING\W*$/.test(reply);
