/** "Draw a red circle" in Photoshop: a plain shape on a layer of its own, with no model and no menus. */
const colors: Record<string, string> = { red: 'E53935', blue: '1E63E9', green: '2E9E4F', yellow: 'FFD21F', orange: 'FB8C00', purple: '7B3FE4', violet: '7B3FE4', pink: 'F06292', black: '111111', white: 'FFFFFF', grey: '8A8A8A', gray: '8A8A8A', brown: '7A4B2A', gold: 'D4A017', golden: 'D4A017', silver: 'BFC4CA', cyan: '00BCD4', teal: '00897B', maroon: '7F1D2D', navy: '14285A', turquoise: '2EC4B6', magenta: 'D81B9A', lime: 'A4D41F', cream: 'FFF4D6', beige: 'E8D9B8' };
const kinds: Record<string, string> = { circle: 'circle', ball: 'circle', dot: 'circle', round: 'circle', oval: 'oval', ellipse: 'oval', square: 'square', box: 'square', rectangle: 'rectangle', triangle: 'triangle', star: 'star', diamond: 'diamond', heart: 'heart', line: 'line' };
const sizes: Record<string, number> = { tiny: 0.12, small: 0.2, little: 0.2, medium: 0.4, big: 0.62, large: 0.62, huge: 0.82, giant: 0.82 };
export interface Shape { kind: string; color: string; said: string; size: number; x: number | null; y: number | null }

/** The shapes they asked for, or null when anything in the words is more than that. */
export function readShapes(words: string): { shapes: Shape[]; named: boolean } | null {
  let s = words.toLowerCase().replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim(), named = false;
  s = s.replace(/^(?:(?:hey|asku|please|can you|could you|will you|now|ok|okay|and|then)[, ]+)*/, '').replace(/^(?:open|start|launch|go to|use) (?:adobe )?photoshop(?:,? (?:and|then|and then))? /, () => { named = true; return ''; }).replace(/ (?:in|on|inside|with|using) (?:adobe )?photoshop$/, () => { named = true; return ''; }).replace(/ (?:for me|please)$/, '');
  const m = /^(?:draw|make|add|create|put|paint|sketch)(?: me)? (.+)$/.exec(s); if (!m) return null;
  const parts = m[1]!.split(/,? and (?:then )?(?:(?:draw|make|add|put) )?|, /), shapes: Shape[] = [], amount: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, another: 1, the: 1 };
  const word = Object.keys(colors).join('|'), size = Object.keys(sizes).join('|'), kind = Object.keys(kinds).filter((k) => k !== 'round').join('|');
  const one = new RegExp(`^(?:(${Object.keys(amount).join('|')}|\\d) )?(?:(?:very |nice |simple |plain |filled |solid )*(${size}) )?(?:(?:light|dark|bright) )?(?:(${word}) )?(?:(${size}) )?(?:colou?red )?(${kind})(?:s|es)?(?: (?:in|of|with) (?:the )?(?:colou?r )?(${word})(?: colou?r)?)?(?: (?:shape))?(?: (?:in|at|on|to) (?:the )?(very middle|middle|cent(?:er|re)|top left|top right|bottom left|bottom right|top|bottom|left|right)(?: corner| side)?(?: of (?:it|the (?:page|canvas|picture|screen|image)))?)?$`);
  for (const p of parts) {
    const f = one.exec(p.trim()); if (!f) return null; const n = f[1] ? amount[f[1]] ?? Number(f[1]) : 1, where = f[7] ?? '', color = f[3] ?? f[6] ?? 'black'; if (n < 1 || shapes.length + n > 6) return null;
    for (let i = 0; i < n; i++) shapes.push({ kind: kinds[f[5]!]!, color: colors[color]!, said: `${f[2] ?? f[4] ? `${f[2] ?? f[4]} ` : ''}${color} ${f[5]}`, size: sizes[f[2] ?? f[4] ?? ''] ?? 0.4, x: !where || n > 1 ? null : /left/.test(where) ? 0.25 : /right/.test(where) ? 0.75 : 0.5, y: !where || n > 1 ? null : /top/.test(where) ? 0.25 : /bottom/.test(where) ? 0.75 : 0.5 });
  }
  // Several without a place stand next to each other, none on top of another.
  const free = shapes.filter((x) => x.x === null); free.forEach((x, i) => { x.x = (i + 1) / (free.length + 1); x.y = 0.5; if (free.length > 1) x.size = Math.min(x.size, 0.8 / free.length); });
  return { shapes, named };
}

/** Into the picture that is open, or a new white one. Each shape gets a layer named after it. */
export const shapeScript = (shapes: Shape[]) => `(function (P) {
  var units = app.preferences.rulerUnits, dialogs = app.displayDialogs; app.preferences.rulerUnits = Units.PIXELS; app.displayDialogs = DialogModes.NO;
  try {
    var fresh = !app.documents.length, doc = fresh ? app.documents.add(UnitValue(1200, 'px'), UnitValue(1200, 'px'), 72, 'Drawing', NewDocumentMode.RGB, DocumentFill.WHITE) : app.activeDocument, W = doc.width.as('px'), H = doc.height.as('px');
    for (var n = 0; n < P.length; n++) {
      var s = P[n], r = Math.min(W, H) * s.size / 2, x = W * s.x, y = H * s.y, pts = [], i, a; x = Math.max(r, Math.min(W - r, x)); y = Math.max(r, Math.min(H - r, y));
      if (s.kind === 'circle' || s.kind === 'oval') for (i = 0; i < 180; i++) { a = i * Math.PI / 90; pts.push([x + r * Math.cos(a), y + r * (s.kind === 'oval' ? 0.62 : 1) * Math.sin(a)]); }
      else if (s.kind === 'star') for (i = 0; i < 10; i++) { a = -Math.PI / 2 + i * Math.PI / 5; pts.push([x + r * (i % 2 ? 0.42 : 1) * Math.cos(a), y + r * (i % 2 ? 0.42 : 1) * Math.sin(a)]); }
      else if (s.kind === 'heart') for (i = 0; i < 180; i++) { a = i * Math.PI / 90; pts.push([x + r * Math.pow(Math.sin(a), 3), y - r * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]); }
      else if (s.kind === 'triangle') pts = [[x, y - r], [x + r, y + r * 0.8], [x - r, y + r * 0.8]];
      else if (s.kind === 'diamond') pts = [[x, y - r], [x + r * 0.7, y], [x, y + r], [x - r * 0.7, y]];
      else { var h = s.kind === 'rectangle' ? r * 0.6 : s.kind === 'line' ? Math.max(2, r * 0.02) : r; pts = [[x - r, y - h], [x + r, y - h], [x + r, y + h], [x - r, y + h]]; }
      var layer = doc.artLayers.add(); layer.name = s.said; doc.activeLayer = layer; doc.selection.select(pts, SelectionType.REPLACE, 0, true);
      var c = new SolidColor(); c.rgb.hexValue = s.color; doc.selection.fill(c, ColorBlendMode.NORMAL, 100, false); doc.selection.deselect();
    }
    return 'OK ' + P.length;
  } catch (e) { return 'ERROR: ' + e.message; }
  finally { app.preferences.rulerUnits = units; app.displayDialogs = dialogs; }
})(${JSON.stringify(shapes)});`;
