import { choices, say } from './wedding'
import { places } from './world'
// Veer and every member of the crew are adults. The plot moves on player decisions,
// never on the calendar. Each contract is a start marker and a series of checkpoints.
export const people = {
  veer: ['Veer Salvi', 25, 'Driver'],
  bunty: ['Bunty', 25, 'Tea stall owner'],
  asha: ['Asha D’Souza', 32, 'Night dispatcher'],
  damle: ['Vikram Damle', 54, 'Sagar Transit'],
  sunita: ['Sunita Sawant', 36, 'Stage manager and host'],
  meena: ['Meena Naik', 36, 'Relief driver'],
  dada: ['Dada Shinde', 52, 'Debt collector'],
  rohan: ['Rohan Khurana', 30, 'Khurana Group'],
  meher: [
    'Meher Qureshi',
    24,
    'Tailor',
    'rang',
    0,
    'My mother kept our first sewing machine under the bed. I want my name on the door.',
  ],
  ananya: [
    'Ananya Iyer',
    25,
    'Radio host',
    'radio',
    10,
    'I can speak to a million people in the dark. The stage lights still get to me.',
  ],
  gauri: [
    'Gauri Kamble',
    26,
    'Boxing coach',
    'gym',
    16,
    'A sponsor asked me to lighten my skin for a poster. I sent them a photo of my medal instead.',
  ],
  roxy: [
    'Roxy D’Costa',
    27,
    'Mechanic & artist',
    'garage',
    22,
    'Earn your place on my starting grid. Then we can talk about dinner.',
  ],
  tanya: [
    'Tanya Khurana',
    29,
    'Club owner',
    'club',
    40,
    'Being his sister gets me on every list. It also means people keep asking for favours.',
  ],
  kiara: [
    'Kiara Mehta',
    25,
    'Actor',
    'jetty',
    55,
    'When I sit on those steps I get ten minutes without a camera. Can you give me that?',
  ],
}
export const contacts = Object.keys(people).filter((k) => people[k][3])
export const nameOf = (id) => people[id]?.[0].split(' ')[0] || 'Dispatch'
export const mission = (id, title, who, from, need, pay, pitch, steps, closing, extra = {}) => ({
  id,
  title,
  who,
  from,
  need: need.split(' ').filter(Boolean),
  pay,
  pitch,
  steps,
  closing,
  ...extra,
})
const go = (p, t, o = {}) => ({ p, t, ...o })
const pick = (p, t, a, b) => go(p, t, { choices: [a, b] })
const test = (p, t, type, n) => go(p, t, { test: type, n })
const run = (p, t) => go(p, t, { race: true })
const ride = (p, t) => go(p, t, { board: true })
const heat = (p, t) => go(p, t, { heat: 2 })
const m = mission
export { story } from './night'
export const outings = {
  meher: [
    [
      'mall',
      'A shop window',
      'Help me price my own collection. I’ve spent years sewing other people’s labels into it.',
    ],
    ['ink', 'A tailor’s mark', 'Roxy drew a tiny needle and thread based on Ma’s signature. I’m ready.'],
    ['club', 'Opening night', 'Tonight I’m showing the collection. Sit in the front row?'],
  ],
  gauri: [
    ['mall', 'Second wind', 'I need a proper training kit before I take the advanced class.'],
    ['gym', 'In your corner', 'See those girls on the ropes? They were my first students. Help me coach?'],
    [
      'beach',
      'Rest day',
      'I promised myself I’d learn to swim after the cup. Let’s start at the beach shop.',
    ],
  ],
  ananya: [
    ['salon', 'Off the air', 'Help me pick a cut for the first show where they’ll actually see me.'],
    ['ink', 'Silver hoops', 'I used to borrow Amma’s earrings. Roxy has offered to pierce my ears today.'],
    ['club', 'Unplugged', 'My first paid headline slot. Can you do the lights?'],
  ],
  roxy: [
    ['depot', 'Scrapyard queen', 'We can build a school kart from a broken gearbox.'],
    ['ink', 'Fine lines', 'Come see the first mural I’ve ever signed.'],
    ['drive', 'Coast to coast', 'No stopwatches today. Just the water and us.'],
  ],
  tanya: [
    ['bar', 'Last orders', 'I want to meet the staff my brother fired.'],
    ['dadar', 'Cash in hand', 'Let’s return the tips the company held back.'],
    ['beach2', 'Bare feet', 'You owe me one walk without anyone asking my surname.'],
  ],
  kiara: [
    ['cinema', 'The cheap seats', 'Back row, no flash. This was my first film.'],
    ['press', 'On record', 'Time to name the producer who sold the footage.'],
    ['jetty', 'Ten minutes', 'Leave the phones in Basanti. I got us two ferry tickets.'],
  ],
}
export const venues = {
  home: ['Salvi Chawl', 0, 'home'],
  flat: ['Worli Apartment', 10500, 'home'],
  studio: ['Andheri Loft', 7800, 'home'],
  tea: ['Tea counter', 2500, 350],
  dadar: ['Spice stall', 4200, 650],
  bar: ['Blue Door', 7200, 1200],
  club: ['Saffron share', 14500, 2500],
  dock: ['Freight agency', 18000, 3250],
  room: ['Monsoon Room · sound desk', 11200, 1900],
  cinema: ['Regal lease', 22000, 3800],
}
export const jobs = [
  ['fare', 'Meter down', 'Take a rider to a new destination.', 'station', 650],
  ['rush', 'Dabbawala express', 'Deliver three tiffins before your shift ends.', 'dadar', 1700],
  ['reel', 'Reel shoot', 'Chain drifts, cone hits and close calls for points.', 'drive', 1600],
  ['box', 'Akhara bout', 'Move, guard and land clean punches in the ring.', 'gym', 950],
  ['jam', 'Open mic', 'Set the stage and bring the mic live.', 'club', 950],
  ['swim', 'Surf rescue', 'Bring a life ring to the stranded swimmer.', 'beach', 850],
  ['sprint', 'Sea link sprint', 'Set a clean time to Worli.', 'sea', 2100],
  ['night', 'The getaway', 'Break line of sight and evade the police.', 'dock', 2250],
  ['photo', 'Location scout', 'Capture the shoreline for Kiara.', 'jetty', 1150],
  ['train', 'Platform chai', 'Keep the kettles moving through rush hour.', 'terminal', 1100],
]
export function gig(k, r, d) {
  const [id, title, pitch, from, pay] = jobs.find((j) => j[0] === k)
  let steps = {
    fare: [ride(d, 'Take the passenger to the marked stop.')],
    rush: ['stand', 'station', 'garage'].map((x) => run(x, 'Deliver the next tiffin.')),
    reel: [go('drive', 'Earn stunt points before the film runs out.', { stunts: true })],
    box: [test('gym', 'Enter the ring and spar with the club boxer.', 'Box', 3 + r)],
    jam: [test('club', 'Help the crew set up the stage.', 'Beat', 4 + r)],
    swim: [test('beach', 'Meet the lifeguard for a rescue.', 'Swim', 3 + r)],
    sprint: [run('span', 'Hold your line.'), run('worli', 'Finish on the sea face.')],
    night: [heat('mill', 'Lose the patrol before reaching the mills.')],
    photo: [
      test('jetty', 'Line up the shot.', 'Focus', 3),
      test('drive', 'Get the second shot.', 'Focus', 3),
    ],
    train: [test('terminal', 'Catch the rush.', 'Pour', 3 + r)],
  }[k]
  return m(
    'job-' + id,
    title,
    k === 'box' ? 'gauri' : k === 'jam' ? 'ananya' : 'bunty',
    from,
    '',
    pay,
    pitch,
    steps,
    'Paid in full. The city always has another job.',
    { job: true, race: !!steps[0].race },
  )
}
// The second stop reflects what the person has actually asked Veer to do.
const plans = {
  meher: [
    ['Trace', 'Set prices', ['Open the sample case', 'Stitch the label', 'Hand it to the buyer']],
    ['Trace', 'Visit Roxy', ['Find the pattern', 'Copy the initial', 'Approve the stencil']],
    ['Beat', 'Backstage', ['Unpack the dimmer', 'Check the runway mix', 'Bring the lights up']],
  ],
  gauri: [
    ['Trace', 'Find a kit', ['Find the size chart', 'Collect the kit', 'Check the weight class']],
    ['Box', 'Enter the ring'],
    ['Swim', 'Join Gauri', ['Take the float', 'Meet at the flag', 'Finish the lesson']],
  ],
  ananya: [
    ['Focus', 'Take a portrait', ['Mark the camera spot', 'Take her portrait']],
    ['Trace', 'Meet Roxy', ['Pick up the hoops', 'Check the placement', 'Collect the care kit']],
    ['Beat', 'Run the show', ['Plug in the desk', 'Patch the monitor', 'Cut the lights']],
  ],
  roxy: [
    ['Fit', 'Build the kart', ['Find a gearbox', 'Fit the shaft', 'Start the motor']],
    ['Trace', 'Sign the mural', ['Pick up the paint', 'Trace the letters', 'Finish the signature']],
    ['Drive', 'Follow the coast'],
  ],
  tanya: [
    ['Collect', 'Meet the staff', ['Check the payroll', 'Meet the bartender', 'Sign the receipt']],
    ['Collect', 'Pay the night shift', ['Collect the envelopes', 'Find the porter', 'Return the tips']],
    ['Stroll', 'Walk on the beach', ['Meet by the flag', 'Walk to the tideline', 'Head back together']],
  ],
  kiara: [
    ['Beat', 'Run the screening', ['Find the reel', 'Check the sound', 'Start the projector']],
    ['Listen', 'Record testimony', ['Set up the recorder', 'Record the interview']],
    ['Collect', 'Board the ferry', ['Collect both tickets', 'Find the ferryman', 'Keep the stub']],
  ],
}
export function date(id, n) {
  const [p, title, pitch] = outings[id][n],
    who = people[id]
  const [kind, action, labels] = plans[id][n]
  const steps = [ride(p, 'Take ' + nameOf(id) + ' to ' + places[p].name + '. Follow the gold route.')]
  if (kind === 'Drive') {
    steps.push(
      go('beach2', 'Continue along the curve to Girgaon Chowpatty.'),
      go('marina', 'Bring the chai to the seafront at Haji Ali.'),
    )
  } else steps.push({ ...test(p, action + ' with ' + nameOf(id) + '.', kind, 3 + n), action, labels })
  if (n === 0) {
    const [prompt, a, b] = choices[id]
    steps.push(pick(p, prompt, [a + ' · +12 trust', 'close-' + id], [b + ' · +7 rep', 'stage-' + id]))
  }
  const extra = { date: n + 1 }
  if (n === 2 && (id === 'meher' || id === 'roxy')) extra.scene = [[id, pitch], say(id, 2)]
  return m('date-' + id + n, title, id, who[3], '', 0, pitch, steps, memories[id][n], extra)
}

