import { names } from './art/scene.ts';
import type { Guard, Step, ToolSpec } from './types.ts';

const n = (description: string) => ({ type: 'number', description }), s = (description: string) => ({ type: 'string', description });

export const tools: ToolSpec[] = [
  {
    name: 'act',
    description: 'Do one or more things on the computer, in order. Put every step you are already sure of in ONE call: it is much faster. You get the new screen back.',
    parameters: {
      type: 'object',
      properties: {
        say: s('What you are doing, for the person watching. Two to five words, such as "Opening the calendar".'),
        steps: {
          type: 'array', minItems: 1, maxItems: 20,
          items: {
            type: 'object',
            properties: {
              do: { type: 'string', enum: ['click', 'double_click', 'right_click', 'drag', 'scroll', 'type', 'fill', 'cells', 'key', 'open_app', 'open_url', 'wait', 'wait_for'], description: 'fill sets one field of a form, whatever kind it is, and replaces what was there. Use it for every field of a form, all in one call. cells writes into a spreadsheet (Excel, Google Sheets): the only way to put, move, change or clear cells' },
              id: { type: 'integer', description: 'The number of a listed control. The best way to choose what to click or type into.' },
              name: s('The words on a control that is not on screen yet, such as a menu item that appears after the step before. For open_app: the app, or a folder such as Downloads. For cells: the first cell, such as A2'),
              x: n('Only when the thing has no number'), y: n('Goes with x'), to_x: n('drag: where it ends'), to_y: n('drag: where it ends'),
              text: s('type: the text. fill: the value, the option to choose, or on/off for a checkbox or radio button. cells: the values, a tab between columns and a new line between rows; an empty value clears that cell. open_url: the address. wait_for: words to wait for'),
              enter: { type: 'boolean', description: 'type: press Return afterwards' },
              keys: s('key: such as cmd+s, enter, esc, tab, down'),
              dy: n('scroll: lines, positive for further down (10 is most of a screen)'), dx: n('scroll sideways'), seconds: n('wait or wait_for: at most 10'),
            },
            required: ['do'],
          },
        },
        done: s('Only when these steps finish everything they asked and nothing has to be checked, such as typing a text or filling cells: the one short sentence they should read, with the main thing between double asterisks. Leave it out when you have to see the result first'),
      },
      required: ['say', 'steps'],
    },
  },
  {
    name: 'ask_approval',
    description: 'Ask for a yes before anything that sends, posts, deletes, pays, installs or changes a system setting. Call it when everything is ready and only the last press is left, and show exactly what will happen. After a yes, press the button right away.',
    parameters: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: ['send', 'delete', 'pay', 'system', 'install'] },
        title: s('A short question, such as "Send this to Maya Chen?"'), detail: s('Who or what it goes to, or what it costs'),
        preview: s('The full message, or the exact list of what will be deleted or bought'),
      },
      required: ['kind', 'title', 'preview'],
    },
  },
  {
    name: 'ask_user',
    description: 'Ask the person one short question when you truly cannot go on without the answer. Never ask what you can see or find yourself.',
    parameters: { type: 'object', properties: { question: s('The question'), choices: { type: 'array', items: { type: 'string' }, maxItems: 4 } }, required: ['question'] },
  },
  {
    name: 'draw',
    description: 'Write and draw on top of the screen to show the person how to do something themselves, or to point something out. Use it for "how do I" and "show me" instead of clicking. Drawing nothing clears it.',
    parameters: {
      type: 'object',
      properties: {
        marks: {
          type: 'array', maxItems: 8,
          items: {
            type: 'object',
            properties: {
              kind: { type: 'string', enum: ['note', 'box', 'circle', 'arrow'] }, text: s('note: one or two short sentences'),
              id: { type: 'integer', description: 'The listed control this is about' }, x: n('note: where it starts. arrow: where it starts'), y: n('Goes with x'),
              to_x: n('arrow: what it points at, if that has no number'), to_y: n('Goes with to_x'), w: n('box or circle without a number: its width'), h: n('and height'),
            },
            required: ['kind'],
          },
        },
        color: s('A color for the marks if the person asked for one, such as pink or #ffc4dd'),
      },
      required: ['marks'],
    },
  },
  {
    name: 'remember',
    description: 'Keep one lasting fact about how this person likes things done, for later tasks. Their name, city, work, family, taste, usual apps, or a correction they gave. Only what they told you or clearly prefer. Never passwords, codes, ID or card numbers.',
    parameters: { type: 'object', properties: { fact: s('One short sentence') }, required: ['fact'] },
  },
];

