/**
 * What an open microphone hears. `forAsku` is said to him, the way a recognizer writes it down. `forOthers` is said to
 * someone else, to oneself, into a phone or in a meeting. Used by heard.test.ts.
 */
export const forAsku = [
  // Plain commands
  'open Safari', 'Open YouTube.', 'close this window', 'close the tab', 'play some music', 'pause', 'pause the video', 'next song', 'previous track', 'volume up', 'turn the volume down',
  'mute', 'unmute', 'take a screenshot', 'scroll down', 'scroll up a little', 'go back', 'go to the next page', 'zoom in', 'make it full screen', 'minimize this',
  'switch to Chrome', 'open my downloads folder', 'open the last file I downloaded', 'new tab', 'open a new tab and go to amazon.com', 'search for cheap flights to Delhi', 'google the weather in Hartford',
  'lock the screen', 'restart the computer', 'turn on dark mode', 'turn off wifi', 'turn bluetooth on', 'connect my earphones', 'empty the trash', 'copy this', 'paste it here', 'undo that', 'select all',
  'save this file', 'print this page', 'rename this file to budget', 'delete the second row', 'add a new column called total', 'sort this by date', 'make the text bigger', 'make it bold',
  // Polite and rambling
  'can you open Notes', 'could you please open my calendar', 'would you mind closing this tab', 'please play Shape of You on Spotify', 'hey can you check my email',
  'can you tell me what time it is', 'could you look up the score of the India match', 'will you remind me to call Maya at five', 'can you read this page to me',
  'okay so can you open the browser and look for a good biryani place near me', 'so I was thinking can you make a poster for the college fest', 'um can you find that file I was working on yesterday',
  'I want to watch a movie', 'I need to send an email to Ravi', 'I would like to book a table for two', "I'd like to hear some old Hindi songs", 'I want you to open the settings',
  'I need you to fill in this form', 'I have to submit this form today', 'I gotta finish this sheet', 'I wish to see my photos from Goa', 'please help me write a cover letter',
  'help me with this', 'help', 'just open Gmail', 'kindly open the attachment', 'if you can, open the second link', 'when you get a chance open my bank statement',
  // Questions
  'what is the time', "what's the time in Hyderabad right now", 'what is the capital of Australia', 'who is the prime minister of India', 'how do I take a screenshot on a Mac',
  'how much is 18 percent of 2400', 'what is 45 times 12', 'what is the square root of 144', 'where is the downloads folder', 'why is my computer so slow', 'which app is using the most memory',
  'is it going to rain tomorrow', 'are there any new emails', 'do I have any meetings today', 'does this laptop have bluetooth', 'when is Diwali next year', 'how far is Boston from Hartford',
  'what does this error mean', 'what is this', 'what is on my screen', 'who sent this', 'how many rows are in this sheet', "what's the weather like", 'how do you spell necessary', 'what day is it today',
  'can I get the directions to the airport', 'is the wifi connected', 'how old is Sachin Tendulkar', 'what is a blockchain', 'tell me a joke', 'tell me about the Mughal empire',
  // Corrections and follow-ups
  'no not that one', 'no, the other one', 'not that one, the second', 'no I meant the blue one', 'the second one', 'the first link', 'that one', 'this one', 'the other tab', 'wrong window',
  'go back to the previous one', 'make it bigger', 'make it shorter', 'a little louder', 'louder', 'again', 'do it again', 'one more time', 'try again', 'now close it', 'and send it',
  'and then close the tab', 'also add Maya to it', 'change it to tomorrow', 'not tomorrow, Friday', 'I said Hyderabad', 'no I said open Notes', 'I meant the other file',
  'you opened the wrong file', 'you missed the second row', 'that was the wrong song', 'that is not what I asked', "that's not right", "it's the wrong one", 'it should be in bold',
  'it needs a title', 'this is the wrong tab', 'stop', 'stop it', 'cancel that', 'continue', 'go on', 'keep going', 'send it', 'yes send it', 'okay do it', 'yes please', 'no thanks, close it',
  'did you send it', 'did you send the email', 'did it work', 'did it go through', 'have you finished', 'have you sent it yet', 'has it finished downloading', 'did you find it', 'did you save the file',
  'was it sent', 'was that the right one', 'were you able to find it', 'what did you do', 'what happened', 'why did you close it', 'where did it go', 'show me what you did',
  // Messages
  'message Ravi that I will be late', 'text Maya I am on my way', 'send a WhatsApp to Sam saying happy birthday', 'email Maya the report', 'reply to Ravi that I will call later',
  'call Maya', 'call Maya on WhatsApp', 'call mom', 'facetime Sam', 'write an email to my professor about the extension', 'tell Ravi I will be there at five', 'ask Maya if she is free tomorrow',
  'remind me to take my medicine at nine', 'set a timer for ten minutes', 'set an alarm for six in the morning', 'add milk to my shopping list', 'make a note that the rent is due on the first',
  // Indian English and mixed
  'Ravi ko message karo', 'YouTube kholo', 'Telugu songs pettu', 'oka manchi paata play chey', 'gaana bajao', 'mujhe batao kal ka weather kaisa hai', 'kitne baje hai', 'yeh band karo',
  'volume kam karo', 'thoda louder karo', 'please do one thing, open the mail', 'just check once if the payment went through', 'put some old melody songs', 'on the fan', 'off the bluetooth',
  'switch on the wifi', 'switch off the lights in settings', 'open that only', 'send it to Maya only', 'tell me na what is the time', 'can you do the needful and close all tabs',
  'what is the cricket score yaar', 'bro open YouTube', 'arre close this', 'ek minute, open Notes', 'latest Telugu songs', 'Hindi news', 'dark mode', 'downloads', 'settings', 'next', 'back',
  // Recognizer mistakes
  'open you tube', 'open what sapp', 'play shape of view', 'such for cats', 'search four cats', 'close the tap', 'open male', 'right an email to Maya', 'sent it', 'male Ravi the report',
  'what the time is', 'whats the whether today', 'scroll town', 'open crow', 'turn of wifi', 'new tap', 'copy that', 'paws', 'play the next won', 'reed this to me',
  // Statements that are requests
  "I can't find my resume", "I can't hear anything", "I don't know how to merge these cells", 'I am looking for a good laptop under 50000', "I'm trying to find the invoice from last month",
  "I'm looking for my passport photo", 'I forgot my wifi password', 'I lost the file I was working on', 'my screen is too bright', 'the music is too loud', 'this text is too small',
  'the video is not playing', 'this page is not loading', 'my earphones are not connecting', 'there is no sound', 'it is too dark', "it's too loud", "it's not working", "it's still loading",
  'you can close it now', 'you can stop now', 'you can send it', 'you should open the second one', 'you need to scroll down', 'you forgot the attachment', 'you did not send it',
  'we need a poster for Saturday', 'we should send the invoice to Maya', "let's open the sheet", "let's try again", "let's play some music", 'let me see the photos', 'show me', 'let me hear it',
  'I think it should be bigger', 'I think you opened the wrong one', 'I was asking about the weather', 'I told you to open Notes', 'I asked for the second one', 'I just want the summary',
  'I also need the total', 'I already told you the name, it is Maya', 'I did not ask for that', 'I mean the other one', 'I have a question', 'I was wondering what the weather is like',
  'I am hungry, order a pizza', 'I am bored, play something', "I'm tired, play some soft music", "I'm late, text Maya", 'I will be late, tell Ravi',
  'he is waiting, send the file to Ravi now', 'she wants the report, email it to Maya', 'they asked for the invoice, send it', 'we are late, message Sam',
  'tell him to open the report in Notes', 'call him on WhatsApp', 'text her on WhatsApp that I am late', 'ask them for the file by email',
  // More of everyday use
  'open the calculator', 'what is on my calendar tomorrow', 'show my recent files', 'can you make this louder', 'how do I change my wallpaper', 'I need directions to the nearest pharmacy', 'put on some lofi', 'type hello world', 'scroll to the bottom',
  'click the blue button', 'press enter', 'open the third result', 'go to gmail.com', 'check if Maya replied', 'read my last message', 'reply saying thanks', 'forward this to Sam', 'attach the resume', 'share my screen', 'record my screen',
  'I am not able to open this PDF', 'I am unable to log in', 'I do not see the send button', 'I cannot see the cursor', "I can't open this file", "I'm stuck on this form", "I'm getting an error", 'I am getting an error while saving', 'I got an error', 'I have an error here',
  'this is not what I wanted', 'this is too slow', 'this is wrong', 'that is wrong', "that's too small", 'that is the wrong file', "that's the wrong person", 'not this one', 'not this, the other one', 'the one on the left', 'the last one', 'bigger', 'smaller', 'faster', 'slower',
  'yes do that', 'yes go ahead', 'no cancel it', 'no stop', 'okay send', 'okay now open Notes', 'okay next', 'now play it', 'then email it to Maya', 'and what about tomorrow', 'what about Friday', 'how about Chennai', 'and in Mumbai',
  'so what is the answer', 'so can you do it', 'actually make it red', 'actually never mind, open Safari', 'wait, go back', 'wait stop', 'sorry, open Notes instead', 'sorry I meant Safari', 'no wait, the first one',
  'is it done', 'is it sent', 'are you done', 'are you there', 'are you listening', 'can you hear me', 'hello are you there', 'what are you doing', 'why are you so slow', 'what did I just say', 'what did I ask you',
  'we have a meeting at three, add it to the calendar', 'we need to book tickets for Friday', "we're out of milk, add it to the list", "let's watch a movie", "let's see the weather", "let's go to youtube",
  'he sent me a file, open it', 'she emailed me, read it', 'they shared a doc, open it', "it's raining, close the windows shortcut", 'you are too loud', "you're too quiet", 'you are wrong', 'you made a mistake', 'you typed it wrong', 'you skipped one',
  'thank you, now close it', 'thanks, that is all', 'good, now send it', 'perfect, save it', 'great, next one', 'nice, play the next one', 'cool, now do the same for Ravi',
  'I will dictate, type what I say', "I'll tell you what to write", 'I am going to dictate a message', "I'm going to say a number, add it to the sheet", 'I have a meeting at five, remind me', 'I had asked you to open Notes', 'I was saying open the mail',
  'what time is my flight', 'whose birthday is today', 'whom should I email', 'will it rain today', 'would it be faster by train', 'should I carry an umbrella', 'shall I send it now', 'may I know the time', 'am I connected to wifi', 'was there an email from Maya', 'were there any calls',
  'has Maya replied', 'have I got any new mail', 'did Maya reply', 'did Ravi send the file', 'did I get any messages', 'does Maya know', 'had I saved it',
] as const;

