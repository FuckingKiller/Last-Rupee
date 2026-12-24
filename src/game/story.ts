import type { CarId } from './cars';
import type { PlaceId } from './layout';

/** Three women who will talk to a nobody, and three who will not. */
export type PersonId = 'meher' | 'gauri' | 'ananya' | 'roxy' | 'tanya' | 'kiara';
export type StarId = 'meher' | 'gauri' | 'ananya';
export type SpeakerId = PersonId | 'veer' | 'bunty' | 'dada' | 'rohan' | 'aaji' | 'guard' | 'koli' | 'riderm' | 'riderf' | 'manm' | 'manf' | 'goon';

export interface Speaker {
  name: string;
  role: string;
  color: string;
  ink: string;
  fem?: boolean;
}

export const CAST: Record<SpeakerId, Speaker> = {
  veer: { name: 'Veer Salvi', role: '25, the one-rupee boy', color: '#d98a1f', ink: '#1b1206' },
  bunty: { name: 'Bunty', role: 'Chai stall, best friend, bad advice', color: '#e2b23c', ink: '#1b1606' },
  dada: { name: 'Dada Shinde', role: 'Lends money. Collects it', color: '#7a6a45', ink: '#fbf6e8' },
  rohan: { name: 'Rohan Khurana', role: 'Heir to Khurana Group', color: '#5b6068', ink: '#f6f6f4' },
  meher: { name: 'Meher Qureshi', role: '24, seamstress at Rangrez Tailors', color: '#17797b', ink: '#f1fbfa', fem: true },
  gauri: { name: 'Gauri Kamble', role: '26, coach at the Akhada', color: '#c2571a', ink: '#fff6ee', fem: true },
  ananya: { name: 'Ananya Iyer', role: '25, midnight voice of Radio Dhadkan', color: '#5b3f9c', ink: '#f6f2ff', fem: true },
  roxy: { name: 'Roxy D’Costa', role: '27, street racer, tattoo artist', color: '#b3202a', ink: '#fff3f0', fem: true },
  tanya: { name: 'Tanya Khurana', role: '29, owns the night in Navsagar', color: '#0f7a55', ink: '#f0fbf6', fem: true },
  kiara: { name: 'Kiara Mehta', role: '25, on every billboard', color: '#a3246c', ink: '#fff1f8', fem: true },
  aaji: { name: 'Aaji', role: 'Room 9, Sitaram Chawl', color: '#a35a7a', ink: '#fff5fa', fem: true },
  guard: { name: 'Doorman', role: 'Hotel Samudra', color: '#3f4a5a', ink: '#f4f7fb' },
  koli: { name: 'Koli Anna', role: 'Fishes off the jetty', color: '#2f7a9c', ink: '#f2fbff' },
  riderm: { name: 'Passenger', role: '', color: '#6b7a55', ink: '#fbfdf5' },
  riderf: { name: 'Passenger', role: '', color: '#6b7a55', ink: '#fbfdf5', fem: true },
  manm: { name: 'Passer-by', role: '', color: '#6b7a55', ink: '#fbfdf5' },
  manf: { name: 'Passer-by', role: '', color: '#6b7a55', ink: '#fbfdf5', fem: true },
  goon: { name: 'Shinde’s man', role: '', color: '#4a4a4f', ink: '#ffffff' },
};

/* ---------- dialogue ---------- */

export type Flags = Record<string, number | undefined>;
export type Mood = 'calm' | 'smile' | 'laugh' | 'flirt' | 'sad' | 'angry' | 'cold' | 'shock' | 'proud';

export interface Choice {
  text: string;
  reply?: string;
  mood?: Mood;
  /** who answers, if not the last person who spoke */
  by?: SpeakerId;
  /** trust with the person you are talking to */
  r?: number;
  /** spark: how much she wants you around */
  s?: number;
  /** changes how brave she feels about being looked at */
  conf?: number;
  /** what Veer is turning into; high means king, low means man */
  ego?: number;
  flag?: string;
  /** what she remembers about you */
  note?: string;
  rep?: number;
  cash?: number;
  act?: string;
}
export type Line = { who: SpeakerId; text: string; mood?: Mood; when?: (f: Flags) => boolean };
export type Beat = Line | { pick: Choice[] };

const say = (who: SpeakerId, text: string, mood?: Mood, when?: (f: Flags) => boolean): Line => ({ who, text, mood, when });
const ask = (...pick: Choice[]): Beat => ({ pick });

/* ---------- the night it happened ---------- */

export const PROLOGUE: Beat[] = [
  say('guard', 'Deliveries go round the back, boss.', 'cold'),
  say('veer', 'I’m not a delivery. I’m meeting someone.'),
  say('kiara', 'Veer. Please. Not here.', 'sad'),
  say('veer', 'You said nine o’clock. I sold the bike, Kia. I got the ring.', 'smile'),
  say('rohan', 'Is this him? These are the four years you told me about?', 'laugh'),
  say('kiara', 'I was tired of being poor, Veer. That isn’t a crime.', 'sad'),
  say('rohan', 'What do you do, Veer? No, let me guess. You have potential.', 'flirt'),
  say('rohan', 'Here. One rupee. That is what four years were worth. Keep the change.', 'cold'),
  ask(
    { text: 'I’m going to bring this back to you.', flag: 'vow', ego: 1, reply: 'Somebody got that on video, yes? Good.', by: 'rohan', mood: 'laugh' },
    { text: 'Kia. Just look at me.', flag: 'begged', reply: 'I can’t. If I look at you, I won’t go in.', by: 'kiara', mood: 'sad' },
    { text: 'Four years. And you laughed.', flag: 'hurt', reply: 'I didn’t laugh, Veer. I want you to know that I didn’t.', by: 'kiara', mood: 'sad' },
  ),
];

/* ---------- story ---------- */

export type StoryId = 'coin' | 'gown' | 'knuckles' | 'tape' | 'boost' | 'race' | 'list' | 'ledger' | 'call' | 'notice' | 'debut' | 'gala' | 'roof';

export interface Chapter {
  title: string;
  who: SpeakerId;
  at: PlaceId;
  day: number;
  hour: number;
  cast?: SpeakerId[];
  /** scenes happen in this order: intro, whatever you play, outro */
  intro: Beat[];
  mid?: Beat[];
  outro: Beat[];
}

