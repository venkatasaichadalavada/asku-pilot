/**
 * Ready-drawn characters and things, so that a drawing never has a floating ear.
 * Every piece is drawn in its own box of 400 by 400, facing right or forward, standing on y = 390 with its middle at x = 200.
 */
export interface Look {
  /** Main and second color, as #rrggbb. Each piece has good ones of its own. */
  color?: string; second?: string;
  mood?: 'happy' | 'calm' | 'sad' | 'surprised' | 'angry' | 'asleep';
  pose?: 'sitting' | 'standing' | 'waving' | 'walking' | 'jumping';
  /** A name from `held` in things.ts, drawn in the hands or paws. */
  holds?: string;
  /** Names from `worn`: glasses, scarf, hat, crown, bow, headphones. */
  wears?: string[];
}
/** `id` is unique in the drawing: start every gradient and clip id with it. */
export type Piece = (look: Look, id: string) => string;