/** Offered only when Photoshop is here. The design itself is ours, so a model of any size gets a good one. */
export const posterTool: ToolSpec = {
  name: 'poster',
  description: 'Design a poster, flyer, banner or social post in Photoshop, still or animated. Makes real layers the person can change, and saves a PSD and a GIF or PNG. Invent short, fitting words when they gave only a topic. When they were not happy with the last one, change the drawing, the style and the colors, not only the words.',
  parameters: {
    type: 'object',
    properties: {
      title: s('The big words, two to four of them'), subtitle: s('One short line'), details: s('Date, place or address, only if they gave it'),
      style: { type: 'string', enum: ['bold', 'neon', 'elegant', 'playful'] }, background: s('A color such as #10214b, only if they asked for one'), accent: s('A second color, only if they asked for one'),
      animated: { type: 'boolean', description: 'true when they say animated, animation, motion or GIF' }, shape: { type: 'string', enum: ['portrait', 'square', 'story', 'wide'], description: 'wide (16:9) for YouTube, thumbnails, banners and slides' },
      art: s('An SVG drawing of the subject, which makes the poster about something: for cooking a steaming pan with vegetables, for music a guitar. viewBox="0 0 800 800", transparent background, filling the square. A rich flat illustration of 25 to 60 shapes with highlights, shadows and 5 to 8 colors that stand out against the accent color behind it. Only path, circle, ellipse, rect, polygon, g and gradients. No text. Always send it.'),
    },
    required: ['title', 'style', 'animated'],
  },
};
export const scriptTool = (apps: string[]): ToolSpec => ({
  name: 'script',
  description: `Work inside an app with a script, which is far faster and more exact than its menus. Best for design, animation, slides, documents and tables. Apps: ${apps.join(', ')}. Photoshop, Illustrator and After Effects take ExtendScript (ES3 JavaScript: var only, no arrow functions, no JSON). The others take the AppleScript that belongs inside a tell block. End with a short text that says what was made. Work in a new document unless they asked for a change to an open one. For large work send several scripts, and look at the screen between them.`,
  parameters: { type: 'object', properties: { say: s('Two to five words for the person'), app: { type: 'string', enum: apps }, code: s('The script') }, required: ['say', 'app', 'code'] },
});

export const scheduleTool: ToolSpec = {
  name: 'schedule', description: 'Set a task to run by itself later, once or again and again. Use it when they ask for something every day, on certain days, or at a later time. Not for calendar events.',
  parameters: { type: 'object', properties: { task: s('What to do then, as they would say it'), time: s('24-hour clock, such as 09:00'), days: { type: 'array', items: { type: 'string', enum: ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] }, description: 'The days it repeats. All seven for every day' }, date: s('Only for something that happens once: 2026-12-24') }, required: ['task', 'time'] },
};
export const cameraTool: ToolSpec = {
  name: 'camera', description: 'Opens the computer\'s camera app and draws on it: names, short captions and points above people\'s heads, and rock paper scissors with a score.',
  parameters: { type: 'object', properties: { action: { type: 'string', enum: ['open', 'close', 'names', 'caption', 'play', 'stop', 'point', 'reset', 'swap', 'place'] }, at: { type: 'string', enum: ['head', 'nose', 'mouth', 'chin'], description: 'place: where on the face the labels sit' }, names: { type: 'array', items: { type: 'string' }, description: 'names: people from left to right' }, name: s('caption or point: whose'), text: s('caption: the words'), number: n('play: points needed to win. point: how many') }, required: ['action'] },
};

const kinds = new Set(['click', 'double_click', 'right_click', 'drag', 'scroll', 'type', 'fill', 'cells', 'key', 'open_app', 'open_url', 'wait', 'wait_for']);
const aliases: Record<string, string> = { press: 'click', tap: 'click', left_click: 'click', doubleclick: 'double_click', input: 'type', write: 'type', enter_text: 'type', set: 'fill', select: 'fill', select_option: 'fill', choose: 'fill', check: 'fill', fill_in: 'fill', cell: 'cells', set_cells: 'cells', write_cells: 'cells', hotkey: 'key', press_key: 'key', keypress: 'key', open: 'open_app', launch: 'open_app', navigate: 'open_url', goto: 'open_url', sleep: 'wait' };