export const CHAPTERS: Record<StoryId, Chapter> = {
  coin: {
    title: 'Three breakfasts',
    who: 'bunty',
    at: 'taco',
    day: 1,
    hour: 7,
    intro: [
      say('bunty', 'There he is! Navsagar’s most famous man. Eleven million views, brother.', 'laugh'),
      say('veer', 'I lost the job. They said the customers were laughing.', 'sad'),
      say('bunty', 'Then you need wheels, not sympathy. See her? Basanti. My uncle’s auto. She starts when she feels loved.', 'smile'),
      say('veer', 'I have one rupee, Bunty.'),
      say('bunty', 'So pay me back when you have two.', 'smile'),
      say('bunty', 'He’s getting engaged to her on the thirtieth. Hotel Samudra. The whole city is invited. Except, you know. You.', 'sad'),
      ask(
        { text: 'Then I have thirty days to get invited.', ego: 1, rep: 2, reply: 'That is the stupidest plan I have ever loved.', mood: 'laugh' },
        { text: 'I’m giving him his rupee back. To his face.', rep: 2, reply: 'Personally, I’d throw it. But yes.', mood: 'laugh' },
        { text: 'I don’t care about them.', ego: -1, reply: 'You said that with your whole jaw, brother.', mood: 'calm' },
      ),
      say('bunty', 'Start small. Three breakfasts, three offices. Drive like the eggs are watching.', 'smile'),
    ],
    outro: [
      say('bunty', 'Look at that. Real money. How does it feel?', 'smile'),
      say('veer', 'Like three hundred rupees.'),
      say('bunty', 'That’s three hundred times yesterday. Do that maths, genius.', 'laugh'),
      say('bunty', 'The tailor on Bazaar Road needs a driver. Ask for Meher. And don’t flirt. She has scissors.', 'smile'),
    ],
  },
  gown: {
    title: 'Forty hours by hand',
    who: 'meher',
    at: 'threads',
    day: 1,
    hour: 9,
    cast: ['guard'],
    intro: [
      say('meher', 'You’re the driver? Oh. You’re him.', 'shock'),
      say('veer', 'Go on. Laugh. Everybody gets one.', 'cold'),
      say('meher', 'I wasn’t going to. I sewed that shirt. The one in the video. It was a good shirt.', 'calm'),
      say('meher', 'This gown goes to the Khurana party. Forty hours, by hand. If you brake hard it creases, and if it creases I don’t get paid.'),
      ask(
        { text: 'I’ll drive like it’s asleep.', r: 4, reply: 'Good. It’s the most expensive thing I’ve ever slept next to.', mood: 'smile' },
        { text: 'You made that? You?', r: 6, conf: 4, reply: 'Nobody ever says it like that. Yes. Me.', mood: 'proud', note: 'Looked at my work before he looked at me.' },
        { text: 'Who’s wearing it?', r: 1, reply: 'Kiara Mehta. I’m sorry. I thought you knew.', mood: 'sad' },
      ),
    ],
    outro: [
      say('guard', 'Deliveries, kitchen door. Both of you.', 'cold'),
      say('meher', 'Forty hours. They paid me for ten. They said the rest was exposure.', 'sad'),
      ask(
        { text: 'Take my fare. You earned it.', r: 9, s: 3, ego: -1, cash: -300, flag: 'paid_meher', reply: 'That’s your whole day. I’m writing it down. I’ll pay it back in suits.', mood: 'smile', note: 'Gave me his only three hundred rupees.' },
        { text: 'Go back in there and say your name.', r: 7, conf: 8, flag: 'named_meher', reply: 'I did it. I said my name, and they paid for twenty. My hands are shaking.', mood: 'proud', note: 'Sent me back in to say my own name.' },
        { text: 'That’s how it is for people like us.', r: -2, ego: 1, reply: 'That’s what I’m afraid of. That you’re right.', mood: 'sad', note: 'Told me to accept it.' },
      ),
      say('meher', 'Come to the shop when you have some money. You can’t walk into that hotel in that shirt. It’s a good shirt. But no.', 'smile'),
    ],
  },
  knuckles: {
    title: 'You hit like an apology',
    who: 'dada',
    at: 'bo',
    day: 2,
    hour: 8,
    intro: [
      say('dada', 'The one-rupee boy. Sit. No? Then stand. They’re your knees.', 'calm'),
      say('veer', 'My mother’s bangles. I’ve come to ask the price.'),
      say('dada', 'Forty thousand. Last month it was thirty. Interest is like the monsoon, son. Nobody sends for it.', 'smile'),
      say('veer', 'She wore them every day for twenty years.', 'sad'),
      say('dada', 'Then she’ll know them when she sees them on somebody else.', 'cold'),
      ask(
        { text: 'Keep them safe. I’m coming back.', ego: -1, rep: 2, reply: 'Safe costs extra. Boys! Show him the road.', mood: 'laugh' },
        { text: 'You’re a thief with a calculator.', ego: 1, flag: 'insulted_dada', reply: 'And you’re a joke with a following. Boys! Show him the road.', mood: 'angry' },
      ),
    ],
    mid: [
      say('gauri', 'You hit like you’re saying sorry.', 'cold'),
      say('veer', 'There were two of them.'),
      say('gauri', 'There are always two of them. Come to the Akhada. I’m not being nice. I just can’t watch that again.', 'calm'),
    ],
    outro: [
      say('gauri', 'Better. Your left is still a rumour. But better.', 'smile'),
      say('veer', 'It’s forty degrees. Why do you train in a hoodie?'),
      say('gauri', 'Because if I take it off, the boys stop training and start looking. Then they say I look like a man. Same boys.', 'sad'),
      ask(
        { text: 'You put me on the floor with one hand. It was beautiful.', r: 7, s: 5, conf: 6, reply: 'Say terrifying. I like terrifying.', mood: 'smile', note: 'Called my right hook beautiful.' },
        { text: 'Then fight in front of them. Lights, crowd, everything.', r: 6, conf: 10, flag: 'gauri_ring', reply: 'Nobody pays to watch me, Veer. But go on. Say it again.', mood: 'proud', note: 'Said I should fight under lights.' },
        { text: 'Just ignore them.', r: 1, reply: 'Wow. Never thought of that. Thank you, doctor.', mood: 'cold' },
      ),
    ],
  },
  tape: {
    title: 'The voice at midnight',
    who: 'ananya',
    at: 'radio',
    day: 3,
    hour: 21,
    intro: [
      say('ananya', 'We’re closed. And the lady you want is asleep. She sounds exactly like me. It’s a coincidence.', 'shock'),
      say('veer', 'You’re Midnight Ananya. I drive to your show.', 'smile'),
      say('ananya', 'Please lower your voice. My mother thinks I do accounts.', 'shock'),
      say('ananya', 'I recorded a song. My own. My producer took the tape, and tomorrow it comes out with another girl’s face on it.', 'sad'),
      ask(
        { text: 'I’d know your voice anywhere.', r: 6, s: 5, reply: 'You would? Nobody has ever recognised me for anything.', mood: 'smile', note: 'Knew me by my voice alone.' },
        { text: 'Why not sing it yourself, on a stage?', r: 4, conf: 5, reply: 'Look at me. I’m a cardigan with a microphone.', mood: 'sad', note: 'Asked why I don’t sing on a stage.' },
        { text: 'Where is he now?', r: 3, reply: 'Straight to business. My mother would like you.', mood: 'calm' },
      ),
      say('ananya', 'He’s driving it to the docks to sell it. Black car. I can’t follow him. I can’t even drive.'),
    ],
    outro: [
      say('ananya', 'You got it. It has tea on it. He put tea on my song.', 'angry'),
      say('veer', 'Sing it.', 'calm'),
      say('ananya', 'Here? No. All right. Turn around. I can’t if you look.', 'shock'),
      say('ananya', 'That’s the first time I’ve done that with somebody awake.', 'smile'),
      ask(
        { text: 'Next time I’m not turning around.', r: 5, s: 8, conf: 6, reply: 'Next time. Listen to him. Next time.', mood: 'flirt', note: 'Said there would be a next time.' },
        { text: 'The whole dock stopped working to listen.', r: 7, conf: 8, reply: 'They did? Even the crane? Even the crane stopped.', mood: 'proud', note: 'Noticed that the crane stopped.' },
        { text: 'It’s good. You could make money from it.', r: 1, ego: 1, reply: 'Yes. That’s what the last one said, too.', mood: 'cold', note: 'Saw money first.' },
      ),
    ],
  },
  boost: {
    title: 'Faster furniture',
    who: 'roxy',
    at: 'garage',
    day: 4,
    hour: 16,
    intro: [
      say('roxy', 'No. We don’t do autos, we don’t do autographs, and we don’t do sad.', 'cold'),
      say('veer', 'I want to race.'),
      say('roxy', 'In that? Babe, I’ve seen faster furniture.', 'laugh'),
      ask(
        { text: 'So put a bottle on her and find out.', s: 5, r: 3, reply: 'Ha! Okay. Now I’m listening.', mood: 'flirt', note: 'Asked for nitro on an auto. Insane.' },
        { text: 'You’re scared of three wheels.', s: 6, r: 1, ego: 1, reply: 'I’m scared of nothing. I’m allergic to losers.', mood: 'smile', note: 'Tried to insult me into it. Worked.' },
        { text: 'What would it take?', r: 3, reply: 'Nerve. Most people come in here with a wallet instead.', mood: 'calm' },
      ),
      say('roxy', 'Fine. I’m bolting nitro to it, because I want to see what happens. If you die, I’m keeping the horn.', 'smile'),
    ],
    outro: [
      say('roxy', 'You screamed at the third gate. I heard it from here.', 'laugh'),
      say('veer', 'That was the auto.'),
      say('roxy', 'Tonight, eight o’clock, Ambedkar Marg. Winner takes twelve thousand and gets to talk to me like a person.', 'flirt'),
    ],
  },
  race: {
    title: 'Ambedkar Marg, eight o’clock',
    who: 'roxy',
    at: 'garage',
    day: 4,
    hour: 20,
    intro: [
      say('roxy', 'Three drivers. One hates you, one is drunk on himself, and the one in red is mine. Beat them all.', 'smile'),
      say('veer', 'And if I lose?'),
      say('roxy', 'Then you’re a man with a coin again.', 'cold'),
    ],
    outro: [
      say('roxy', 'An auto. I lost ten thousand rupees to an auto. I’m not even angry. I’m a bit in love.', 'laugh'),
      say('veer', 'With me?', 'flirt'),
      say('roxy', 'With the auto. Roxanne D’Costa. You’ve earned all the syllables.', 'smile'),
      ask(
        { text: 'What’s the one on your arm?', r: 7, reply: 'My brother’s bike. He raced. Past tense. You’re the first to ask and not just stare.', mood: 'sad', note: 'Asked about the tattoo and listened.' },
        { text: 'Have dinner with me, Roxanne.', s: 7, r: 1, reply: 'Win me something first. Then we’ll see if you eat with your mouth closed.', mood: 'flirt', note: 'Asked me out with oil on his face.' },
      ),
      say('roxy', 'I do ink upstairs. Bring yourself. Bring somebody shy. I’m good with shy.', 'smile'),
    ],
  },
  list: {
    title: 'Thirty seconds',
    who: 'tanya',
    at: 'tower',
    day: 8,
    hour: 21,
    intro: [
      say('tanya', 'You have thirty seconds. You used four of them walking.', 'cold'),
      say('veer', 'You’re Tanya Khurana.'),
      say('tanya', 'And you’re the coin. My brother plays that video at dinner. I have never once laughed, if that helps.', 'calm'),
      say('veer', 'Why not?'),
      say('tanya', 'Because he did the same thing to me. Only with a company.', 'angry'),
      ask(
        { text: 'Then we want the same thing.', r: 5, s: 3, reply: 'We might. I want it in better shoes.', mood: 'smile', note: 'Offered me an alliance, not a drink.' },
        { text: 'Twenty seconds left. Dance with me.', s: 8, ego: 1, reply: 'Oh, he’s got nerve. Somebody should have filmed that instead.', mood: 'flirt', note: 'Asked me to dance with twenty seconds left.' },
        { text: 'I’m sorry he did that.', r: 6, ego: -1, reply: 'Nobody says sorry in this building. It echoes.', mood: 'sad', note: 'Said sorry. Nobody does.' },
      ),
      say('tanya', 'I need to leave without his men knowing where I went. Can you drive, or do you only own the suit?', 'calm'),
    ],
    outro: [
      say('tanya', 'Rohan is broke. You didn’t know? Nobody does. He’s borrowing against land he doesn’t own.', 'cold'),
      say('veer', 'What land?'),
      say('tanya', 'A chawl. A tailor’s shop. Some gym. Small places. Nobody important.', 'calm'),
      say('veer', 'I live there.', 'angry'),
      say('tanya', 'Then I’m sorry. I’ve been rich so long that I said that out loud.', 'sad'),
      say('tanya', 'The proof is a ledger. A moneylender keeps it. His name is Shinde.', 'calm'),
    ],
  },
  ledger: {
    title: 'The same villain twice',
    who: 'bunty',
    at: 'taco',
    day: 11,
    hour: 20,
    intro: [
      say('bunty', 'So the man with your mother’s bangles also has the book that ruins Rohan. God is lazy. He used the same villain twice.', 'laugh'),
      say('veer', 'Shinde’s collector moves the ledger tonight. I follow him. I take it.'),
      say('bunty', 'And his men?', 'shock'),
      say('veer', 'Gauri says my left is no longer a rumour.', 'smile'),
      ask(
        { text: 'Stay here, Bunty. This one’s mine.', ego: 1, reply: 'I was hoping you’d say that. I have a kettle on.', mood: 'smile' },
        { text: 'If I don’t come back, wash your own glasses.', ego: -1, reply: 'Come back. I don’t know where the soap is.', mood: 'sad' },
      ),
    ],
    outro: [
      say('bunty', 'You did it. And you’re bleeding on my menu.', 'shock'),
      say('veer', 'Khurana. Khurana. Khurana. He’s mortgaged the whole street. And there’s a witness on every page.'),
      say('bunty', 'Who?'),
      say('veer', 'K. Mehta. It’s Kiara’s signature.', 'shock'),
      say('bunty', 'These were in the bag, too. I think they’re your mother’s.', 'smile'),
      ask(
        { text: 'They’re hers. They still have the dent.', ego: -2, flag: 'bangles', rep: 6, reply: 'Then tonight you’re rich, brother. Drink your chai.', mood: 'smile' },
        { text: 'Good. Now I have leverage.', ego: 2, rep: 6, reply: 'I said bangles, Veer. Not leverage. Listen to yourself.', mood: 'sad' },
      ),
    ],
  },
  call: {
    title: 'What she signed',
    who: 'kiara',
    at: 'pier',
    day: 15,
    hour: 22,
    intro: [
      say('kiara', 'You came. I didn’t think you’d come.', 'sad'),
      say('veer', 'Your name is on every page, Kia.', 'cold'),
      say('kiara', 'He told me they were modelling contracts. I signed forty of them. I was so happy to be asked for my signature.', 'sad'),
      ask(
        { text: 'Did you ever love me?', r: 5, s: 5, reply: 'Yes. And we shared one plate, and I was hungry. Both things are true.', mood: 'sad', note: 'Asked if I ever loved him.' },
        { text: 'You laughed on those steps.', r: 1, ego: 1, reply: 'I didn’t laugh. I’ve watched it a hundred times to be sure.', mood: 'sad', note: 'Still thinks I laughed.' },
        { text: 'Are you safe there?', r: 8, ego: -1, reply: 'No. You’re the first person to ask. No, Veer, I’m not.', mood: 'shock', note: 'Asked if I was safe. Before anything else.' },
      ),
      say('kiara', 'That car has been behind me since the hotel. It’s him. He knows I called you.', 'shock'),
    ],
    outro: [
      say('kiara', 'You used to be afraid of traffic.', 'smile'),
      say('veer', 'I used to be a lot of things.'),
      say('kiara', 'I’ll tell the truth, in front of everybody. On the thirtieth. I just need you to be there when I do.', 'calm'),
      ask(
        { text: 'I’ll be there. For the truth, not for us.', r: 6, ego: -1, flag: 'kiara_truth', reply: 'That’s fair. That’s more than fair.', mood: 'sad', note: 'Promised to stand there. Not for us.' },
        { text: 'I’ll be there. Maybe for us, too.', r: 5, s: 10, flag: 'kiara_us', reply: 'Don’t say maybe like that. I’ll believe you.', mood: 'smile', note: 'Said maybe. For us.' },
        { text: 'You’ll do it because I have the ledger.', r: -8, ego: 3, flag: 'kiara_forced', reply: 'There he is. You sound exactly like Rohan.', mood: 'cold', note: 'Threatened me with the ledger.' },
      ),
    ],
  },
  notice: {
    title: 'The notice',
    who: 'aaji',
    at: 'motel',
    day: 19,
    hour: 9,
    cast: ['gauri'],
    intro: [
      say('aaji', 'Forty-one years. And they send a boy with a bucket of glue.', 'sad'),
      say('veer', 'What does it say?'),
      say('aaji', 'It says this building is dangerous. The only dangerous thing in this building is me.', 'angry'),
      say('aaji', 'Five families must sign, and the court must stamp it by evening. Shinde’s men are already on the stairs.', 'calm'),
      ask(
        { text: 'Nobody is touching this house, Aaji.', ego: -1, rep: 4, reply: 'Your mother said that, once, with a broom in her hand.', mood: 'smile' },
        { text: 'I could just move you somewhere better.', ego: 2, reply: 'Somewhere better than my own door? Money has made you deaf, child.', mood: 'cold' },
      ),
    ],
    outro: [
      say('gauri', 'Five of them. On your own stairs. I only had to hit two.', 'proud'),
      say('aaji', 'The stamp is still wet. I’m going to frame it next to God.', 'laugh'),
      say('gauri', 'You held your left up. The whole time.', 'smile'),
      say('veer', 'I had a good coach.', 'smile'),
    ],
  },
  debut: {
    title: 'Her night',
    who: 'meher',
    at: 'teatro',
    day: 24,
    hour: 19,
    intro: [],
    outro: [],
  },
  gala: {
    title: 'The front door',
    who: 'guard',
    at: 'hotel',
    day: 30,
    hour: 20,
    cast: ['rohan', 'kiara', 'tanya'],
    intro: [
      say('guard', 'Good evening, Mr Salvi. Sir. Welcome to Hotel Samudra.', 'smile'),
      say('veer', 'You sent me round the back, once.'),
      say('guard', 'I did, sir. I’ve thought about it. I’m sorry.', 'sad'),
      say('rohan', 'Who let the auto driver in?', 'laugh'),
      say('veer', 'You did. You mortgaged my street, and you put it in a book.', 'cold'),
      say('kiara', 'It’s true. Every page. I signed as a witness, and I’m a witness now.', 'proud', (f) => !f.kiara_forced),
      say('kiara', 'It’s true. He made me sign. They both make me sign things.', 'cold', (f) => !!f.kiara_forced),
      say('tanya', 'Smile, brother. Everybody’s filming.', 'smile'),
      say('rohan', 'You think they’ll clap for you? You’re one rupee, Veer. You’ll always be one rupee.', 'angry'),
      ask(
        { text: 'Here’s your rupee. Keep the change.', ego: 1, rep: 20, flag: 'gave_coin', reply: 'Get him out! Get the car! Get the car!', by: 'rohan', mood: 'angry' },
        { text: 'I’m keeping it. It’s the most I ever learned for the price.', ego: -2, rep: 20, flag: 'kept_coin', reply: 'Get him out! Get the car! Get the car!', by: 'rohan', mood: 'angry' },
      ),
    ],
    mid: [
      say('rohan', 'What do you want? Money? Name a number. Everybody has a number!', 'shock'),
      say('veer', 'I had one. You gave it to me.', 'cold'),
    ],
    outro: [
      say('tanya', 'The police have him. The banks have what’s left. I have his office. The chairs are awful.', 'smile'),
      say('kiara', 'Twenty million views, Veer. It’s the other video, this time.', 'smile'),
      say('veer', 'Does anybody want to go and eat something? I’ve been in this suit since noon.', 'laugh'),
    ],
  },
  roof: {
    title: 'The roof',
    who: 'aaji',
    at: 'motel',
    day: 30,
    hour: 21,
    intro: [say('aaji', 'Up, up. Everybody is upstairs, and nobody will eat until you come.', 'smile')],
    outro: [],
  },
};

