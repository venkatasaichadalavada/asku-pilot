import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mailSearch, mailUrl } from '../../src/core/mail.ts';

const now = new Date(2026, 11, 23, 15, 0);   // a Wednesday
test('a spoken search for emails becomes a Gmail search', () => {
  for (const [words, want] of Object.entries({
    'Find emails from Ravi': 'from:ravi', 'search for emails from amazon': 'from:amazon', 'Can you search my emails for flight tickets': 'flight tickets', 'show me unread emails': 'is:unread',
    'find the email about the invoice': 'invoice', 'find emails from Ravi about the invoice last week': 'from:ravi after:2026/12/14 before:2026/12/21 invoice', 'show mails with attachments from HDFC Bank': 'from:(hdfc bank) has:attachment',
    'search for mails from yesterday': 'after:2026/12/22 before:2026/12/23', 'look for the Netflix email': 'netflix', 'search my inbox for electricity bill': 'electricity bill', 'Find unread emails from my professor please': 'from:professor is:unread',
    'open gmail and search for rent receipt': 'rent receipt', 'show me emails from the last 3 days': 'newer_than:3d', 'find emails from Priya in Gmail': 'from:priya', "show me today's emails": 'after:2026/12/23', 'do I have any emails from Google': 'from:google',
  })) assert.equal(mailSearch(words, now), want, words);
  assert.equal(mailUrl('from:ravi invoice'), 'https://mail.google.com/mail/u/0/#search/from%3Aravi+invoice');
});
test('writing, answering and other searches are left to the model', () => {
  for (const words of ['write an email to Ravi', 'send an email', 'find the email address of Ravi', 'find emails from Ravi and delete them', 'search for shoes', 'show my emails', 'open gmail', 'find the latest email from Ravi and tell me what it says', 'how many emails do I have', 'reply to this email', 'open email settings', 'find emails from him', 'show me the message', 'find a good email app', 'check the weather']) assert.equal(mailSearch(words, now), null, words);
});