/** With his name in it, however it was written down, it is for him: also in a call, and long after he last spoke. */
export const byName = [
  'Asku open YouTube', 'Hey Asku, what is the time', 'Asku', 'hey Asku', 'okay Asku play the next one', 'what is the time, Asku', 'open Notes Asku', 'can you hear me Asku',
  "Ask you what's the time in Hyderabad right now?", 'Hey ask you, open YouTube', 'Ask you open Safari', 'ask you play some music', 'Askoo open the mail', 'Ask u, close this',
  'Ask who, open YouTube', 'Hey ask who what is the weather', 'As coo open Notes', 'Asco play music', 'Ask Q open the browser', 'Hey Ask Q, what is the time', 'Oscue, open Safari',
  'Hey a school, open YouTube', 'Askew, turn the volume up', 'Ask your open the settings', 'Hey Ask your, play the next song', 'ASCII open YouTube', 'Hey ASCII, what is the time',
  'Asku, was it restarted', 'Asku I will call you back', 'yeah Asku', 'Asku you can open the settings', 'you can open the settings Asku', 'thanks Asku', 'Asku stop',
  'okay ask you what is two plus two', 'Ask you, did you send it', 'Hello Asku', 'Asku are you there', 'ask you are you there', 'Asku can you watch me', 'A sku open Mail', 'As ku, open Mail',
  'what is the time, ask you', 'open YouTube, askoo', 'close it Asku please',
] as const;