/** The night the one you backed steps out in front of everybody. */
export const DEBUT: Record<StarId, { at: PlaceId; place: string; intro: Beat[]; outro: Beat[] }> = {
  meher: {
    at: 'teatro',
    place: 'the Regal runway',
    intro: [
      say('meher', 'Twelve dresses. My name on every label. I’ve been sick twice.', 'shock'),
      say('veer', 'And the last one? Who’s wearing it?'),
      say('meher', 'The model didn’t come. So it’s me. I’m wearing it. In front of everyone.', 'proud'),
      ask(
        { text: 'You made it. Nobody else could wear it.', r: 8, s: 6, conf: 10, reply: 'Then drive slowly. I want to remember this road.', mood: 'smile', note: 'Told me nobody else could wear it.' },
        { text: 'You look incredible. They’ll lose their minds.', r: 3, s: 9, reply: 'I know. Isn’t that strange? I actually know.', mood: 'flirt', note: 'Told me I looked incredible, and I agreed.' },
      ),
    ],
    outro: [
      say('meher', 'They stood up. Veer, they stood up. The whole room.', 'laugh'),
      say('meher', 'Do you know what I thought about, out there? Not the clothes. The girl who used to hide behind them.', 'smile'),
      say('veer', 'What happened to her?', 'smile'),
      say('meher', 'Nothing happened to her. She’s driving home with you.', 'flirt'),
    ],
  },
  gauri: {
    at: 'teatro',
    place: 'the Regal ring',
    intro: [
      say('gauri', 'Two thousand seats. They sold two thousand seats, to watch me hit someone.', 'shock'),
      say('veer', 'No hoodie.', 'smile'),
      say('gauri', 'No hoodie. Let them look. They paid.', 'proud'),
      ask(
        { text: 'What do I say? I’m supposed to be in your corner.', r: 9, s: 4, conf: 10, reply: 'Say what I said to you. Hands up. Don’t apologise.', mood: 'smile', note: 'Asked how to be in my corner.' },
        { text: 'You look like a poster on my wall.', r: 3, s: 9, reply: 'Good. Get the big size.', mood: 'flirt', note: 'Wants the poster. Big size.' },
      ),
    ],
    outro: [
      say('gauri', 'Second round. She went down like a wardrobe.', 'laugh'),
      say('gauri', 'There was a little girl in the front row. With her hands up, like this. Guard perfect.', 'proud'),
      say('veer', 'You’re crying.', 'smile'),
      say('gauri', 'I’m sweating from my eyes. Hold my belt. Hold my hand. I don’t mind which.', 'flirt'),
    ],
  },
  ananya: {
    at: 'teatro',
    place: 'the Regal stage',
    intro: [
      say('ananya', 'There’s a poster. It has my face on it. My actual face, Veer. My mother walked past it twice.', 'shock'),
      say('veer', 'What did she say?'),
      say('ananya', 'She said, so this is accounts. And then she asked for two tickets.', 'laugh'),
      ask(
        { text: 'Sing it to me. Forget the rest of them.', r: 6, s: 10, conf: 6, reply: 'Third row, left. If you turn around, I’ll stop.', mood: 'flirt', note: 'Told me to sing it to him.' },
        { text: 'Sing it to the girl in the cardigan.', r: 10, s: 4, conf: 10, reply: 'Don’t. I’ve got eyeliner on. It took an hour.', mood: 'sad', note: 'Told me to sing it to who I was.' },
      ),
    ],
    outro: [
      say('ananya', 'They knew the words. How did they know the words? I only wrote them for me.', 'laugh'),
      say('ananya', 'You didn’t turn around.', 'flirt'),
      say('veer', 'Not once.', 'smile'),
      say('ananya', 'I was a voice for six years. I didn’t know that I came with the rest of it.', 'proud'),
    ],
  },
};