/** Reads steps leniently: models leave out wrappers, use other names for a thing and send numbers as text. */
export function readSteps(args: Record<string, unknown>): { steps: Step[]; problem?: string } {
  let list: unknown = args.steps ?? args.actions ?? (args.do ? [args] : undefined);
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch { /* reported below */ } }
  if (list && !Array.isArray(list)) list = [list];
  if (!Array.isArray(list) || !list.length) return { steps: [], problem: 'steps is missing. Send {"say": "...", "steps": [{"do": "click", "id": 12}]}.' };
  const steps: Step[] = [];
  for (const raw of list.slice(0, 20)) {
    if (!raw || typeof raw !== 'object') return { steps, problem: 'Each step must be an object with "do".' };
    const r = raw as Record<string, unknown>;
    let kind = String(r.do ?? r.action ?? r.type ?? '').toLowerCase().replace(/[ -]/g, '_');
    kind = aliases[kind] ?? kind;
    if (!kinds.has(kind)) return { steps, problem: `"${kind}" is not something you can do. Use: ${[...kinds].join(', ')}.` };
    const step: Step = { do: kind as Step['do'] };
    for (const k of ['id', 'x', 'y', 'to_x', 'to_y', 'dy', 'dx', 'seconds'] as const) {
      const v = r[k] ?? (k === 'id' ? r.element ?? r.element_id : undefined);
      if (v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v))) step[k] = Number(v);
    }
    // "12", "#12", "id 12" and [12] are the number. Words there are the name on the control.
    const id = Array.isArray(r.id) ? r.id[0] : r.id;
    if (step.id === undefined && typeof id === 'string' && id.trim()) { const n = /^(?:id|no\.?|#|\[)?\s*#?(\d+)\]?$/i.exec(id.trim()); if (n) step.id = Number(n[1]); else if (!r.name) step.name = id.trim(); } else if (step.id === undefined && Number.isInteger(id)) step.id = id as number;
    for (const k of ['name', 'text', 'keys'] as const) if (typeof r[k] === 'string') step[k] = r[k];
    if (step.do === 'fill') { const v = step.text ?? r.value ?? r.option ?? r.checked ?? (kind === 'fill' && r.do === 'check' ? 'on' : undefined); if (v !== undefined && v !== null) step.text = v === true ? 'on' : v === false ? 'off' : String(v); }
    if (step.do === 'key') step.keys ??= typeof r.key === 'string' ? r.key : step.text;
    if (step.do === 'open_app') step.name ??= typeof r.app === 'string' ? r.app : step.text;
    if (step.do === 'open_url') step.text ??= typeof r.url === 'string' ? r.url : step.name;
    if (step.do === 'cells') { step.name ??= typeof r.cell === 'string' ? r.cell : typeof r.range === 'string' ? r.range : undefined; const v = r.values ?? r.rows; if (step.text === undefined && Array.isArray(v)) step.text = v.map((x) => (Array.isArray(x) ? x.join('\t') : String(x ?? ''))).join('\n'); }
    if (step.text === undefined && (typeof r.text === 'number' || typeof r.text === 'boolean' && step.do !== 'fill')) step.text = String(r.text);
    if (r.enter === true || typeof r.enter === 'string' && /^true$/i.test(r.enter)) step.enter = true;
    const need = (step.do === 'type' || step.do === 'fill' || step.do === 'cells' || step.do === 'open_url' || step.do === 'wait_for') && step.text === undefined ? 'text'
      : step.do === 'cells' && !/^\$?[a-z]{1,3}\$?\d{1,7}/i.test(step.name ?? '') ? 'the first cell as its name, such as A2' : step.do === 'key' && !step.keys ? 'keys' : step.do === 'open_app' && !step.name ? 'name'
      : (step.do.endsWith('click') || step.do === 'fill') && step.id === undefined && !step.name && (step.x === undefined || step.y === undefined) ? 'id, name, or x and y'
      : step.do === 'drag' && (step.to_x === undefined || step.to_y === undefined) ? 'to_x and to_y' : '';
    if (need) return { steps, problem: `The ${step.do} step needs ${need}.` };
    steps.push(step);
  }
  return { steps };
}

export const guards: Guard[] = ['send', 'delete', 'pay', 'system', 'install'];

