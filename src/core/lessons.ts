import { readLesson, type Lesson, type Level, type Shape } from './lesson.ts';

/**
 * Lessons that are ready: the things people ask about most, drawn once with care, so they come at once and look the same
 * whatever model is in use. Each step has its sentence for an adult and one for a child.
 */
interface Ready { title: string; is: RegExp; not?: RegExp; steps: { say: string; kid: string; draw?: Shape[]; highlight?: string[] }[] }

const nums = (id: string, values: (number | string)[], pointers: [number, string][] = [], label?: string): Shape => ({ shape: 'array', id, values: values.map(String), ...(pointers.length ? { pointers: pointers.map(([at, l]) => ({ at, label: l })) } : {}), ...(label ? { label } : {}) });
const sorted = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91];
const orders = (rows: string[][], head = ['order', 'customer', 'city', 'item'], label = 'Orders', id = 'o'): Shape => ({ shape: 'table', id, head, rows, label });
const buckets = (held: string[]): Shape => ({ shape: 'table', id: 'b', head: ['bucket', 'holds'], rows: held.map((h, i) => [String(i), h]) });
const letters: Shape = { shape: 'tree', id: 't', root: ['A', ['B', ['D'], ['E']], ['C', ['F']]] };
const net = (...arrows: [string, string, string][]): Shape[] => [{ shape: 'box', id: 'you', text: 'Browser' }, { shape: 'box', id: 'res', text: 'Resolver' }, { shape: 'text', id: 'asks', text: 'the resolver asks, in turn', size: 'small' }, { shape: 'box', id: 'root', text: 'Root server' }, { shape: 'box', id: 'com', text: '.com server' }, { shape: 'box', id: 'site', text: 'example.com server' }, ...arrows.map(([from, to, text]): Shape => ({ shape: 'arrow', from, to, text }))];

