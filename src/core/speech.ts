/** The sentence clearly goes on: "can you open", "search for", "a poster with a". */
/** People say an address as "sai at the rate gmail dot com", and speech recognition writes that down in many ways. */
export function spokenAddress(text: string): string {
  return text.replace(/\s*(?:@|\bat)\s*(?:the\s*)?rate(?:\s+of)?\s*(?=[a-z0-9-]+(?:\.|\s+dot\s+)[a-z]{2,})/gi, '@').replace(/(@[a-z0-9-]+)\s+dot\s+([a-z]{2,})\b/gi, '$1.$2').replace(/([\w.+-]+)\s*@\s*(?=[a-z0-9-]+\.[a-z]{2,})/gi, '$1@');
}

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
  return words <= 5 ? 2700 : 2300;
}

/** Only a beginning, such as "can you open", said and then left. "Press play" is short but whole. */
export const abandoned = (said: string) => dangling.test(said) && said.trim().split(/\s+/).length <= 3 && !/^(press|hit|click|tap)\b/i.test(said.trim());