/** Spoken on the roof at the end. */
export const LAST_WORDS: Record<PersonId, { close: string; far: string }> = {
  meher: { close: 'I made you a jacket. The label has both our names. Don’t be strange about it.', far: 'You were kind at the start, Veer. I hope you find him again.' },
  gauri: { close: 'Tomorrow, six o’clock, the Akhada. Being in love is not a day off.', far: 'Keep your left up. That’s free advice. It’s all you get.' },
  ananya: { close: 'I’m on at midnight. I’ve got a new song. You’ll know who it’s about.', far: 'I’ll play you something tonight. It’s a sad one. You’ll know why.' },
  roxy: { close: 'I put your name on a car. It’s the fast one. It isn’t romantic. Shut up.', far: 'See you on the start line. Behind me.' },
  tanya: { close: 'I cancelled Singapore. Don’t make it mean something. It means something.', far: 'You were a good investment, Veer. I don’t get to say that about many people.' },
  kiara: { close: 'One plate, two spoons. I’m not even hungry. I just missed it.', far: 'You gave me the truth back. I’ll do something with it. Somewhere else.' },
};
export const ENDINGS = {
  king: 'He has the suit, the car and the front table. He also has the coin. Some nights he puts it on the bar and nobody asks him what it is.',
  man: 'Bunty painted the chai stall. The sign says One Rupee, and under it, in smaller letters, the best in Navsagar. There is a queue.',
  both: 'He still drives Basanti on Sundays. People wave. A few of them remember why, and none of them laugh.',
};

/* ---------- the six of them ---------- */

export interface Episode {
  title: string;
  /** trust needed before it can happen */
  need: number;
  day: number;
  /** drive there together first */
  ride?: PlaceId;
  lines?: [SpeakerId, string][];
  beats: Beat[];
}

export interface Flirt {
  text: string;
  reply: string;
  mood: Mood;
  r: number;
  s: number;
}

export interface Person {
  id: PersonId;
  at: PlaceId;
  /** 1 will talk to anyone; 2 wants a name; 3 wants a fortune */
  tier: 1 | 2 | 3;
  about: string;
  /** what she looks at before she decides to hear you */
  rep: number;
  worth: number;
  suit?: boolean;
  shut: string;
  perk: string;
  eps: Episode[];
  idle: [string, string, string];
  flirts: [Flirt, Flirt, Flirt];
  gift: string;
  ask: Line[];
  yes: string;
  no: string;
  /** when she finds out you are seeing someone else */
  taken: string;
  goodbye: string;
}