export const forOthers = [
  // The owner's logbook
  "Was it restarted it's like a new system", 'You can open and call me direct', 'Yeah', 'Never mind call your name', "Yeah I'll I'll fix that husband",
  // Short answers and noises
  'okay', 'okay okay', 'hmm', 'hmm right', 'yeah yeah', 'yep', 'no', 'nope', 'nah', 'right', 'sure', 'fine', 'cool', 'nice', 'great', 'exactly', 'true', 'really', 'what', 'sorry',
  'thanks', 'thank you', 'bye', 'hello', 'hi', 'hey', 'one sec', 'one second', 'hold on', 'wait', 'never mind', 'forget it', 'leave it', 'let it be', 'yeah okay', 'okay bye', 'oh okay',
  'yeah right', 'no no', 'yes yes', 'okay fine', 'oh nice', 'ha ha', 'haha', 'oh', 'ah okay', 'acha', 'accha theek hai', 'haan', 'haan haan', 'theek hai', 'sare', 'avunu', 'ledu',
  'I see', 'got it', 'makes sense', 'no way', 'oh really', 'of course', 'not really', 'maybe', 'maybe later', 'I guess', 'I know', 'I know right', "I don't know", 'no idea', 'same here',
  'good morning', 'good night', 'see you', 'see you later', 'take care', 'bless you', 'excuse me', 'pardon', 'come again', 'say that again', 'tell me', 'go ahead', 'after you',
  // To someone in the room
  "I'll call you back in five minutes", "I'll be there in ten minutes", "I'll do it tomorrow", "I'll fix that later", "I'm coming", "I'm on my way", "I'm almost done", "I'm in a meeting right now",
  "I'm not sure about that", "I'm so tired today", 'I am going to the store', 'I was there yesterday', 'I told him it was too late', 'I think he is right', 'I thought you were coming',
  'I guess we can leave now', 'I know what you mean', 'I said the same thing to her', 'I mean it was fine', 'I just got home', 'I already ate', "I don't think so", "I didn't see him",
  'I have been waiting for an hour', 'I had lunch already', 'I can come on Saturday', 'I could not sleep last night', 'I should go now', 'I did my best',
  'you can call me directly', 'you can come whenever you like', 'you could have told me earlier', 'you should talk to him', 'you should have seen his face', 'you may sit down',
  'you have to be kidding', 'you need to relax', 'you know what I mean', 'you said you would come', 'you told me that already', 'you always say that', 'you never listen',
  'he said he would come tomorrow', 'he is not coming today', "he's always late", 'he was there with us on Sunday', 'she told me about it', "she's on leave this week", 'she will call you',
  'they had dinner already', "they're moving to Dallas", 'they are not ready yet', 'we are going to the store', "we're running late", 'we should leave by six', 'we went there last year',
  "we'll see", 'we can talk about it later', "it's like a new system", "it's just a phase", "it's not that simple", "it's so hot today", "it's a long story", "it's the same everywhere",
  'was it raining there', 'were they at home', 'did he call you', 'did she say anything', 'did they come', 'has he eaten', 'have they left', 'had it been there before', 'did we pay the rent',
  'did you eat', 'did you eat lunch', 'did you sleep well', 'have you eaten', 'did you call your mother', 'have you seen my keys', 'did you talk to him', 'were you at the party',
  'tell him I am busy', 'tell her to wait', 'tell them we are coming', 'call him later', 'call her now', 'ask him yourself', 'ask her about it', 'text them the address', 'meet him at the gate',
  'see them tomorrow', 'ping her once', 'call your mother', 'call your brother first', 'so I told him no', 'and he just left', 'but she never called back', 'well I was not there',
  'actually I was thinking the same', 'bro I told you', 'man I am tired', 'dude you should have come', 'mom I am eating', 'dad I will call you later', 'sir I will send it by evening',
  'madam I was absent yesterday', 'see I told you', 'look I am not angry', 'listen I have to go', 'yeah he was there with us on Sunday and it was so hot',
  'no I was at home', 'yes I did', 'no I did not', 'yeah I know', 'okay I will', 'oh I see', 'yeah we did', "no he didn't", "yes she's here", "okay I'm coming",
  // On the phone and in meetings
  'hello, yes, I can hear you', 'yeah I can hear you now', 'you are on mute', "I'll share my screen in a second", "I'm sharing my screen now", 'we will circle back on that',
  "we're waiting for two more people", 'I think we lost him', "he's dropped off", "she's joining late", 'they said the deadline is Friday', "I'll send the notes after the meeting",
  "I'll follow up with her tomorrow", 'we discussed that last week', "it's on the roadmap", "I'm fine thanks how are you", "I'm good, how about you", 'I was just about to call you',
  "I'll call you tomorrow", "I'll talk to you later", 'we should catch up soon', 'you take care', 'you too', 'you first', "I've got another call", "I've been meaning to tell you",
  "he'll be back on Monday", "she'd love that", "they've already paid", "we've been through this", "I'd rather not", "I'd say around six",
  // To oneself
  'what the hell', 'oh my god', 'damn it', 'oh shit man', 'come on', 'seriously', 'ugh', 'oh no', 'not again', 'so tired', 'so boring', 'too much', 'whatever', 'oh well', 'never again',
  'where was I', 'what was I saying', 'let me think', 'let me see', 'one thing at a time', 'almost there', 'there we go', 'here we go', 'that should do it', 'oops', 'my bad', 'so anyway',
  // Other languages written as nonsense
  'Kahi Praveen Singh B6 Anta', 'Chinnaga EPPS Chinna EPS meeda', 'Nuvvu Eppudu Vasthav Ra Mari', 'Mari Nenu Raledu Kada Appudu', 'Tum Kab Aaoge Ghar Pe Batao Na',
  // More of the room
  'I was just telling her about the trip', 'you would not believe what happened', 'he is such a nice guy', 'she did not even call', 'they never told us', 'we had so much fun', 'it was a great movie', 'that was so funny', 'this is so good',
  'there was a lot of traffic', 'there is no way he said that', 'my mother is coming tomorrow', 'my boss is so annoying', 'your phone is ringing', 'your food is getting cold', 'his car broke down', 'her flight got delayed', 'our team won',
  'the food was amazing', 'the traffic was terrible', 'the meeting got postponed', 'dinner is ready', 'lunch is at one', 'somebody is at the door', 'nobody told me', 'everyone is waiting', 'come here', 'come here for a second', 'sit down', 'wait for me',
  'give me a minute', 'give me a second', 'pass me the charger', 'hand me that', 'bring me some water', 'get me a coffee', 'eat your food', 'drink some water', 'wake up', 'hurry up', 'be quiet', 'shut up', 'calm down', 'relax', 'listen to me',
  'look at this', 'look at that', 'see this', 'check this out', 'guess what', 'you know what', 'by the way', 'long story short', 'to be honest', 'honestly', 'literally', 'basically', 'I swear', 'trust me', 'believe me', 'no problem', 'no worries', 'all good', 'sounds good', 'good idea', 'good job', 'well done',
  'how are you', 'how are you doing', "how's it going", 'what are you up to', "what's up", 'where are you', 'where are you going', 'when are you coming', 'when will you be home', 'who was that', 'who is it', 'who is at the door', 'why are you late', 'why did you do that', 'what did he say', 'what did she want',
  'are you coming', 'are you hungry', 'are you okay', 'are you serious', 'is he coming', 'is she okay', 'is dinner ready', 'is anyone home', 'do you want tea', 'do you want some', 'do you remember', 'do you know him', 'does he know', 'can you come here', 'can you pass the salt', 'could you hold this', 'will you be home tonight', 'would you like some coffee', 'should we go', 'shall we leave',
  'love you', 'love you too', 'miss you', 'talk to you later', 'call you later', 'catch you later', 'speak soon', 'have a good day', 'have fun', 'drive safe', 'sleep well', 'happy birthday', 'congratulations', 'all the best', 'best of luck',
  'amma nenu vastunna', 'nenu tinnanu', 'kya kar rahe ho', 'khana kha liya', 'chalo chalte hain', 'main aa raha hoon', 'em chestunnav', 'ekkada unnav', 'tinnava', 'baagunnava', 'kaise ho', 'kahan ho', 'theek hoon',
] as const;