/** Only offered where Asku can read the messages himself. */
export const codeTool: ToolSpec = {
  name: 'one_time_code', description: 'When a page or app asks for the code that was just texted to them: finds it in Messages, asks them for a yes and types it into the field. You never see the code. Press the button that sends the code first. Not for payments.',
  parameters: { type: 'object', properties: { id: { type: 'integer', description: 'The number of the field for the code. The first one when there is a box for each digit.' } }, required: ['id'] },
};

export const videoTool: ToolSpec = {
  name: 'video', description: 'Edit videos without opening an app: cut, join, speed up or slow down, mute, titles, music, fades, and make it vertical, square or wide. Makes a new file and opens it. Use find first when more than one file could be meant, or you need the length. Everything goes in one call.',
  parameters: { type: 'object', properties: {
    find: s('Instead of the rest: words from the file name, or "latest". Answers with the files and their length'),
    clips: { type: 'array', maxItems: 40, description: 'In order. The same file can be there more than once, to leave a middle part out', items: { type: 'object', properties: { file: s('The path from find, or words from its name'), from: n('Seconds'), to: n('Seconds'), drop_end: n('Seconds to leave out at the end, when you do not know the length'), speed: n('2 is twice as fast, 0.5 is slow motion'), mute: { type: 'boolean' } }, required: ['file'] } },
    titles: { type: 'array', maxItems: 20, items: { type: 'object', properties: { text: s('The words'), from: n('Seconds in the finished video'), to: n('Seconds'), place: { type: 'string', enum: ['top', 'center', 'bottom'] } }, required: ['text'] } },
    music: s('Words from the name of a song file on this computer, only if they asked for music'), shape: { type: 'string', enum: ['wide', 'story', 'square'], description: 'story is vertical, for Shorts and Reels' }, fill: { type: 'boolean', description: 'Fill the shape by cutting the sides, instead of black bars' }, fade: { type: 'boolean', description: 'Fade in and out' }, name: s('A short name for the new file'),
  } },
};
export const drawTool: ToolSpec = {
  name: 'illustration', description: 'Draw an illustration, icon, logo, character, scene or sticker as real vector art, saved as SVG and PNG and opened. For posters with words use poster if you have it. Always use the ready-drawn parts for whatever is in the kit: they look professional and nothing comes apart. Draw the rest yourself in art.',
  parameters: { type: 'object', properties: {
    title: s('A short name for the file'), shape: { type: 'string', enum: ['square', 'wide', 'tall'], description: '1200x1200, 1600x900 or 900x1600' },
    backdrop: s(`Fills the picture, ground from 78% down: ${names.backdrops.join(', ')}. Leave out for a sticker, logo or icon`),
    parts: { type: 'array', description: 'Listed from back to front', items: { type: 'object', properties: {
      what: s(`Characters: ${names.characters.join(', ')}. Things: ${names.things.join(', ')}`), x: { type: 'number', description: 'Middle, percent from the left' }, y: { type: 'number', description: 'Where it stands, percent from the top. On the ground: 80 far away to 94 close' }, size: { type: 'number', description: 'Height, percent of the picture. The main character 50 to 65, a tree 60 to 85, small things 8 to 20' },
      flip: { type: 'boolean', description: 'Face left' }, color: s('Main color, #rrggbb'), second: s('Second color, #rrggbb'), mood: { type: 'string', enum: ['happy', 'calm', 'sad', 'surprised', 'angry', 'asleep'] }, pose: { type: 'string', enum: ['sitting', 'standing', 'waving', 'walking', 'jumping'] },
      holds: s('One of: book, phone, laptop, cup, flower, balloon, pencil, camera, guitar, ball, gift, umbrella, heart, sign, ice cream, magnifier'), rides: { type: 'string', enum: ['bicycle', 'car', 'boat', 'bench', 'chair'], description: 'Sits on or in it; do not list it again as a part' }, wears: { type: 'array', items: { type: 'string', enum: ['glasses', 'scarf', 'hat', 'crown', 'bow', 'headphones'] } },
    }, required: ['what', 'x', 'y', 'size'] } },
    art: s('Only for what the kit does not have. With parts: SVG shapes in the coordinates of the picture, drawn on top. Without parts: one whole SVG with a viewBox. Smooth curves, 5 to 9 colors that go together, light from the upper left, every limb starting well inside the body. Only path, circle, ellipse, rect, polygon, line, g, defs and gradients. No text, images, use or style'),
  }, required: ['title'] },
};