export const PEOPLE: Record<PersonId, Person> = {
  meher: {
    id: 'meher',
    at: 'threads',
    tier: 1,
    about: 'Sews gowns for women who never ask her name. Has a drawer full of designs she has never dared to wear.',
    rep: 0,
    worth: 0,
    shut: 'We’re closed. Sorry.',
    perk: 'Clothes and makeovers cost a third less.',
    idle: ['One minute. I have pins in my mouth.', 'You again. Stand straight. That shoulder is a crime.', 'I finished early. I was hoping you’d come. There, I said it.'],
    flirts: [
      { text: 'You measure everybody this carefully?', reply: 'No. You’re my slowest customer.', mood: 'flirt', r: 2, s: 6 },
      { text: 'You’re prettier than anything in this shop.', reply: 'I made everything in this shop. Think about that sentence.', mood: 'laugh', r: 1, s: 3 },
      { text: 'Lose the scarf. Let me see you.', reply: 'I’ll lose it when I want to. Pass me the chalk.', mood: 'cold', r: -4, s: -2 },
    ],
    gift: 'Thread? You brought me gold thread? Nobody else would ever have known.',
    eps: [
      {
        title: 'The bottom drawer',
        need: 8,
        day: 2,
        beats: [
          say('meher', 'Don’t laugh. Nobody has seen these. It’s eleven years of drawings.', 'shock'),
          say('veer', 'Meher. These are bold. These are nothing like...', 'shock'),
          say('meher', 'Nothing like me. I know. Look at me. I’m dressed as a curtain.', 'sad'),
          ask(
            { text: 'You drew these for yourself, didn’t you?', r: 9, conf: 10, reply: 'Every one of them is my size. You’re the first person who checked.', mood: 'smile', note: 'Noticed that every drawing is my size.' },
            { text: 'Wear one. I’ll take you out in it.', r: 3, s: 8, conf: 5, reply: 'Out? Where people are? Ask me again when I’m braver.', mood: 'flirt', note: 'Offered to take me out in my own dress.' },
            { text: 'You’d look better in these than in that.', r: -3, s: 2, reply: 'I like this. I sewed it with my mother. Careful, Veer.', mood: 'cold', note: 'Said something careless about my clothes.' },
          ),
        ],
      },
      {
        title: 'Marine Drive, no hurry',
        need: 26,
        day: 5,
        ride: 'pier',
        lines: [
          ['meher', 'Have you noticed that everyone at the sea looks like they’ve forgotten something?'],
          ['veer', 'I’ve forgotten what I was angry about.'],
        ],
        beats: [
          say('meher', 'My mother wanted me covered so I’d be safe. I wanted to be covered so I’d be invisible. They aren’t the same.', 'calm'),
          say('veer', 'And now?'),
          say('meher', 'Now I want to choose. Some days the scarf. Some days the red dress. My choice, both times.', 'proud'),
          ask(
            { text: 'Then I’ll like both. Both times.', r: 11, s: 6, conf: 12, flag: 'meher_choice', reply: 'That was a very good answer. I’m annoyed at how good it was.', mood: 'smile', note: 'Said he’d like me both ways.' },
            { text: 'I vote for the red dress.', r: 1, s: 7, reply: 'I noticed. So did my auntie, from that bench.', mood: 'laugh', note: 'Voted for the red dress.' },
          ),
        ],
      },
      {
        title: 'After closing',
        need: 50,
        day: 10,
        beats: [
          say('meher', 'Hold still. I’m not measuring you. I just wanted to stand this close and have a reason.', 'flirt'),
          say('veer', 'Do you still need one?', 'flirt'),
          say('meher', 'No. I don’t think I do.', 'smile'),
          ask(
            { text: '(Kiss her.)', r: 6, s: 14, flag: 'kiss_meher', reply: 'You’ve got chalk on your face now. It suits you.', mood: 'laugh', note: 'Kissed me between the bolts of silk.' },
            { text: 'Then tell me what you want. I’ll wait.', r: 12, s: 8, reply: 'I want a shop with my name on it. And you, on the step, getting in the way.', mood: 'smile', note: 'Asked what I wanted, and waited.' },
          ),
        ],
      },
    ],
    ask: [say('meher', 'You have the face of a man about to ask for credit.', 'smile')],
    yes: 'Yes. And I’m making you a proper shirt for it.',
    no: 'Not yet. I only cut cloth when I’m sure.',
    taken: 'You came here smelling of somebody else’s perfume. I sew for a living, Veer. I notice small things.',
    goodbye: 'All right. Leave the jacket. No, keep it. It never fitted anybody else.',
  },
  gauri: {
    id: 'gauri',
    at: 'arcade',
    tier: 1,
    about: 'State champion at nineteen, coach ever since. Hides in a hoodie because the boys can’t decide what to call her.',
    rep: 0,
    worth: 0,
    shut: 'Class is full.',
    perk: 'You hit harder and take less damage.',
    idle: ['You’re late. Ten push-ups. I’m joking. Nine.', 'Show me your guard. No. That’s a wave.', 'I saved you the last banana. That’s practically a proposal.'],
    flirts: [
      { text: 'Fight me. Loser buys dinner.', reply: 'So you’re asking me to dinner. Just say it standing up.', mood: 'laugh', r: 3, s: 6 },
      { text: 'You’re the strongest person I know.', reply: 'Correct. Continue.', mood: 'smile', r: 4, s: 3 },
      { text: 'You’d be hot if you smiled more.', reply: 'You’d be taller if you got up off the floor. Shall we begin?', mood: 'cold', r: -5, s: -2 },
    ],
    gift: 'New hand wraps. Red ones. Shut up, I’m not crying, it’s the dust.',
    eps: [
      {
        title: 'Rounds',
        need: 7,
        day: 3,
        beats: [
          say('gauri', 'Nineteen years old. State final. I won, and the paper printed the loser’s photograph. They said she was more photogenic.', 'cold'),
          say('veer', 'What did you do?'),
          say('gauri', 'I bought a hoodie.', 'sad'),
          ask(
            { text: 'Show me the medal.', r: 10, conf: 8, reply: 'It’s holding the window open. But okay. Look. Heavy, isn’t it?', mood: 'proud', note: 'Asked to see the medal, not the photo.' },
            { text: 'Then let’s get you photographed.', r: 5, s: 4, conf: 6, reply: 'By someone who isn’t an idiot. That’s my only condition.', mood: 'smile', note: 'Wants me photographed properly.' },
            { text: 'Newspapers are stupid.', r: 2, reply: 'Newspapers are other people, Veer.', mood: 'sad' },
          ),
        ],
      },
      {
        title: 'The lake before six',
        need: 25,
        day: 6,
        ride: 'lake',
        lines: [
          ['gauri', 'Faster. I could run there quicker than this.'],
          ['veer', 'I’ve seen you run. I believe you.'],
        ],
        beats: [
          say('gauri', 'I bought a dress once. It’s in a bag, under the bed. I put it on, and I see my shoulders, and I take it off.', 'sad'),
          ask(
            { text: 'Your shoulders carried me out of Shinde’s lane.', r: 11, conf: 12, reply: 'Oh, that’s not fair. That’s a really good punch.', mood: 'smile', note: 'Said my shoulders carried him.' },
            { text: 'Wear it with the shoulders. That’s the point of them.', r: 6, s: 8, conf: 10, reply: 'You’re looking at them right now. Stop. Don’t stop.', mood: 'flirt', note: 'Looked at my shoulders and didn’t stop.' },
            { text: 'We could find one that hides them.', r: -6, conf: -8, reply: 'I already have a thing that hides them. I’m wearing it.', mood: 'cold', note: 'Wanted to hide my shoulders. Him, too.' },
          ),
        ],
      },
      {
        title: 'Lights off, bag still swinging',
        need: 50,
        day: 11,
        beats: [
          say('gauri', 'Everybody’s gone. Come here. Closer. I’m not going to hit you.', 'flirt'),
          say('veer', 'You always say that.', 'laugh'),
          ask(
            { text: '(Kiss her.)', r: 6, s: 14, flag: 'kiss_gauri', reply: 'Hands down for once. Good. You’re learning.', mood: 'flirt', note: 'Dropped his guard. So did I.' },
            { text: 'I’m scared of you. The good kind.', r: 10, s: 9, reply: 'I’m scared, too. Don’t tell the boys.', mood: 'smile', note: 'Said he was scared. The good kind.' },
          ),
        ],
      },
    ],
    ask: [say('gauri', 'You’ve got your guard up. What is it? Spit it out.', 'smile')],
    yes: 'Yes. Obviously yes. Now give me ten, I need a minute.',
    no: 'You’re leading with your chin again. Not yet.',
    taken: 'You’re with somebody, and you’re standing here? I don’t do tag team.',
    goodbye: 'Clean hit. I respect it. Now get out of my gym.',
  },
  ananya: {
    id: 'ananya',
    at: 'radio',
    tier: 1,
    about: 'Six years of midnight radio and not one listener knows her face. Tells her mother she does accounts.',
    rep: 0,
    worth: 0,
    shut: 'We’re on air. Shh.',
    perk: 'She puts your name on the air. Reputation grows a quarter faster.',
    idle: ['Shh. Red light. All right, now you can breathe.', 'I played your song at one o’clock. You didn’t ring in. I noticed.', 'I was going to say something clever, and then you walked in.'],
    flirts: [
      { text: 'Say my name the way you say the weather.', reply: 'Veer. Scattered showers. A very warm front.', mood: 'flirt', r: 2, s: 7 },
      { text: 'I fall asleep to you every night.', reply: 'That’s sweet. It’s also what people say about the news.', mood: 'laugh', r: 2, s: 4 },
      { text: 'Nice voice. Shame it’s hiding in that cardigan.', reply: 'The cardigan heard that. We’re both offended.', mood: 'cold', r: -4, s: -1 },
    ],
    gift: 'A first pressing. You found a first pressing. I’m going to need to sit down.',
    eps: [
      {
        title: 'Dead air',
        need: 7,
        day: 4,
        beats: [
          say('ananya', 'My grandmother sang in the temple. My mother sings in the kitchen. I sing in a cupboard with egg boxes on the walls.', 'sad'),
          say('ananya', 'Every generation of us is brave in a smaller room.', 'calm'),
          ask(
            { text: 'So let’s find you a bigger one.', r: 7, conf: 10, reply: 'You say things like that as if rooms have doors.', mood: 'smile', note: 'Wants to find me a bigger room.' },
            { text: 'I like this one. It’s got you in it.', r: 4, s: 8, reply: 'We’re off air, aren’t we? Good. Because I just went red.', mood: 'flirt', note: 'Likes the cupboard because I’m in it.' },
            { text: 'Your mother sounds strict.', r: 0, reply: 'My mother is wonderful. She’s just frightened of doors.', mood: 'calm' },
          ),
        ],
      },
      {
        title: 'The lookout, with the radio on',
        need: 25,
        day: 7,
        ride: 'lookout',
        lines: [
          ['ananya', 'I’ve described this view on air a hundred times. I’ve never actually been.'],
          ['veer', 'What did you say it looked like?'],
          ['ananya', 'I said it looked like somebody spilled a jewellery shop.'],
        ],
        beats: [
          say('ananya', 'It does. It really does. I was right, and I’d never even seen it.', 'laugh'),
          say('ananya', 'I had a dream that I had a tattoo. A little wave, on my wrist. I woke up and I missed it.', 'smile'),
          ask(
            { text: 'Then you already know where it goes.', r: 9, conf: 12, reply: 'That’s the bravest sentence I’ve ever heard. And it isn’t even mine.', mood: 'proud', note: 'Knew where my wave goes.' },
            { text: 'I’ll get one, too. Same wave.', r: 5, s: 9, conf: 6, reply: 'That’s either very romantic or very stupid. Let me look at you. Both.', mood: 'flirt', note: 'Offered to get the same wave.' },
            { text: 'Would your mother allow it?', r: -3, conf: -5, reply: 'I’m twenty-five, Veer. I forgot. You reminded me. That isn’t a compliment.', mood: 'cold', note: 'Asked if my mother would allow it.' },
          ),
        ],
      },
      {
        title: 'One-forty in the morning',
        need: 50,
        day: 12,
        beats: [
          say('ananya', 'This next one goes out to a man in an auto. He knows who he is. He’s standing on my foot.', 'laugh'),
          say('veer', 'Are we on air?', 'shock'),
          say('ananya', 'For four more seconds. Three. Two.', 'flirt'),
          ask(
            { text: '(Kiss her on one.)', r: 6, s: 15, flag: 'kiss_ananya', reply: 'That went out. Eleven people heard that. One of them is my mother.', mood: 'laugh', note: 'Kissed me on one. It went out live.' },
            { text: 'Say goodnight to them. Then stay.', r: 10, s: 9, reply: 'Goodnight, Navsagar. There. Now I’m only talking to you.', mood: 'flirt', note: 'Asked me to stay after goodnight.' },
          ),
        ],
      },
    ],
    ask: [say('ananya', 'You’re breathing like a man with a speech.', 'smile')],
    yes: 'Yes. I’d like that on the record. Yes.',
    no: 'I’d say yes on the radio. I can’t say it in a room. Not yet.',
    taken: 'I heard about her. I hear everything, it’s a radio station. I wish I’d heard it from you.',
    goodbye: 'And that was Veer Salvi, with a sad one. Up next, the weather.',
  },
  roxy: {
    id: 'roxy',
    at: 'garage',
    tier: 2,
    about: 'Never lost a race she cared about. Every tattoo is somebody she misses. Bored by money, allergic to cowards.',
    rep: 45,
    worth: 0,
    shut: 'Do I know you? Exactly. Come back when you’ve won something.',
    perk: 'Repairs, tuning and tattoos cost a third less.',
    idle: ['Mind the paint. It’s wetter than you are.', 'You’re getting less boring. I’m keeping notes.', 'I heard your engine three streets away. I may have fixed my hair.'],
    flirts: [
      { text: 'Race you to the pier. Loser says something honest.', reply: 'I’d win, and then I’d have to be honest. Clever.', mood: 'flirt', r: 3, s: 7 },
      { text: 'You’ve got oil on your cheek.', reply: 'I know. It’s contour.', mood: 'laugh', r: 1, s: 5 },
      { text: 'A girl like you shouldn’t do men’s work.', reply: 'Say that again, near the jack.', mood: 'angry', r: -7, s: -5 },
    ],
    gift: 'You found a nineteen seventy-two gasket. That’s the filthiest present anyone’s ever given me.',
    eps: [
      {
        title: 'Upstairs, the needle',
        need: 10,
        day: 5,
        beats: [
          say('roxy', 'Everybody wants to know if it hurts. Nobody asks what it’s for.', 'calm'),
          say('veer', 'What’s it for?'),
          say('roxy', 'It’s so it hurts somewhere I can point to.', 'sad'),
          ask(
            { text: 'Tell me about your brother.', r: 11, reply: 'Danny. He took the sea link at two hundred, for a bet. Fifty rupees. You two would’ve got on.', mood: 'sad', note: 'Asked about Danny.' },
            { text: 'Draw something on me.', r: 5, s: 8, flag: 'veer_ink', reply: 'A coin. Obviously a coin. Take your shirt off and don’t be weird.', mood: 'flirt', note: 'Let me put the coin on his arm.' },
          ),
        ],
      },
      {
        title: 'The sea link, two hundred',
        need: 28,
        day: 9,
        ride: 'docks',
        lines: [
          ['roxy', 'I haven’t been on this road in three years.'],
          ['veer', 'I can turn around.'],
          ['roxy', 'If you turn around, I’m getting out.'],
        ],
        beats: [
          say('roxy', 'Fifty rupees. He died for fifty rupees. And you’re famous for one. This city is cheap with its boys.', 'sad'),
          ask(
            { text: '(Say nothing. Hold her hand.)', r: 12, s: 6, reply: 'If you tell anyone that I cried, I’ll put sugar in your tank.', mood: 'smile', note: 'Didn’t say anything. Best thing he ever said.' },
            { text: 'He’d want you to win something.', r: 6, reply: 'He’d want to win it himself. But okay. For Danny.', mood: 'proud', note: 'Said Danny would want me to win.' },
          ),
        ],
      },
      {
        title: 'Hood still warm',
        need: 50,
        day: 13,
        beats: [
          say('roxy', 'I’ve had men with yachts sit on this bonnet and tell me I’m too much.', 'cold'),
          say('veer', 'Too much what?', 'smile'),
          say('roxy', 'Exactly. They never finished the sentence.', 'flirt'),
          ask(
            { text: '(Kiss her.)', r: 5, s: 15, flag: 'kiss_roxy', reply: 'Not bad, one rupee. I’d say you’re up to about five.', mood: 'laugh', note: 'Up to about five rupees.' },
            { text: 'You’re not too much. They were too little.', r: 11, s: 9, reply: 'Get off my car before I marry you.', mood: 'smile', note: 'Said they were too little.' },
          ),
        ],
      },
    ],
    ask: [say('roxy', 'If this is about the invoice, I’m adding a rude surcharge.', 'smile')],
    yes: 'Yeah. Okay. Yeah. But I drive.',
    no: 'You’re quick. You’re not there yet. Ask me again at the finish.',
    taken: 'I don’t care who you see. I care that you thought I wouldn’t find out. That’s slow, Veer.',
    goodbye: 'Fine. Give me back the spare key. And the good spanner.',
  },
  tanya: {
    id: 'tanya',
    at: 'tower',
    tier: 3,
    about: 'Built half of Khurana Group and was signed out of it by her brother. Owns the clubs, the rooftops and most of the secrets.',
    rep: 100,
    worth: 25000,
    suit: true,
    shut: 'My assistant’s assistant handles this sort of thing.',
    perk: 'Your businesses earn a third more.',
    idle: ['You’re on the list. Don’t look so surprised, it’s ageing.', 'Sit. I’ve fired two people today, and you’re the first nice thing.', 'I told the band to play something slow. I don’t know why. Yes, I do.'],
    flirts: [
      { text: 'What do you do when nobody needs a decision?', reply: 'I’ve no idea. Stay, and we’ll find out.', mood: 'flirt', r: 4, s: 7 },
      { text: 'I bought a suit just to stand near you.', reply: 'It’s a good suit. You’re standing in it correctly.', mood: 'smile', r: 1, s: 6 },
      { text: 'So how rich are you, exactly?', reply: 'Rich enough to have that question removed from the building.', mood: 'cold', r: -6, s: -4 },
    ],
    gift: 'Street jasmine. Ten rupees. Do you know, nobody has ever dared?',
    eps: [
      {
        title: 'The chair nobody sits in',
        need: 10,
        day: 9,
        beats: [
          say('tanya', 'I ran that company for six years. Then Papa died, and there was a meeting, and I was asked to bring the tea.', 'angry'),
          say('veer', 'Did you?'),
          say('tanya', 'I did. I was in shock. I still remember who took sugar.', 'cold'),
          ask(
            { text: 'Then take it back.', r: 7, s: 4, ego: 1, reply: 'I intend to. I just wanted to hear somebody say it who wasn’t on my payroll.', mood: 'proud', note: 'Told me to take it back.' },
            { text: 'You must have been so lonely.', r: 10, ego: -1, reply: 'That’s an outrageous thing to say to me. Say it again.', mood: 'sad', note: 'Saw that I was lonely. Outrageous.' },
          ),
        ],
      },
      {
        title: 'Vada pav, two',
        need: 27,
        day: 13,
        ride: 'taco',
        lines: [
          ['tanya', 'Where are you taking me? The road is getting narrower.'],
          ['veer', 'Somewhere with better food than your place.'],
          ['tanya', 'I own a Michelin star, Veer.'],
        ],
        beats: [
          say('tanya', 'It’s in newspaper. The food is in a newspaper. Is that me? That’s me, on page four.', 'laugh'),
          ask(
            { text: 'You’ve got chutney on your diamonds.', r: 6, s: 9, reply: 'Leave it. It’s the best they’ve ever looked.', mood: 'flirt', note: 'Chutney on the diamonds.' },
            { text: 'This is my whole world. It’s about this wide.', r: 11, s: 3, ego: -1, reply: 'Mine is much bigger. I’ve never seen anybody in it laugh like that man with the kettle.', mood: 'smile', note: 'Showed me his whole world.' },
          ),
        ],
      },
      {
        title: 'Forty floors up',
        need: 50,
        day: 17,
        beats: [
          say('tanya', 'I’ve sent everyone home. I don’t think I’ve ever heard this room be quiet.', 'calm'),
          say('veer', 'You’re nervous.', 'smile'),
          say('tanya', 'I’m never nervous. I’m recalculating.', 'flirt'),
          ask(
            { text: '(Kiss her.)', r: 5, s: 15, flag: 'kiss_tanya', reply: 'I’ll have my people call your people. Do you have people? Come here.', mood: 'flirt', note: 'My people will call his people.' },
            { text: 'Then dance with me. No band. No list.', r: 10, s: 10, reply: 'I’ve owned four dance floors. I think this is the first time I’ve used one.', mood: 'smile', note: 'Danced with me, with no band.' },
          ),
        ],
      },
    ],
    ask: [say('tanya', 'You’re about to be sincere. Give me a moment, I’ll put my phone down.', 'smile')],
    yes: 'Yes. My lawyers will be furious. Yes.',
    no: 'I don’t sign things on the first draft. Nor should you.',
    taken: 'You’re overextended, Veer. I’ve ended better men for less. Go and be honest with someone.',
    goodbye: 'Noted. Do take the stairs. I’d like you to think about it for forty floors.',
  },
  kiara: {
    id: 'kiara',
    at: 'teatro',
    tier: 3,
    about: 'Shared one plate with you for four years. Now she’s on every billboard and can’t leave the hotel without a car behind her.',
    rep: 130,
    worth: 40000,
    suit: true,
    shut: 'Veer, people are looking. Please, just go.',
    perk: 'The cameras like you now. Film crews pay a third more.',
    idle: ['You look different. I don’t mean the clothes.', 'I still order too much food. Then I look for someone to share it with.', 'I drove past the chawl last night. Twice. It wasn’t on the way.'],
    flirts: [
      { text: 'You still do that thing with your hair.', reply: 'Six hundred thousand people have commented on my hair. None of them noticed that.', mood: 'smile', r: 3, s: 7 },
      { text: 'The billboard is crooked. You’re better in person.', reply: 'You climbed up and checked, didn’t you? You did.', mood: 'laugh', r: 2, s: 5 },
      { text: 'Look at me now. Regret it yet?', reply: 'I regretted it that night. You don’t need to win it, Veer.', mood: 'sad', r: -5, s: -3 },
    ],
    gift: 'The cheap bangles from the station. You kept them. You idiot, you kept them.',
    eps: [
      {
        title: 'One plate',
        need: 8,
        day: 16,
        beats: [
          say('kiara', 'They don’t let me eat before a shoot. I used to be hungry because we were poor. Now I’m hungry because I’m not.', 'sad'),
          ask(
            { text: 'Bunty’s is open. One plate, two spoons.', r: 9, s: 6, reply: 'Don’t. If you’re kind to me, I’ll ruin this make-up. It cost more than our room.', mood: 'smile', note: 'One plate, two spoons.' },
            { text: 'You chose this.', r: -2, ego: 1, reply: 'I did. I’m allowed to be sad about something I chose.', mood: 'cold', note: 'Reminded me that I chose it.' },
          ),
        ],
      },
      {
        title: 'The room above the bakery',
        need: 26,
        day: 18,
        ride: 'diner',
        lines: [
          ['kiara', 'Is it still there? The room?'],
          ['veer', 'Somebody’s got curtains up. We never had curtains.'],
        ],
        beats: [
          say('kiara', 'I thought that if I got out, I’d stop being scared. I just got scared in nicer rooms.', 'sad'),
          say('kiara', 'I’m not asking you to forgive me. I’m asking whether you’re happy.', 'calm'),
          ask(
            { text: 'I forgive you anyway.', r: 13, s: 5, ego: -2, flag: 'forgave', reply: 'I had a whole speech. You’ve ruined it. Thank you.', mood: 'smile', note: 'Forgave me before I asked.' },
            { text: 'I’m getting there.', r: 7, reply: 'You are. I can see it from my billboard.', mood: 'smile', note: 'Said he’s getting there.' },
            { text: 'I’m richer.', r: -1, ego: 2, reply: 'That’s what I said, too. The first month.', mood: 'sad', note: 'Said he was richer. I said that once.' },
          ),
        ],
      },
    ],
    ask: [say('kiara', 'Don’t ask me on the steps of anything, Veer. Please.', 'smile')],
    yes: 'Yes. No ring. No hotel. Just yes.',
    no: 'I’d be saying it because I’m sorry. You deserve one that isn’t sorry.',
    taken: 'You have someone. She looks at you the way I should have. Go home, Veer.',
    goodbye: 'I think we just did that properly, this time. Goodbye, Veer.',
  },
};