// Personal endings follow the crew members' plans, independent of the case.
export const memories = {
  meher: [
    'The first customer turned the collar over and read my name out loud. I wrote the date on the back of the receipt. Will you keep it for me?',
    'Roxy traced the loop in Ma’s Q from the back of an old pattern. The same signature that nearly cost us our home. Now it’s mine to carry.',
    'We sold eleven pieces. Twelve, if you count the white shirt you think I haven’t noticed you wearing again. I kept the shop window empty for tomorrow’s designs.',
  ],
  gauri: [
    'The salesman kept asking you what size I wear. You gave him my number. My weight class, Veer. He wrote it on the bag.',
    'You held those pads the wrong way round for half a round and my youngest student taught you to fix them. That’s the first time she’s spoken up in class.',
    'Three strokes without touching the sand. Next Sunday I’ll get to five. You can stop pretending you need a swimming lesson now.',
  ],
  ananya: [
    'I usually turn away from the mirror at the salon. This time I watched the whole thing. Let’s send the photo to the station before I change my mind.',
    'The silver rings catch the headphones a little. I’ll wear the big studio pair for a week. Roxy sent me home with instructions and two laddoos.',
    'You killed the lights one beat early and I could hear everyone singing in the dark. Keep that mistake. It’s going in the show.',
  ],
  roxy: [
    'The gearbox fits. Five kids signed the bonnet before the paint dried, so I’m putting clear coat over the lot. They built it too.',
    'I was going to sign the mural with just an R. Look at that wall. Roxy D’Costa, a metre high. Mum can read it from the bus.',
    'The mechanic in me wants to fix that rattle. The rest of me wants to see how far we get before the chai goes cold.',
  ],
  tanya: [
    'The bartender kept his own copy of the payroll. He put it on the table before I could order. First time in years I paid the bill myself.',
    'Nobody thanked me. I think I expected them to, which is embarrassing. It was their money. I’m going back tomorrow to do the night shift.',
    'A little boy asked me to guard his slippers while he went in the water. Most responsibility anyone has given me without a phone call to my brother.',
  ],
  kiara: [
    'I was on screen for six seconds. You clapped before the credits. The projectionist remembers my name, too.',
    'I gave the reporter the uncut interview and told her to use my name. I’ve spent years waiting for a director to tell me when to speak.',
    'The ferry man tore our tickets in half and handed me both stubs. I’m keeping one. Put the other in Basanti’s meter, next to the key.',
  ],
}
export const together = {
  meher:
    'Meher pins two names on the lease for the flat above Rangrez. On the first night, neither of you can find the light switch.',
  ananya:
    'Ananya dedicates the last song to the driver still waiting outside the studio. Your phone lights up before the last note.',
  gauri: 'Gauri sets a six o’clock alarm for your first swim together. You negotiate for six fifteen.',
  roxy: 'Roxy takes the wheel. For once you get to watch the lights come on along the whole curve of Marine Drive.',
  tanya: 'Tanya slips out of the club through the kitchen. The night bus home has two seats together.',
  kiara: 'Kiara buys two more ferry tickets. You both leave your phones in the glovebox.',
}