const ready: Ready[] = [
  {
    title: 'Binary search', is: /\bbinary search(?:ing)?\b|\bbisect(?:ion)? search\b|\bhalf[- ]interval search\b/, not: /\bbinary search trees?\b|\bbst\b/,
    steps: [
      { say: 'We want to find 23 in this list. It is sorted, smallest first. That is what makes the trick work.', kid: 'We are looking for 23. The numbers stand in a line, small to big, like kids lined up by height.', draw: [nums('a', sorted)] },
      { say: 'Keep two markers: lo on the first cell and hi on the last. The answer is somewhere between them.', kid: 'Put one finger on the first number and one on the last. 23 hides somewhere between your fingers.', draw: [nums('a', sorted, [[0, 'lo'], [9, 'hi']])] },
      { say: 'Look at the middle, cell 4. It holds 16. 23 is bigger, so cells 0 to 4 cannot hold it.', kid: 'Peek at the middle one. It is 16. Too small! So the whole left side is out.', draw: [nums('a', sorted, [[0, 'lo'], [9, 'hi'], [4, 'mid']])], highlight: ['a.4'] },
      { say: 'Move lo to cell 5. The new middle is cell 7, with 56. 23 is smaller, so cells 7 to 9 are out.', kid: 'Peek at the new middle. It is 56. Too big! So the right side is out too.', draw: [nums('a', sorted, [[5, 'lo'], [9, 'hi'], [7, 'mid']])], highlight: ['a.7'] },
      { say: 'Move hi to cell 6. The middle is now cell 5, and it holds 23. Found, in three looks.', kid: 'Only two numbers are left. Peek at the first: it is 23. We found it in three peeks!', draw: [nums('a', sorted, [[5, 'lo'], [6, 'hi'], [5, 'mid']])], highlight: ['a.5'] },
      { say: 'Every look throws away half of what is left. Ten cells need at most four looks, a million cells about twenty.', kid: 'Each peek throws away half. Even with a million numbers you need only about twenty peeks.', highlight: ['a.5'] },
    ],
  },
  {
    title: 'Bubble sort', is: /\bbubble[- ]?sort(?:ing)?\b/,
    steps: [
      { say: 'Bubble sort puts a list in order by comparing neighbours, pair by pair, from left to right.', kid: 'These numbers are mixed up. We fix them by looking at two neighbours at a time.', draw: [nums('a', [5, 2, 8, 1, 4])] },
      { say: 'Compare cells 0 and 1: 5 is bigger than 2, so they swap.', kid: 'Look at 5 and 2. The big one is on the left, so they swap places.', draw: [nums('a', [2, 5, 8, 1, 4])], highlight: ['a.0', 'a.1'] },
      { say: 'Compare cells 1 and 2: 5 and 8 are already in order. Nothing happens.', kid: 'Look at 5 and 8. They are fine. Nobody moves.', highlight: ['a.1', 'a.2'] },
      { say: 'Compare cells 2 and 3: 8 is bigger than 1, so they swap.', kid: 'Look at 8 and 1. The big one is on the left again, so they swap.', draw: [nums('a', [2, 5, 1, 8, 4])], highlight: ['a.2', 'a.3'] },
      { say: 'Compare cells 3 and 4: 8 and 4 swap. The biggest value has bubbled up to the end.', kid: '8 and 4 swap too. The biggest number floated to the end, like a bubble in water.', draw: [nums('a', [2, 5, 1, 4, 8], [[4, 'done']])], highlight: ['a.4'] },
      { say: 'Do the same pass again, without the last cell. Now 5 lands in its place.', kid: 'Start again from the left. This time 5 floats to its place.', draw: [nums('a', [2, 1, 4, 5, 8], [[3, 'done']])], highlight: ['a.3', 'a.4'] },
      { say: 'One more pass swaps 2 and 1, and the list is sorted. With n cells that is about n times n comparisons, so it is slow for long lists.', kid: 'One more round and every number is in line. It works, but it is slow when the line is long.', draw: [nums('a', [1, 2, 4, 5, 8])], highlight: ['a'] },
    ],
  },
  {
    title: 'Stack and queue', is: /\bstacks?\b.*\bqueues?\b|\bqueues?\b.*\bstacks?\b|^(?:a |an |the )?(?:stacks?|queues?)(?: data structures?)?$|\blifo\b|\bfifo\b/,
    steps: [
      { say: 'A stack and a queue both hold things in a row. They differ in which one comes out first.', kid: 'Here are two ways to keep things in a row. The difference is who gets to leave first.', draw: [nums('s', ['A', 'B', 'C'], [[2, 'top']], 'stack'), nums('q', ['A', 'B', 'C'], [[0, 'front'], [2, 'back']], 'queue')] },
      { say: 'Push D on the stack: it goes on top.', kid: 'A stack is like a pile of plates. A new plate, D, goes on top.', draw: [nums('s', ['A', 'B', 'C', 'D'], [[3, 'top']], 'stack'), nums('q', ['A', 'B', 'C'], [[0, 'front'], [2, 'back']], 'queue')], highlight: ['s.3'] },
      { say: 'Pop from the stack: D comes off first. Last in, first out.', kid: 'Take a plate: you take the top one, D. The last one in is the first one out.', draw: [nums('s', ['A', 'B', 'C'], [[2, 'top']], 'stack'), nums('q', ['A', 'B', 'C'], [[0, 'front'], [2, 'back']], 'queue')], highlight: ['s.2'] },
      { say: 'Add D to the queue: it joins at the back.', kid: 'A queue is like the line at a shop. D joins at the back of the line.', draw: [nums('s', ['A', 'B', 'C'], [[2, 'top']], 'stack'), nums('q', ['A', 'B', 'C', 'D'], [[0, 'front'], [3, 'back']], 'queue')], highlight: ['q.3'] },
      { say: 'Remove from the queue: A leaves, from the front. First in, first out.', kid: 'Who is served next? A, at the front. The first one in is the first one out.', draw: [nums('s', ['A', 'B', 'C'], [[2, 'top']], 'stack'), nums('q', ['B', 'C', 'D'], [[0, 'front'], [2, 'back']], 'queue')], highlight: ['q.0'] },
      { say: 'Undo and the back button use a stack. Printing jobs and waiting messages use a queue.', kid: 'Undo on a computer is a stack. Waiting for your turn is a queue.', draw: [{ shape: 'table', id: 'w', head: ['', 'stack', 'queue'], rows: [['add', 'on top', 'at the back'], ['remove', 'from the top', 'from the front'], ['rule', 'last in, first out', 'first in, first out'], ['like', 'a pile of plates', 'a line at a shop']] }] },
    ],
  },
  {
    title: 'Inserting into a linked list', is: /\blinked[- ]?lists?\b/,
    steps: [
      { say: 'A linked list is a chain. Each box holds a value and a pointer to the next box.', kid: 'A linked list is like a treasure hunt. Each box holds a thing and a note saying where the next box is.', draw: [{ shape: 'chain', id: 'l', items: ['A', 'B', 'D'] }] },
      { say: 'We want to put C between B and D.', kid: 'We want to squeeze a new box, C, between B and D.', highlight: ['l.1', 'l.2'] },
      { say: 'First make the new box. Nothing points to it yet, so the list does not know it.', kid: 'First we make the box C. Nobody has a note leading to it yet.', draw: [{ shape: 'chain', id: 'l', items: ['A', 'B', 'D'] }, { shape: 'box', id: 'n', text: 'C', color: 'green' }], highlight: ['n'] },
      { say: 'Point C at D. Do this first, so the way to D is never lost.', kid: 'Give C a note that says: next is D.', draw: [{ shape: 'chain', id: 'l', items: ['A', 'B', 'D'] }, { shape: 'box', id: 'n', text: 'C', color: 'green' }, { shape: 'arrow', from: 'n', to: 'l.2', text: 'next' }], highlight: ['n', 'l.2'] },
      { say: 'Then point B at C. The old link from B to D is replaced.', kid: 'Now change the note in B. It used to say D. Now it says C.', draw: [{ shape: 'chain', id: 'l', items: ['A', 'B', 'D'] }, { shape: 'box', id: 'n', text: 'C', color: 'green' }, { shape: 'arrow', from: 'n', to: 'l.2', text: 'next' }, { shape: 'arrow', from: 'l.1', to: 'n', text: 'next', color: 'red' }], highlight: ['l.1', 'n'] },
      { say: 'Done. No box had to move: only two pointers changed. In an array, everything after B would have shifted.', kid: 'Done! No box had to move. We only changed two notes.', draw: [{ shape: 'chain', id: 'l', items: ['A', 'B', 'C', 'D'] }], highlight: ['l.2'] },
    ],
  },
  {
    title: 'How a hash map works', is: /\bhash[- ]?(?:maps?|tables?|sets?|ing)\b|\bhash collisions?\b|\bdictionar(?:y|ies)\b.*\b(?:works?|inside|store)\b/,
    steps: [
      { say: 'A hash map stores pairs: a key and its value. It keeps them in numbered buckets.', kid: 'A hash map is a row of numbered drawers. Each thing you store has a name, its key.', draw: [buckets(['', '', '', ''])] },
      { say: 'To store cat, a hash function turns the key into a number. Say it gives 2.', kid: 'To store cat, a little machine turns the word into a number. For cat it says 2.', draw: [{ shape: 'chain', id: 'c', items: ['cat', 'hash', '2'] }, buckets(['', '', '', ''])], highlight: ['c.1'] },
      { say: 'So cat goes into bucket 2. To find it later: hash the key again and look in that one bucket.', kid: 'So cat goes into drawer 2. To find it again, ask the machine and open just that drawer.', draw: [{ shape: 'chain', id: 'c', items: ['cat', 'hash', '2'] }, buckets(['', '', 'cat', ''])], highlight: ['b.2'] },
      { say: 'dog hashes to 0, so it goes into bucket 0. No searching, wherever the key lands.', kid: 'For dog the machine says 0. Into drawer 0 it goes.', draw: [{ shape: 'chain', id: 'c', items: ['dog', 'hash', '0'] }, buckets(['dog', '', 'cat', ''])], highlight: ['b.0'] },
      { say: 'Now cow also hashes to 2. Two keys in one bucket: that is a collision.', kid: 'Uh oh. For cow the machine also says 2. But cat is already in drawer 2!', draw: [{ shape: 'chain', id: 'c', items: ['cow', 'hash', '2'] }, buckets(['dog', '', 'cat', ''])], highlight: ['c.2', 'b.2'] },
      { say: 'One fix is chaining: each bucket keeps a short list. cow is added behind cat, and a lookup checks that list.', kid: 'No problem. A drawer can hold a few things. cow goes in behind cat.', draw: [{ shape: 'chain', id: 'c', items: ['cow', 'hash', '2'] }, buckets(['dog', '', 'cat, cow', ''])], highlight: ['b.2'] },
      { say: 'With few collisions a lookup takes about one step. When the buckets fill up, the map makes more of them and hashes every key again.', kid: 'If the drawers get too full, the map gets more drawers. That keeps finding things fast.', highlight: ['b'] },
    ],
  },
  {
    title: 'Walking a binary tree', is: /\b(?:binary )?tree traversals?\b|\b(?:in|pre|post)[- ]?order\b|\btravers(?:e|ing|al)\b.*\btrees?\b|\b(?:walk|visit)(?:ing)? (?:a |the )?(?:binary )?tree\b/,
    steps: [
      { say: 'A binary tree starts at a root, A. Each node has up to two children, a left and a right one.', kid: 'A tree in a computer grows downward. A is on top. Each letter has up to two kids below it.', draw: [letters], highlight: ['t.a'] },
      { say: 'Traversal means visiting every node once. The three usual orders differ in when the parent gets its turn.', kid: 'We want to visit every letter once. There are three popular ways to walk around.', draw: [letters] },
      { say: 'Pre-order: the parent first, then everything on its left, then its right. It starts at the root.', kid: 'Way one: say hello to the parent first, then go left, then right.', draw: [letters, { shape: 'text', id: 'x', text: 'Pre-order:  A  B  D  E  C  F', size: 'big' }], highlight: ['t.a'] },
      { say: 'In-order: the left side first, then the parent, then the right. So it starts at the far left, D.', kid: 'Way two: go all the way left first. Then the parent, then right. We start at D.', draw: [letters, { shape: 'text', id: 'x', text: 'In-order:  D  B  E  A  F  C', size: 'big' }], highlight: ['t.d'] },
      { say: 'Post-order: both children first, the parent last. The root comes at the very end.', kid: 'Way three: the kids go first, the parent last. A, on top, has to wait until the end.', draw: [letters, { shape: 'text', id: 'x', text: 'Post-order:  D  E  B  F  C  A', size: 'big' }], highlight: ['t.d', 't.e'] },
      { say: 'Same tree, three orders. In a search tree, in-order gives the values sorted. Post-order is how a folder is deleted: contents first.', kid: 'Same tree, three different walks. Which one you pick depends on what you need.', draw: [{ shape: 'table', id: 'w', head: ['order', 'visits'], rows: [['pre-order', 'A B D E C F'], ['in-order', 'D B E A F C'], ['post-order', 'D E B F C A']] }] },
    ],
  },
  {
    title: 'Normalising a database', is: /\bnormali[sz](?:ation|ing|e|ed)\b|\bnormal forms?\b|\b[123]nf\b/,
    steps: [
      { say: 'This table repeats itself and packs two items into one cell. Normalising tidies it up in three steps.', kid: 'This list of orders is messy. One box even holds two things. Let us tidy it up.', draw: [orders([['1', 'Ana', 'Lima', 'pen, ink'], ['2', 'Ben', 'Oslo', 'pad']], ['order', 'customer', 'city', 'items'])] },
      { say: 'First normal form: one value in each cell. The cell with pen, ink breaks that rule.', kid: 'Rule one: only one thing in each box. This box holds two.', highlight: ['o.0.3'] },
      { say: 'So that order becomes two rows. Every cell now holds one value, but Ana and Lima are written twice.', kid: 'So we give each thing its own row. Better! But now Ana and Lima are written twice.', draw: [orders([['1', 'Ana', 'Lima', 'pen'], ['1', 'Ana', 'Lima', 'ink'], ['2', 'Ben', 'Oslo', 'pad']])], highlight: ['o.0', 'o.1'] },
      { say: 'Second normal form: every column must depend on the whole key. The customer depends on the order alone, not on the item. So the items get their own table.', kid: 'Rule two: keep things that belong together in their own list. Items get their own list.', draw: [orders([['1', 'Ana', 'Lima'], ['2', 'Ben', 'Oslo']], ['order', 'customer', 'city']), orders([['1', 'pen'], ['1', 'ink'], ['2', 'pad']], ['order', 'item'], 'Items', 'i')] },
      { say: 'Third normal form: no column may depend on another ordinary column. The city depends on the customer, not on the order.', kid: 'Rule three: the city belongs to the person, not to the order.', highlight: ['o.0.2', 'o.1.2'] },
      { say: 'So customers get their own table too. Now every fact is stored exactly once.', kid: 'So people get their own list too. Now everything is written down only once.', draw: [orders([['1', 'Ana'], ['2', 'Ben']], ['order', 'customer']), orders([['Ana', 'Lima'], ['Ben', 'Oslo']], ['customer', 'city'], 'Customers', 'c'), orders([['1', 'pen'], ['1', 'ink'], ['2', 'pad']], ['order', 'item'], 'Items', 'i')] },
      { say: 'If Ana moves, one cell changes and every order of hers is right. That is the point of normalising.', kid: 'If Ana moves to a new city, we fix it in one place. No mistakes left behind.', highlight: ['c.0.1'] },
    ],
  },
  {
    title: 'How a DNS lookup works', is: /\bdns\b|\bdomain name (?:system|servers?|lookups?|resolution)\b|\bname servers?\b/,
    steps: [
      { say: 'You type example.com. Computers find each other by number, an IP address. So the browser asks a resolver for it.', kid: 'You type a name. But computers find each other by number, like phone numbers. Who knows the number?', draw: net().slice(0, 2) },
      { say: 'The resolver is usually run by your internet provider. If it looked this name up a moment ago, it answers at once.', kid: 'The browser asks a helper called the resolver. If the helper remembers the number, we are done.', draw: [...net().slice(0, 2), { shape: 'arrow', from: 'you', to: 'res', text: 'example.com?' }], highlight: ['res'] },
      { say: 'If not, it asks a root server. The root does not know the address, but it knows who is in charge of .com.', kid: 'If not, the helper asks the boss of all names. The boss says: I do not know, ask the .com office.', draw: net(['res', 'root', '']), highlight: ['root'] },
      { say: 'The .com server does not know it either, but it knows the name server of example.com.', kid: 'The .com office says: I do not know either, but ask the example.com desk.', draw: net(['res', 'com', '']), highlight: ['com'] },
      { say: 'That server is the one that knows. It answers with the IP address.', kid: 'The example.com desk knows! It tells the helper the number.', draw: net(['site', 'res', 'IP address']), highlight: ['site'] },
      { say: 'The resolver hands the address to your browser and remembers it for a while, so the next lookup is instant.', kid: 'The helper tells your browser, and writes the number down for next time.', draw: net(['res', 'you', 'IP address']), highlight: ['you'] },
      { say: 'Now the browser connects to that address and asks for the page. The whole lookup takes a few hundredths of a second.', kid: 'Now your browser can call that number and get the page. All of this takes less than a blink.', highlight: ['you'] },
    ],
  },
];

/** What is asked for is one thing against another: that needs its own lesson. */
const versus = /\b(?:vs\.?|versus|compared (?:to|with)|difference between|differences between|or)\b/;
/** A ready lesson for that topic, in the words of that level. Null when the topic is something else. */
export function readyLesson(topic: string, level: Level = 'plain'): Lesson | null {
  const s = topic.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' .-]+/g, ' ').replace(/\s+/g, ' ').trim(); if (!s || s.length > 80) return null;
  const hit = ready.find((r) => r.is.test(s) && !r.not?.test(s)); if (!hit || versus.test(s) && hit.title !== 'Stack and queue') return null;
  return readLesson({ title: hit.title, level, steps: hit.steps.map((st) => ({ say: level === 'kid' ? st.kid : st.say, ...(st.draw ? { draw: st.draw } : {}), ...(st.highlight ? { highlight: st.highlight } : {}) })) });
}
export const readyTitles = (): string[] => ready.map((r) => r.title);
