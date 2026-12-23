/**
 * A poster made of real Photoshop layers, so the person can change every part afterwards. The script is written here and
 * not by the model: a small model only has to choose the words, a style and colors, and the result is always sound.
 */
export interface Poster { title: string; subtitle: string; details: string; style: 'bold' | 'neon' | 'elegant' | 'playful'; background: string; accent: string; animated: boolean; shape: 'portrait' | 'square' | 'story' | 'wide'; /** A picture file of the subject, already drawn. */ art?: string }

const looks: Record<Poster['style'], { background: string; accent: string }> = {
  bold: { background: '#ff4b2e', accent: '#ffd23f' }, neon: { background: '#0c0a1f', accent: '#ff2e93' }, elegant: { background: '#f3ece0', accent: '#b8863b' }, playful: { background: '#c9f0ff', accent: '#ff7a59' },
};
const names: Record<string, string> = { red: '#e5322d', orange: '#ff7a1a', yellow: '#ffd23f', green: '#1f9d55', lime: '#c6f432', teal: '#12a594', blue: '#2563eb', navy: '#10214b', purple: '#6d28d9', pink: '#ff5fa2', black: '#0e0e0e', white: '#ffffff', cream: '#f3ece0', gold: '#c9a227', grey: '#6b7280', gray: '#6b7280', brown: '#7a4a2b' };
const color = (v: unknown, or: string) => { const t = String(v ?? '').trim().toLowerCase(); return /^#[0-9a-f]{6}$/.test(t) ? t : names[t] ?? or; };
const words = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export function readPoster(a: Record<string, unknown>): Poster | null {
  const title = words(a.title, 60); if (!title) return null;
  let style = (['bold', 'neon', 'elegant', 'playful'] as const).find((s) => s === a.style) ?? 'bold';
  // Neon only glows in the dark.
  const asked = color(a.background, ''); if (style === 'neon' && asked && parseInt(asked.slice(1, 3), 16) * 0.3 + parseInt(asked.slice(3, 5), 16) * 0.59 + parseInt(asked.slice(5), 16) * 0.11 > 110) style = 'playful';
  const look = looks[style];
  let background = color(a.background, look.background), accent = color(a.accent, look.accent);
  if (background === accent) accent = look.accent === background ? '#ffffff' : look.accent;
  return { title, subtitle: words(a.subtitle, 90), details: words(a.details, 120), style, background, accent, animated: a.animated === true || a.animated === 'true', shape: (['portrait', 'square', 'story', 'wide'] as const).find((s) => s === a.shape) ?? 'portrait' };
}

/** The model's drawing, if it is one that can be used. It is shown as a picture, which can neither run code nor load anything. */
export function readArt(v: unknown): string | null {
  const s = String(v ?? '').trim(), at = s.indexOf('<svg'), end = s.lastIndexOf('</svg>');
  if (at < 0 || end < at || end - at > 60_000) return null;
  let svg = s.slice(at, end + 6);
  if (/<(script|foreignObject|image|iframe|text)\b|\bon\w+\s*=|(href|url)\s*[=(]\s*["']?\s*(https?|file|data):/i.test(svg)) return null;
  if (!/\bviewBox=/i.test(svg.slice(0, 400))) return null;
  if (!/\bxmlns=/.test(svg.slice(0, 400))) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  return svg.replace(/^<svg([^>]*)>/, (_m, a: string) => `<svg${a.replace(/\s(width|height)="[^"]*"/g, '')} width="1400" height="1400">`);
}

/** Text becomes part of a script only as an escaped literal, so words can never turn into code. */
const literal = (v: unknown) => JSON.stringify(v).replace(/[\u007f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

/** ExtendScript, which is JavaScript of 1999: no let, no arrow functions, no array helpers. */
export function posterScript(p: Poster): string {
  return `(function (P) {
  var size = { portrait: [1080, 1350], square: [1080, 1080], story: [1080, 1920], wide: [1920, 1080] }[P.shape], W = size[0], H = size[1], M = P.shape === 'wide' ? 96 : 84, wide = P.shape === 'wide', TW = wide ? W * 0.56 - M : W - 2 * M;
  var units = app.preferences.rulerUnits, type = app.preferences.typeUnits, dialogs = app.displayDialogs;
  app.preferences.rulerUnits = Units.PIXELS; app.preferences.typeUnits = TypeUnits.PIXELS; app.displayDialogs = DialogModes.NO;
  function id(s) { return stringIDToTypeID(s); }
  function rgb(h) { var c = new SolidColor(); c.rgb.hexValue = h.replace('#', ''); return c; }
  function part(h, i) { return parseInt(h.substr(1 + i * 2, 2), 16); }
  function light(h) { return 0.299 * part(h, 0) + 0.587 * part(h, 1) + 0.114 * part(h, 2); }
  function mix(a, b, k) { var s = '#'; for (var i = 0; i < 3; i++) { var v = Math.round(part(a, i) * (1 - k) + part(b, i) * k).toString(16); s += v.length < 2 ? '0' + v : v; } return s; }
  function box(l) { var b = l.bounds; return [b[0].as('px'), b[1].as('px'), b[2].as('px'), b[3].as('px')]; }
  try {
    var doc = app.documents.add(W, H, 72, P.title, NewDocumentMode.RGB, DocumentFill.WHITE);
    var ink = light(P.background) > 150 ? '#101014' : '#ffffff', second = Math.abs(light(P.accent) - light(P.background)) > 60 ? P.accent : ink;
    function layer(name) { var l = doc.artLayers.add(); l.name = name; return l; }
    function fill(l, points, hex, soft) { doc.activeLayer = l; doc.selection.select(points, SelectionType.REPLACE, 0, true); if (soft) doc.selection.feather(soft); doc.selection.fill(rgb(hex)); doc.selection.deselect(); }
    function round(x, y, r) { var a = []; for (var i = 0; i < 120; i++) a.push([x + r * Math.cos(i * Math.PI / 60), y + r * Math.sin(i * Math.PI / 60)]); return a; }
    function rect(x, y, w, h) { return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; }
    function gradient(l, a, b, angle) {
      doc.activeLayer = l; var d = new ActionDescriptor(), from = new ActionDescriptor(), to = new ActionDescriptor(), g = new ActionDescriptor(), stops = new ActionList(), clear = new ActionList();
      var x = Math.cos(angle) * W / 2, y = Math.sin(angle) * H / 2;
      from.putUnitDouble(id('horizontal'), id('pixelsUnit'), W / 2 - x); from.putUnitDouble(id('vertical'), id('pixelsUnit'), H / 2 - y); d.putObject(id('from'), id('paint'), from);
      to.putUnitDouble(id('horizontal'), id('pixelsUnit'), W / 2 + x); to.putUnitDouble(id('vertical'), id('pixelsUnit'), H / 2 + y); d.putObject(id('to'), id('paint'), to);
      d.putEnumerated(id('type'), id('gradientType'), id('linear')); d.putBoolean(id('dither'), true); d.putBoolean(id('useMask'), true);
      g.putString(id('name'), 'Asku'); g.putEnumerated(id('gradientForm'), id('gradientForm'), id('customStops')); g.putDouble(id('interfaceIconFrameDimmed'), 4096);
      var ends = [a, b]; for (var i = 0; i < 2; i++) {
        var s = new ActionDescriptor(), c = new ActionDescriptor(); c.putDouble(id('red'), part(ends[i], 0)); c.putDouble(id('grain'), part(ends[i], 1)); c.putDouble(id('blue'), part(ends[i], 2));
        s.putObject(id('color'), id('RGBColor'), c); s.putEnumerated(id('type'), id('colorStopType'), id('userStop')); s.putInteger(id('location'), i * 4096); s.putInteger(id('midpoint'), 50); stops.putObject(id('colorStop'), s);
        var t = new ActionDescriptor(); t.putUnitDouble(id('opacity'), id('percentUnit'), 100); t.putInteger(id('location'), i * 4096); t.putInteger(id('midpoint'), 50); clear.putObject(id('transferSpec'), t);
      }
      g.putList(id('colors'), stops); g.putList(id('transparency'), clear); d.putObject(id('gradient'), id('gradientClassEvent'), g); executeAction(id('gradientClassEvent'), d, DialogModes.NO);
    }
    var fonts = { bold: ['HelveticaNeue-CondensedBlack', 'Futura-CondensedExtraBold', 'Impact', 'Arial-Black'], neon: ['AvenirNextCondensed-Heavy', 'Futura-CondensedExtraBold', 'Impact', 'Arial-Black'], elegant: ['Didot-Bold', 'BodoniSvtyTwoITCTT-Bold', 'PlayfairDisplay-Bold', 'Georgia-Bold'], playful: ['ArialRoundedMTBold', 'ChalkboardSE-Bold', 'AvenirNext-Heavy', 'ComicSansMS-Bold'] }[P.style];
    var plain = P.style === 'elegant' ? ['Didot', 'Georgia', 'TimesNewRomanPSMT'] : ['AvenirNext-DemiBold', 'HelveticaNeue-Medium', 'SegoeUI-Semibold', 'ArialMT'];
    function write(name, words, list, px, hex, tracking) {
      var l = layer(name); l.kind = LayerKind.TEXT; var t = l.textItem; t.contents = words; t.size = new UnitValue(px, 'px'); t.color = rgb(hex); t.justification = Justification.LEFT; t.position = [M, 400];
      for (var i = 0; i < list.length; i++) { try { t.font = list[i]; if (t.font === list[i]) break; } catch (e) {} }
      try { t.tracking = tracking || 0; t.antiAliasMethod = AntiAlias.SMOOTH; } catch (e) {} return l;
    }
    function put(l, x, y) { var b = box(l); l.translate(x - b[0], y - b[1]); }
    function glow(l, hex) {
      doc.activeLayer = l; var d = new ActionDescriptor(), r = new ActionReference(), s = new ActionDescriptor(), g = new ActionDescriptor(), c = new ActionDescriptor();
      r.putProperty(id('property'), id('layerEffects')); r.putEnumerated(id('layer'), id('ordinal'), id('targetEnum')); d.putReference(id('null'), r); s.putUnitDouble(id('scale'), id('percentUnit'), 100);
      g.putBoolean(id('enabled'), true); g.putEnumerated(id('mode'), id('blendMode'), id('screen')); c.putDouble(id('red'), part(hex, 0)); c.putDouble(id('grain'), part(hex, 1)); c.putDouble(id('blue'), part(hex, 2)); g.putObject(id('color'), id('RGBColor'), c);
      g.putUnitDouble(id('opacity'), id('percentUnit'), 85); g.putEnumerated(id('glowTechnique'), id('matteTechnique'), id('softMatte')); g.putUnitDouble(id('chokeMatte'), id('pixelsUnit'), 4); g.putUnitDouble(id('blur'), id('pixelsUnit'), 46); s.putObject(id('outerGlow'), id('outerGlow'), g);
      d.putObject(id('to'), id('layerEffects'), s); executeAction(id('set'), d, DialogModes.NO);
    }

    // The ground and its shapes
    var ground = layer('Background'), shapes = [];
    gradient(ground, mix(P.background, '#ffffff', P.animated ? 0.04 : 0.1), mix(P.background, '#000000', P.style === 'elegant' ? 0.03 : P.animated ? 0.07 : 0.16), Math.PI / 3);
    var foot = P.details ? 150 : 90, big;
    // The subject: a drawing on a disc of the second color. On a wide page it stands beside the words, else above them.
    if (P.art) try {
      var side = wide ? H * 0.8 : Math.min(W * 0.78, H * (P.shape === 'square' ? 0.5 : 0.47)), ax = wide ? W * 0.77 : W / 2, ay = wide ? H / 2 : H * (P.shape === 'square' ? 0.27 : 0.28);
      if (P.style !== 'elegant') { big = layer('Disc'); fill(big, round(ax, ay, side * 0.5), P.style === 'neon' ? mix(P.accent, P.background, 0.35) : P.accent, P.style === 'neon' ? 90 : 0); shapes.push([big, 0, -18]); }
      var from = app.open(new File(P.art)), pic = from.activeLayer.duplicate(doc, ElementPlacement.PLACEATBEGINNING); from.close(SaveOptions.DONOTSAVECHANGES); app.activeDocument = doc; pic.name = 'Illustration';
      var pb = box(pic), k0 = side * 0.94 / Math.max(pb[2] - pb[0], pb[3] - pb[1]); doc.activeLayer = pic; pic.resize(k0 * 100, k0 * 100, AnchorPosition.MIDDLECENTER); pb = box(pic); pic.translate(ax - (pb[0] + pb[2]) / 2, ay - (pb[1] + pb[3]) / 2); shapes.push([pic, 0, -30]);
    } catch (e) { P.art = ''; app.activeDocument = doc; }
    if (P.style === 'elegant') {
      var frame = layer('Frame'); fill(frame, rect(44, 44, W - 88, 3), P.accent); fill(frame, rect(44, H - 47, W - 88, 3), P.accent); fill(frame, rect(44, 44, 3, H - 88), P.accent); fill(frame, rect(W - 47, 44, 3, H - 88), P.accent);
      if (!P.art) { big = layer('Moon'); fill(big, round(W * 0.68, H * 0.27, W * 0.19), P.accent); shapes.push([big, 0, 26]); }
    } else if (P.style === 'neon' && !P.art) {
      big = layer('Glow'); fill(big, round(W * 0.7, H * 0.28, W * 0.3), P.accent, 120); shapes.push([big, 34, -20]);
      var ring = layer('Ring'); fill(ring, round(W * 0.62, H * 0.27, W * 0.25), mix(P.accent, '#ffffff', 0.35)); doc.selection.select(round(W * 0.62, H * 0.27, W * 0.235), SelectionType.REPLACE, 0, true); doc.selection.clear(); doc.selection.deselect(); shapes.push([ring, 24, -20]);
    } else if (!P.art) {
      big = layer('Circle'); fill(big, round(W * 0.7, H * 0.25, W * 0.34), P.accent); shapes.push([big, 34, -30]);
      var small = layer('Dot'); fill(small, round(W * 0.2, H * 0.16, W * 0.075), mix(P.background, ink, 0.85)); shapes.push([small, 26, 40]);
      if (P.style === 'playful') { var dot = layer('Dot 2'); fill(dot, round(W * 0.36, H * 0.36, W * 0.045), mix(P.accent, '#ffffff', 0.45)); shapes.push([dot, -30, -34]); }
    }

    // The title: few words to a line, each line as wide as the page
    var said = (P.style === 'elegant' ? P.title : P.title.toUpperCase()).split(' '), lines = [], line = '', want = Math.max(5, Math.ceil(P.title.length / Math.min(4, Math.max(1, Math.round(P.title.length / 8)))));
    for (var i = 0; i < said.length; i++) { if (line && (line + ' ' + said[i]).length > want + 2) { lines.push(line); line = said[i]; } else line = line ? line + ' ' + said[i] : said[i]; } if (line) lines.push(line);
    var room = H * (wide ? 0.56 : P.art ? (P.shape === 'square' ? 0.27 : 0.3) : P.shape === 'square' ? 0.5 : 0.52), titles = [], total = 0, gap = P.style === 'elegant' ? 26 : 20;
    for (i = 0; i < lines.length; i++) {
      var t = write('Title ' + (i + 1), lines[i], fonts, 200, i === lines.length - 1 && lines.length > 1 ? second : ink, P.style === 'elegant' ? -10 : -5), b = box(t);
      t.textItem.size = new UnitValue(Math.min(200 * TW / (b[2] - b[0]), 200 * room * 0.55 / (b[3] - b[1])), 'px'); titles.push(t); b = box(t); total += b[3] - b[1] + (i ? gap : 0);
    }
    if (total > room) for (i = 0, total = 0; i < titles.length; i++) { var f = titles[i].textItem.size.as('px') * room / (total || room); titles[i].textItem.size = new UnitValue(Math.min(f, titles[i].textItem.size.as('px') * 0.8), 'px'); b = box(titles[i]); }
    for (i = 0, total = 0; i < titles.length; i++) { b = box(titles[i]); total += b[3] - b[1] + (i ? gap : 0); }
    var sub = null, tail = null, bottom = H - foot;
    if (P.details) { tail = write('Details', P.details, plain, 34, ink, 20); b = box(tail); if (b[2] - b[0] > TW) tail.textItem.size = new UnitValue(34 * TW / (b[2] - b[0]), 'px'); b = box(tail); put(tail, M, H - 84 - (b[3] - b[1])); var rule = layer('Line'); fill(rule, rect(M, H - 84 - (b[3] - b[1]) - 34, TW, 4), ink); }
    if (P.subtitle) { sub = write('Subtitle', P.subtitle, plain, 54, ink, 0); b = box(sub); if (b[2] - b[0] > TW) sub.textItem.size = new UnitValue(Math.max(wide ? 26 : 30, 54 * TW / (b[2] - b[0])), 'px'); b = box(sub); put(sub, M, bottom - (b[3] - b[1]) - 24); bottom -= b[3] - b[1] + 64; }
    // Beside a picture the words stand in the middle of the page.
    if (wide && !P.details) { var lift = Math.max(0, (bottom - total) / 2 - (H - bottom) / 2); bottom -= lift; if (sub) sub.translate(0, -lift); }
    var y = bottom - total - 10;
    for (i = 0; i < titles.length; i++) { put(titles[i], M, y); b = box(titles[i]); y += b[3] - b[1] + gap; if (P.style === 'neon') glow(titles[i], P.accent); }
    doc.backgroundLayer && (doc.backgroundLayer.visible = false);

    // The animation: the title comes in line by line while the shapes drift, then it rests
    var N = 1;
    if (P.animated) {
      N = 16; function target() { var r = new ActionReference(); r.putEnumerated(id('animationFrameClass'), id('ordinal'), id('targetEnum')); return r; }
      executeAction(id('makeFrameAnimation'), undefined, DialogModes.NO);
      for (i = 1; i < N; i++) { var d = new ActionDescriptor(); d.putReference(id('null'), target()); executeAction(id('duplicate'), d, DialogModes.NO); }
      var late = titles.slice(0); if (sub) late.push(sub);
      // Where everything rests. Photoshop copies changes of the first frame into the others, so each frame gets positions, not moves.
      var home = []; for (i = 0; i < late.length; i++) home.push(box(late[i])); var rest = []; for (i = 0; i < shapes.length; i++) rest.push(box(shapes[i][0]));
      function at(l, x, y) { var b = box(l), dx = Math.round(x - b[0]), dy = Math.round(y - b[1]); if (dx || dy) l.translate(dx, dy); }
      for (var k = 0; k < N; k++) {
        var pick = new ActionDescriptor(), pr = new ActionReference(); pr.putIndex(id('animationFrameClass'), k + 1); pick.putReference(id('null'), pr); executeAction(id('select'), pick, DialogModes.NO);
        var set = new ActionDescriptor(), how = new ActionDescriptor(); set.putReference(id('null'), target()); how.putDouble(id('animationFrameDelay'), k === N - 1 ? 1.6 : 0.07); set.putObject(id('to'), id('animationFrameClass'), how); executeAction(id('set'), set, DialogModes.NO);
        for (i = 0; i < late.length; i++) { var g = Math.max(0, Math.min(1, (k - i * 2.2) / 5)), e = 1 - Math.pow(1 - g, 3); at(late[i], home[i][0], home[i][1] + (1 - e) * 90); late[i].opacity = Math.round(e * 100); }
        for (i = 0; i < shapes.length; i++) { var q = 1 - Math.pow(k / (N - 1), 0.6); at(shapes[i][0], rest[i][0] + shapes[i][1] * 3 * q, rest[i][1] + shapes[i][2] * 3 * q); }
      }
      var loop = new ActionDescriptor(), lr = new ActionReference(), ld = new ActionDescriptor(); lr.putEnumerated(id('animationClass'), id('ordinal'), id('targetEnum')); loop.putReference(id('null'), lr); ld.putEnumerated(id('animationLoopEnum'), id('animationLoopType'), id('animationLoopForever')); loop.putObject(id('to'), id('animationClass'), ld); executeAction(id('set'), loop, DialogModes.NO);
    }

    // An editable file and one to share, never over an older one
    var folder = new Folder(Folder.myDocuments.parent + '/Pictures/Asku Pilot'); if (!folder.exists) folder.create();
    var base = P.title.replace(/[^A-Za-z0-9\\u0080-\\uffff ]/g, '').replace(/ +/g, ' ').substr(0, 40) || 'Poster', name = base, c = 2;
    while (new File(folder + '/' + name + '.psd').exists) name = base + ' ' + c++;
    var o = new PhotoshopSaveOptions(); o.layers = true; doc.saveAs(new File(folder + '/' + name + '.psd'), o, false);
    var w = new ExportOptionsSaveForWeb(); w.format = P.animated ? SaveDocumentType.COMPUSERVEGIF : SaveDocumentType.PNG; if (P.animated) { w.colors = 256; w.dither = Dither.DIFFUSION; w.ditherAmount = 80; w.transparency = false; } else w.PNG8 = false;
    var out = name + (P.animated ? '.gif' : '.png'); doc.exportDocument(new File(folder + '/' + out), ExportType.SAVEFORWEB, w);
    return 'Made "' + name + '" with ' + doc.artLayers.length + ' layers' + (P.animated ? ' and ' + N + ' frames' : '') + '. Saved in Pictures, Asku Pilot, as ' + name + '.psd and ' + out + '. It is open in Photoshop.';
  } catch (e) { return 'ERROR: ' + e.message + ' (line ' + e.line + ')'; }
  finally { app.preferences.rulerUnits = units; app.preferences.typeUnits = type; app.displayDialogs = dialogs; }
})(${literal(p)});`;
}