export const PEOPLE_IDS = Object.keys(PEOPLE) as PersonId[];
export const STARS: StarId[] = ['meher', 'gauri', 'ananya'];
export const isStar = (id: string): id is StarId => (STARS as string[]).includes(id);

/* ---------- becoming somebody: she decides how far, your money pays for it ---------- */

export type GlowCat = 'outfit' | 'hair' | 'makeup' | 'ink' | 'pierce';
export interface GlowItem {
  id: string;
  cat: GlowCat;
  /** 0 is how you met her */
  n: number;
  name: string;
  note: string;
  price: number;
  /** how brave she has to feel to say yes on her own */
  bold: number;
}
export const GLOW_CATS: Record<GlowCat, string> = { outfit: 'Clothes', hair: 'Hair', makeup: 'Make-up', ink: 'Tattoos, by Roxy', pierce: 'Piercings, by Roxy' };
export const GLOW: GlowItem[] = [
  { id: 'o0', cat: 'outfit', n: 0, name: 'Her own clothes', note: 'How you met her. She still likes them.', price: 0, bold: 0 },
  { id: 'o1', cat: 'outfit', n: 1, name: 'Fitted jeans, tucked-in top', note: 'The first thing that is actually her size.', price: 2200, bold: 10 },
  { id: 'o2', cat: 'outfit', n: 2, name: 'Crop top, denim shorts', note: 'Beach weather. Heads turn.', price: 6500, bold: 34 },
  { id: 'o3', cat: 'outfit', n: 3, name: 'The one from the drawer', note: 'Made for her and nobody else. For stages.', price: 16000, bold: 55 },
  { id: 'h0', cat: 'hair', n: 0, name: 'The way she wears it', note: 'Out of the way.', price: 0, bold: 0 },
  { id: 'h1', cat: 'hair', n: 1, name: 'Let it down', note: 'It was always this long.', price: 700, bold: 12 },
  { id: 'h2', cat: 'hair', n: 2, name: 'Cut and colour', note: 'Four hours. She screamed at the mirror, happily.', price: 3200, bold: 36 },
  { id: 'm0', cat: 'makeup', n: 0, name: 'Bare face', note: 'Nothing to prove.', price: 0, bold: 0 },
  { id: 'm1', cat: 'makeup', n: 1, name: 'Kajal and a soft lip', note: 'Five minutes. Enormous eyes.', price: 600, bold: 8 },
  { id: 'm2', cat: 'makeup', n: 2, name: 'Smoky eye, red lip', note: 'The kind that enters a room first.', price: 2400, bold: 38 },
  { id: 'i0', cat: 'ink', n: 0, name: 'No ink', note: '', price: 0, bold: 0 },
  { id: 'i1', cat: 'ink', n: 1, name: 'A small one, by the shoulder', note: 'Something only she can explain.', price: 3500, bold: 28 },
  { id: 'i2', cat: 'ink', n: 2, name: 'A full sleeve', note: 'Three sittings. Roxy’s best work.', price: 11000, bold: 58 },
  { id: 'p0', cat: 'pierce', n: 0, name: 'None', note: '', price: 0, bold: 0 },
  { id: 'p1', cat: 'pierce', n: 1, name: 'Nose pin and hoops', note: 'A very small, very loud decision.', price: 1300, bold: 18 },
  { id: 'p2', cat: 'pierce', n: 2, name: 'Ring, studs, the lot', note: 'Roxy held her hand.', price: 3800, bold: 48 },
];
/** What she says when you offer to pay for a change. */
export const GLOW_SAYS: Record<StarId, { yes: string; unsure: string; wait: string; push: string; after: [string, string, string] }> = {
  meher: {
    yes: 'Yes. I’ve wanted to for years. Quick, before I think.',
    unsure: 'I’m not sure that’s me, Veer. Not today.',
    wait: 'You really don’t mind? Then ask me again soon. I think I’m close.',
    push: 'All right. For you. I hope it feels like mine later.',
    after: ['Is that me? It is. Hello, me.', 'I designed this at sixteen. She’d scream.', 'Let them look. I want to see them look.'],
  },
  gauri: {
    yes: 'Do it. Before I do push-ups instead.',
    unsure: 'I’d feel like a wrapped present. Not yet.',
    wait: 'Good. You waited. You’d be amazed how rare that is.',
    push: 'Fine. If you like it so much. Fine.',
    after: ['Huh. She looks like she’d win.', 'My shoulders! Look at my shoulders!', 'I’m going to walk past those boys very slowly.'],
  },
  ananya: {
    yes: 'Yes! Oh, I said that loudly. Yes.',
    unsure: 'My heart went very fast, and not the good way.',
    wait: 'Thank you. I’ll get there. I like that you’re saving me a seat.',
    push: 'If you think so. I’m trusting your eyes, not mine.',
    after: ['I keep turning round to see who that is.', 'I look like my own album cover.', 'Six years on the radio. What a waste of a face.'],
  },
};