/**
 * Said to him, yet dropped a while after his last answer, on purpose. A correction or "that one" belongs to what he just
 * did. Five minutes later nothing is left that it could be about.
 */
export const soonOnly = [
  'no I meant the blue one', 'that one', 'this one', 'I said Hyderabad', 'no I said open Notes', 'I meant the other file', 'was that the right one',
  'were you able to find it', 'sent it', 'new tap', 'paws', 'I think it should be bigger', 'I think you opened the wrong one', 'I already told you the name, it is Maya',
  'I did not ask for that', 'I mean the other one', "you're too quiet",
] as const;

/** Said to him and still dropped, because the same words are said to people all day: "was it restarted", "we should leave". */
export const missed = [
  'was it sent', "I can't hear anything", 'we should send the invoice to Maya', 'I was saying open the mail',
] as const;

/**
 * Said to someone else, yet let through, on purpose: nothing in the words tells them from a request. "How are you" and
 * "your phone is ringing" may be for him. A model that sees the whole sentence is the better judge of those.
 */
export const letThrough = [
  'come again', 'say that again', 'tell me', 'go ahead', 'let me think', 'Nuvvu Eppudu Vasthav Ra Mari', 'Tum Kab Aaoge Ghar Pe Batao Na',
  'you would not believe what happened', 'it was a great movie', 'this is so good', 'there is no way he said that', 'my mother is coming tomorrow',
  'my boss is so annoying', 'your phone is ringing', 'your food is getting cold', 'his car broke down', 'her flight got delayed', 'our team won', 'the food was amazing',
  'the traffic was terrible', 'the meeting got postponed', 'dinner is ready', 'lunch is at one', 'somebody is at the door', 'nobody told me', 'everyone is waiting',
  'come here for a second', 'wait for me', 'pass me the charger', 'hand me that', 'bring me some water', 'get me a coffee', 'eat your food', 'drink some water',
  'listen to me', 'look at this', 'look at that', 'check this out', 'how are you', 'how are you doing', "how's it going", 'what are you up to', "what's up",
  'where are you', 'where are you going', 'when are you coming', 'when will you be home', 'who was that', 'who is it', 'who is at the door', 'why are you late',
  'why did you do that', 'what did he say', 'what did she want', 'are you coming', 'are you hungry', 'are you okay', 'are you serious', 'is dinner ready',
  'is anyone home', 'do you want tea', 'do you want some', 'do you remember', 'do you know him', 'can you come here', 'can you pass the salt', 'could you hold this',
  'will you be home tonight', 'would you like some coffee', 'should we go', 'shall we leave', 'amma nenu vastunna', 'kya kar rahe ho', 'khana kha liya',
  'chalo chalte hain', 'ekkada unnav', 'kaise ho', 'kahan ho', 'did you eat', 'did you eat lunch', 'did you sleep well', 'have you eaten', 'did you call your mother',
  'have you seen my keys', 'were you at the party', "it's on the roadmap", 'that was so funny', 'there was a lot of traffic', 'be quiet', 'shut up', 'calm down', 'relax',
  'see this', 'nenu tinnanu', 'em chestunnav', 'tinnava', 'baagunnava', 'theek hoon',
] as const;
