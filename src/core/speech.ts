/** The sentence clearly goes on: "can you open", "search for", "a poster with a". */
export const dangling = /(^|\s)(open|play|find|search|look|go|for|to|the|a|an|and|or|with|in|on|at|of|by|my|your|his|her|their|this|that|from|about|called|named|make|create|design|write|send|put|add|change|move|please|can you|could you|will you|i want|i need|so|like|then|but|because|if|when|is|are|um+|uh+)[.…,]*$|,\s*$/i;

/**
 * How long to stay silent before acting, in milliseconds. A command that is already complete runs almost at once. A
 * sentence that is not finished gets time to think. Everything else gets a comfortable pause.
 */
export function pauseAfter(said: string, complete: boolean): number {
  if (dangling.test(said)) return 6000;
  if (complete) return 450;
  // A short beginning often has more to come: "make a poster", then for what.
  return said.trim().split(/\s+/).length <= 5 && !/^(yes|no|stop|cancel|continue|go on|done|ok(ay)?|thanks|thank you)\b/i.test(said.trim()) ? 2700 : /^(yes|no|stop|cancel|continue|go on|ok(ay)?)\b/i.test(said.trim()) && said.trim().split(/\s+/).length <= 3 ? 600 : 2300;
}