/* ---------- neighbours and small favours ---------- */

export interface Local {
  id: 'aaji' | 'koli' | 'guard';
  at: PlaceId;
  /** offset along the pavement from the place marker */
  off: number;
  lines: [number, string][];
  favour?: { title: string; ask: string; done: string; pay: number; stops: number };
}
export const LOCALS: Local[] = [
  {
    id: 'aaji',
    at: 'motel',
    off: 4,
    lines: [[120, 'I told the whole second floor that I used to change your nappies.'], [0, 'I don’t have the internet. What did they do to you? Come, eat.']],
    favour: { title: 'Aaji’s tablets', ask: 'My knees have resigned. Four neighbours need their tablets. Will you go, child?', done: 'You’re a good boy. I’ll deny saying it.', pay: 1600, stops: 4 },
  },
  {
    id: 'koli',
    at: 'pier',
    off: 6,
    lines: [[100, 'I see you go past in the evenings. Fast. The fish see you, too.'], [0, 'The sea was here first. Then us. Then the hotels. The sea is not worried.']],
    favour: { title: 'Fresh before noon', ask: 'Three kitchens want this catch, and I have two legs. Drive like it’s melting, because it is.', done: 'Still cold! Take some home. No? Then take the money.', pay: 2100, stops: 3 },
  },
  { id: 'guard', at: 'hotel', off: 5, lines: [[120, 'Good evening, Mr Salvi. The lift is on the left, sir.'], [50, 'You’re the auto fellow. Still no. But I’ll remember the name.'], [0, 'Kitchen door is behind, boss.']] },
];

/** What strangers say as you walk by. It changes as you do. */
export const STREET: { min: number; max: number; m: string[]; f: string[] }[] = [
  { min: 0, max: 40, m: ['Look, look! One rupee!', 'Brother, lend me a rupee? Oh, wait.', 'My mother cried at your video.'], f: ['Is that him? That’s him.', 'Don’t look. He’ll ask you to marry him.', 'Oh. The coin guy. Keep walking.'] },
  { min: 40, max: 120, m: ['You’re the auto that won the race!', 'Good on you, brother.', 'Hey, one rupee! Up to ten now, no?'], f: ['He looks taller than in the video.', 'Hey. Nice shirt.', 'My sister follows you.'] },
  { min: 120, max: 1e9, m: ['Veer bhai! One photo!', 'That’s Veer Salvi. The Veer Salvi.', 'Respect, brother.'], f: ['Veer! Over here! Hi!', 'He smiled at me. Did you see?', 'Is he single? Somebody ask.'] },
];

/* ---------- people in the back seat ---------- */

export const RIDERS: { name: string; fem?: boolean; lines: string[]; good: string; bad: string }[] = [
  { name: 'Bride, forty minutes late', fem: true, lines: ['Don’t talk to me. Talk to me! Is my hair okay?', 'He’ll think I’ve run away. Have I run away? No. Drive.'], good: 'You’re invited. I mean it. Table nine.', bad: 'I look like I was married in a blender.' },
  { name: 'Retired judge', lines: ['I sentenced a man for driving like this, once.', 'Turn here. I enjoy the smell of the bakery.'], good: 'Acquitted, with a tip.', bad: 'Contempt of road.' },
  { name: 'Nervous new teller', lines: ['Is my tie straight? It’s my brother’s tie. And his shirt.', 'If they ask where I see myself in five years, do I say here?'], good: 'I’m early! Nobody in my family has ever been early!', bad: 'I think I left my confidence at that corner.' },
  { name: 'Woman with a sleeping baby', fem: true, lines: ['Shh. If he wakes up, you’re keeping him.', 'It’s been four hours since anyone in my house was quiet.'], good: 'Still asleep. You’re an angel. A slow, slow angel.', bad: 'He’s awake. Do you hear that? That’s you. You did that.' },
  { name: 'Woman in sunglasses', fem: true, lines: ['Wait. Are you the coin? You’re the coin!', 'My ex left me at an airport. I’d have preferred the rupee.'], good: 'For what it’s worth, she’s an idiot.', bad: 'Okay, now I understand her a little.' },
  { name: 'Man with a trophy', lines: ['It’s for bowling. Don’t ask. All right, ask.', 'My wife thinks I’m at work. Technically I won work.'], good: 'Smooth! I’d give you this, but it has my name on it.', bad: 'You broke the little man off. He was the best part.' },
];

/* ---------- jobs ---------- */

export type GigId = 'courier' | 'taxi' | 'fight' | 'stunt' | 'race' | 'hot';
export const GIGS: Record<GigId, { name: string; note: string; rep: number; color: string }> = {
  courier: { name: 'Dabba run', note: 'Hot lunches, cold clocks. Bunty has the list.', rep: 0, color: '#e08a1f' },
  taxi: { name: 'Fare', note: 'Everyone in the back has a story. Drive smoothly for the tip.', rep: 0, color: '#17797b' },
  fight: { name: 'Akhada bout', note: 'Three rounds of strangers. Gauri holds the money.', rep: 15, color: '#c2571a' },
  stunt: { name: 'Reel shoot', note: 'A film crew wants drifts, jumps and near misses.', rep: 40, color: '#8a1f5c' },
  race: { name: 'Street race', note: 'Roxy’s crowd. First place, or a long walk home.', rep: 70, color: '#b3202a' },
  hot: { name: 'Night run', note: 'A bag, an address, and the police. No names.', rep: 130, color: '#1f4fb8' },
};

/* ---------- chapters ---------- */

export type GoalKind = 'story' | 'gigs' | 'gig' | 'respect' | 'outfit' | 'trust' | 'cash' | 'glow';
export interface Goal {
  id: string;
  kind: GoalKind;
  text: string;
  n?: number;
  ref?: string;
  at?: PlaceId;
}
export interface Level {
  title: string;
  note: string;
  goals: Goal[];
}

const st = (id: string, ref: StoryId, text: string): Goal => ({ id, kind: 'story', ref, text, at: CHAPTERS[ref].at });

/** Goals are done in order; each opens the next. */
export const LEVELS: Level[] = [
  { title: 'One rupee', note: 'Eleven million people have seen the worst night of your life.', goals: [st('a', 'coin', 'Find Bunty at the chai stall'), st('b', 'gown', 'Drive for Meher at Rangrez Tailors')] },
  { title: 'Stand up', note: 'Your mother’s bangles are in Shinde’s safe.', goals: [st('a', 'knuckles', 'Ask Shinde about the bangles'), { id: 'b', kind: 'outfit', n: 1, text: 'Buy a clean shirt from Meher', at: 'threads' }] },
  { title: 'The voice at midnight', note: 'You drive to her show. She has no idea you exist.', goals: [{ id: 'a', kind: 'respect', n: 35, text: 'Reach 35 reputation' }, st('b', 'tape', 'Go to Radio Dhadkan after dark')] },
  { title: 'Faster furniture', note: 'The first woman who won’t look twice at you.', goals: [{ id: 'a', kind: 'respect', n: 50, text: 'Reach 50 reputation' }, st('b', 'boost', 'Convince Roxy at D’Souza Motors'), st('c', 'race', 'Win on Ambedkar Marg')] },
  { title: 'The list', note: 'Tanya Khurana can smell cheap from forty floors.', goals: [{ id: 'a', kind: 'outfit', n: 2, text: 'Own a suit', at: 'threads' }, { id: 'b', kind: 'respect', n: 100, text: 'Reach 100 reputation' }, { id: 'c', kind: 'cash', n: 20000, text: 'Have money to be seen with' }, st('d', 'list', 'Go up to the Khurana Tower rooftop')] },
  { title: 'The same villain twice', note: 'She believed in you first. Spend it on her.', goals: [{ id: 'a', kind: 'glow', n: 2, text: 'Help her change: two new looks' }, st('b', 'ledger', 'Plan the ledger job with Bunty')] },
  { title: 'What she signed', note: 'A missed call, from a number you know by heart.', goals: [{ id: 'a', kind: 'respect', n: 190, text: 'Reach 190 reputation' }, st('b', 'call', 'Meet Kiara on the jetty')] },
  { title: 'The notice', note: 'He wants your street. Your street has opinions.', goals: [{ id: 'a', kind: 'gig', ref: 'fight', n: 2, text: 'Get ready: win two bouts at the Akhada', at: 'arcade' }, st('b', 'notice', 'Get home to Sitaram Chawl')] },
  { title: 'Her night', note: 'You’re not the only one with something to prove.', goals: [{ id: 'a', kind: 'trust', n: 45, text: 'Be close to Meher, Gauri or Ananya' }, { id: 'c', kind: 'glow', n: 5, text: 'Help her get ready: five new looks' }, st('b', 'debut', 'Be there for her big night')] },
  { title: 'The front door', note: 'Same steps. Same hotel. Different man.', goals: [{ id: 'c', kind: 'outfit', n: 3, text: 'Own the ivory dinner jacket', at: 'threads' }, { id: 'd', kind: 'respect', n: 300, text: 'Reach 300 reputation' }, st('a', 'gala', 'Walk up the steps of Hotel Samudra'), st('b', 'roof', 'Go home')] },
];

export function openLevel(n: number): Level {
  const t = n - LEVELS.length;
  const kinds: GigId[] = ['taxi', 'race', 'fight', 'hot', 'stunt', 'courier'];
  const k = kinds[t % 6];
  const m = 2 + Math.min(3, Math.floor(t / 3));
  return {
    title: ['After the gala', 'Monsoon money', 'New name on the door', 'The whole city knows', 'No days off'][t % 5],
    note: 'Faster police, quicker rivals, better pay.',
    goals: [
      { id: 'a', kind: 'gig', ref: k, n: m, text: `Finish ${m}: ${GIGS[k].name}` },
      { id: 'b', kind: 'gigs', n: 3 + m, text: `Do ${3 + m} jobs in all` },
      { id: 'c', kind: 'cash', n: 40000 * (t + 1), text: 'Grow your savings' },
    ],
  };
}
export const levelAt = (n: number): Level => LEVELS[n - 1] ?? openLevel(n);

export const RANKS: [number, string, string][] = [
  [0, 'One rupee', 'Dabba runs and fares'],
  [40, 'Up to ten', 'Reel shoots; Roxy will hear you out'],
  [80, 'Known in the lanes', 'Street races; better cars at Apex'],
  [120, 'Somebody', 'The front door of Hotel Samudra; Tanya and Kiara'],
  [180, 'Big name', 'Sports cars; night runs'],
  [260, 'Talk of Navsagar', 'The Aurum; a second look from everyone'],
  [400, 'King of Navsagar', 'Nothing left to prove'],
];
export function rankOf(r: number) {
  let i = 0;
  while (i < RANKS.length - 1 && r >= RANKS[i + 1][0]) i++;
  const lo = RANKS[i][0];
  const hi = RANKS[i + 1]?.[0] ?? lo + 200;
  return { i, name: RANKS[i][1], next: RANKS[i + 1] ?? null, t: Math.min(1, (r - lo) / (hi - lo)) };
}

export const trustWord = (p: number) => (p < 6 ? 'Stranger' : p < 25 ? 'Knows your name' : p < 50 ? 'Friend' : p < 75 ? 'Close' : 'Would do anything for you');
export const sparkWord = (p: number) => (p < 8 ? 'Not looking' : p < 25 ? 'Curious' : p < 50 ? 'Looks twice' : p < 75 ? 'Can’t look away' : 'All yours');

/* ---------- things to buy ---------- */

export interface Outfit {
  id: string;
  name: string;
  note: string;
  price: number;
  respect: number;
  /** counts as a suit at the door */
  suit?: boolean;
}
export const OUTFITS: Outfit[] = [
  { id: 'worn', name: 'The shirt from the video', note: 'It was a good shirt.', price: 0, respect: 0 },
  { id: 'clean', name: 'White shirt, dark jeans', note: 'Ironed. By a professional.', price: 1500, respect: 8 },
  { id: 'leather', name: 'Black leather jacket', note: 'Roxy looked up from an engine for this.', price: 9000, respect: 14 },
  { id: 'suit', name: 'Midnight suit', note: 'Meher cut it on credit and won’t say how much.', price: 7000, respect: 20, suit: true },
  { id: 'ivory', name: 'Ivory dinner jacket', note: 'For premieres, weddings and revenge.', price: 40000, respect: 35, suit: true },
];
export const CUTS: { id: string; name: string; note: string; price: number; respect: number }[] = [
  { id: 'messy', name: 'Slept on it', note: 'How grief does your hair.', price: 0, respect: 0 },
  { id: 'fade', name: 'Sharp crop', note: 'Fifteen minutes. A whole new person.', price: 400, respect: 4 },
  { id: 'slick', name: 'Swept back', note: 'People will assume you own something.', price: 900, respect: 6 },
];

export interface CarDeal {
  id: CarId;
  name: string;
  note: string;
  price: number;
  rep: number;
}
export const CARS: CarDeal[] = [
  { id: 'rani', name: 'Basanti', note: 'Thirty-one years old. Starts when she feels loved.', price: 0, rep: 0 },
  { id: 'sedan', name: 'Comet', note: 'Four wheels, and a door that shuts.', price: 26000, rep: 40 },
  { id: 'suv', name: 'Haathi', note: 'Shrugs off most walls.', price: 55000, rep: 80 },
  { id: 'muscle', name: 'Baaghi', note: 'Loud, thirsty, sideways.', price: 80000, rep: 80 },
  { id: 'sport', name: 'Vela', note: 'Corners like a rumour.', price: 190000, rep: 170 },
  { id: 'super', name: 'Aurum', note: 'The one on the billboard.', price: 480000, rep: 260 },
];
export const carName = (id: CarId) => CARS.find((c) => c.id === id)?.name ?? { hatch: 'Hatchback', van: 'Van', taxi: 'Taxi', cop: 'Police jeep', bus: 'Bus', auto: 'Auto' }[id as string] ?? 'Car';

export type UpId = 'engine' | 'tyres' | 'nitro' | 'armor';
export const UPGRADES: Record<UpId, { name: string; note: string; price: number }> = {
  engine: { name: 'Engine', note: 'More pull, higher top speed', price: 2400 },
  tyres: { name: 'Tyres', note: 'Holds tighter lines', price: 1800 },
  nitro: { name: 'Nitro', note: 'Every car needs its own kit. Each stage is a bigger tank', price: 3000 },
  armor: { name: 'Panels', note: 'Takes less damage', price: 2000 },
};
export const PAINTS = ['#e8b21f', '#b3202a', '#d9601a', '#17797b', '#2f7a4c', '#1f4fb8', '#5b2f6e', '#f1efe8', '#8d949a', '#17191d'];

export type BizId = 'laundry' | 'carwash' | 'hotel';
export const BIZ: Record<BizId, { name: string; note: string; price: number; per: number; at: PlaceId }> = {
  laundry: { name: 'Dhobi Express', note: 'Twelve machines. Nine work.', price: 18000, per: 2600, at: 'laundry' },
  carwash: { name: 'Lehar Car Wash', note: 'The police never look behind the brushes.', price: 80000, per: 12000, at: 'carwash' },
  hotel: { name: 'Irani Café', note: 'The owner is 81 and wants a Tuesday off.', price: 140000, per: 22000, at: 'diner' },
};

/** Places where nobody will give you up. */
export const HIDEOUTS: PlaceId[] = ['garage', 'motel', 'carwash', 'docks', 'taco'];

/* ---------- calendar ---------- */

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** Day 1 is Monday the first of June. The gala is on the thirtieth. */
export const GALA = 30;
export function dateOf(day: number) {
  const dow = DAYS[(day - 1) % 7];
  const m = day <= 30 ? [day, 'June'] : day <= 61 ? [day - 30, 'July'] : [((day - 62) % 31) + 1, 'August'];
  return { dow, text: `${dow} ${m[0]} ${m[1]}`, short: `${dow} ${m[0]} ${String(m[1]).slice(0, 3)}` };
}
export function clock(h: number) {
  const H = Math.floor(h) % 24;
  const m = Math.floor((h % 1) * 60);
  return `${H % 12 || 12}:${String(m).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`;
}
export const EVENTS: { day: number; text: string }[] = [
  { day: 1, text: 'Bunty has an auto for you' },
  { day: 3, text: 'Midnight Ananya, Radio Dhadkan, 9 pm' },
  { day: 4, text: 'Race night, Ambedkar Marg, 8 pm' },
  { day: 8, text: 'Khurana Tower rooftop, 9 pm' },
  { day: 11, text: 'The ledger moves, 8 pm' },
  { day: 19, text: 'Demolition notice, Sitaram Chawl' },
  { day: 24, text: 'Her night at the Regal, 7 pm' },
  { day: 30, text: 'The Khurana engagement, Hotel Samudra, 8 pm' },
];

/* ---------- things said on the move ---------- */

export const CHATTER: Record<string, [SpeakerId, string][]> = {
  gown: [
    ['meher', 'My name isn’t on the label. It says Rangrez. It always says Rangrez.'],
    ['veer', 'So change the label.'],
    ['meher', 'You say that as if labels are free.'],
    ['meher', 'I watched that video, you know. Everyone talks about the coin. I watched your hands. You folded them.'],
  ],
  tape: [['ananya', 'That’s him. The black one. Don’t get close, he’s a nervous man.']],
  boost: [
    ['roxy', 'Hold the nitro down. Not like that. Like you mean it.'],
    ['roxy', 'Drifting fills the bottle. So does bad behaviour.'],
  ],
  list: [
    ['tanya', 'Two cars. They work for my brother. Don’t hit them. Just be somewhere else.'],
    ['veer', 'I’m good at being somewhere else.'],
    ['tanya', 'You drive like you’ve got nothing to lose.'],
    ['veer', 'I’ve got one rupee.'],
  ],
  ledger: [['bunty', 'I can see him from the roof! He’s turning. No, that’s a cow. Now he’s turning.']],
  call: [
    ['kiara', 'They’re going to hit us!'],
    ['veer', 'Not if I hit them first. Hold on to something.'],
  ],
  notice: [['gauri', 'Stay behind me. No. Beside me.']],
  meher: [
    ['meher', 'That’s me. On that wall. That’s my name, on that wall.'],
    ['veer', 'They spelled it right and everything.'],
  ],
  gauri: [
    ['gauri', 'My hands are taped, and they’re still shaking. Is that normal?'],
    ['veer', 'You told me it means you care.'],
    ['gauri', 'I say a lot of things.'],
  ],
  ananya: [
    ['ananya', 'La, la, la. No. Too high. Talk to me, so I stop doing that.'],
    ['veer', 'What do you usually say at midnight?'],
    ['ananya', 'I say, stay with me. And they do.'],
  ],
  gala: [
    ['rohan', 'Faster! He’s right behind us! How is he right behind us?'],
    ['veer', 'She starts when she feels loved.'],
  ],
  fight: [
    ['goon', 'Dada says hello.'],
    ['goon', 'Stay down, hero.'],
    ['goon', 'He’s stronger than he looks!'],
    ['goon', 'Enough! Enough. My tooth.'],
  ],
};
export const SMALLTALK: Partial<Record<SpeakerId, [string, string]>> = {
  bunty: ['Chai first. Then money. That order never changes.', 'I renamed the chai. It’s called the One Rupee. It costs ten.'],
  dada: ['Your bangles are fine. My interest is better.', 'You’ve cost me three men and a ledger. Sit. I respect a problem.'],
};
export const ROOF: Beat[] = [
  say('aaji', 'Forty-one years in this building, and this is the best it has ever looked. Don’t cry on the food.', 'smile'),
  say('bunty', 'A toast! To the most expensive rupee in the world.', 'laugh'),
  say('bunty', 'So what happens to it now? The coin?', 'smile', (f) => !f.gave_coin),
  say('bunty', 'You actually gave it back to him. I’d have thrown it. I’ve said that. I stand by it.', 'laugh', (f) => !!f.gave_coin),
  ask(
    { text: 'One cutting chai, please. I’ve finally got the money.', ego: -1, reply: 'It’s ten now. You owe me nine.', by: 'bunty', mood: 'laugh' },
    { text: 'I want to remember what it felt like. All of it.', reply: 'Then sit. Look around. This is also what it felt like.', by: 'aaji', mood: 'smile' },
    { text: 'I want more. I’m not finished with this city.', ego: 2, reply: 'I know, brother. That’s the part that worries me.', by: 'bunty', mood: 'calm' },
  ),
];
