import { lines, say, bill } from './wedding'
// Night Service. Every stop is a playable location from the road graph.
// Strings in this file are also the phone journal and the speech transcript.
const prologue = [
  {
    text: 'I sold my bike to buy the ring. Four years with Kiara. I thought I knew her answer.',
    who: 'veer',
    memory: true,
    i: -5,
    secs: 7.392,
    where: 'Colaba · 21:00',
  },
  {
    text: 'At the hotel, she introduced me to Rohan. Her fiancé.',
    who: 'veer',
    memory: true,
    i: -4,
    secs: 5.208,
    where: 'Hotel entrance · 21:05',
  },
  {
    text: 'He dropped one rupee in my palm. Four years, he said. Keep the change.',
    who: 'veer',
    memory: true,
    i: -3,
    secs: 6.408,
    where: 'The last rupee',
  },
  {
    text: 'All I had left was Baba’s auto, Basanti. I needed a fare before sunrise.',
    who: 'veer',
    memory: true,
    i: -2,
    secs: 6.696,
    where: 'Bandra · 02:03',
  },
  {
    text: 'Then I saw a red bus run the barricade. The woman at the radio was shouting for its driver.',
    who: 'veer',
    memory: true,
    i: -1,
    secs: 7.8,
    where: 'Sea Link approach · 02:05',
  },
]
prologue.splice(
  3,
  0,
  { text: lines.veer[0], who: 'veer', memory: true, i: -6, secs: 5, where: 'Samudra · The invitation' },
  { text: lines.veer[1], who: 'veer', memory: true, i: -7, secs: 4, where: '30 days to the wedding' },
)
export const opening = [
  ...prologue,
  ...[
    ['asha', 'Bandra control calling relief bus twenty-seven. Meena, are you still there?'],
    ['veer', 'Are we on air?'],
    ['asha', 'Who is this? This channel is for drivers.'],
    ['veer', 'Veer Salvi. Black and yellow auto. Your bus just went past me with its lights off.'],
    ['asha', 'Impossible. I have the arrival slip right here.'],
    ['veer', 'What does it say?'],
    ['asha', 'Worli shelter. Twenty-three passengers. All safe. Signed at two fourteen.'],
    ['veer', 'Asha, it’s two oh six.'],
    ['meena', 'Control? They’ve locked the gate. There’s water coming in under the seats.'],
    ['veer', 'And now?'],
    ['asha', 'Take the spare radio. Follow the bus across the Sea Link. I’ll get the shelter open.'],
  ].map(([who, text], i) => ({
    who,
    text,
    i,
    secs: Math.max(1.45, text.split(' ').length * 0.325),
    mood: i < 3 ? 'calm' : 'sad',
  })),
]
const step = (p, t, props = {}) => ({ p, t, ...props })
const ride = (p, t) => step(p, t, { board: true })
const photo = (p, t) => step(p, t, { test: 'Focus', n: 3 })
const install = (p, t) => step(p, t, { test: 'Fit', n: 4 })
const walk = (p, t) => step(p, t, { walk: true })
const fight = (p, t, n) => step(p, t, { test: 'Box', n })
const race = (p, t) => step(p, t, { race: true })
const escape = (p, t, heat = 2) => step(p, t, { heat })
const decide = (p, t, a, b) => step(p, t, { choices: [a, b] })
const turn = (p, t, flag, alternate, otherText) =>
  step(p, t, { branch: { flag, p: alternate, t: otherText } })
const list = []
function lead(id, title, who, from, need, pitch, answer, reply, steps, closing, extra = {}) {
  const i = list.length
  const chapter = [
    'The spare radio',
    'Missing colours',
    'The price of dry ground',
    'The second tide',
    'First light',
  ][Math.min(4, Math.floor(i / 8))]
  list.push({
    id,
    title,
    who,
    from,
    need: need.split(' ').filter(Boolean),
    pitch,
    chapter,
    steps,
    closing,
    pay: 850 + Math.floor(i / 3) * 285,
    scene: [
      [who, pitch],
      ['veer', answer],
      [who, reply],
    ],
    race: steps.some((s) => s.race),
    ...extra,
  })
}
// 1–8. Street witnesses can be reached in either order.
lead(
  'rain',
  'Eight minutes early',
  'asha',
  'sea',
  '',
  'A relief bus just signed in eight minutes before it arrived. Follow it across the Sea Link.',
  'I’m carrying your spare radio. Tell me where to turn.',
  'Keep the towers ahead of you. Meet the shelter crew at Worli.',
  [
    step('span', 'Follow bus 27 through the Sea Link towers. Stay on the gold route.'),
    step('worli', 'Stop at Worli Sea Face to raise the shutter.'),
  ],
  'Twenty-two people climb out of the service lane. The driver goes back for one more. Meena never returns.',
  { auto: true },
)
lead(
  'thread',
  'A sleeve full of rain',
  'meher',
  'rang',
  'rain',
  'I stitched twenty-three yellow raincoats for that shift. Someone brought me a twenty-fourth.',
  'The sleeve’s still warm. Who brought it?',
  'A woman with a split lip. She asked me to keep this part dry.',
  [
    ride('flowers', 'Drive Meher to the flower sellers who housed the passengers.'),
    walk('dadar', 'Step out and collect the torn cuff at Dadar Market.'),
    step('rang', 'Return to Rangrez for a clean work shirt.', { buy: 'clean' }),
  ],
  'The seam holds a strip of punched paper. Meher reads it by touch. It is a bus ticket for a route that closed in 1998.',
  {
    auto: true,
    exchange: [
      ['veer', 'That looks like a row of tiny windows.'],
      ['meher', 'Braille. My brother reads it. Listen to the pattern.'],
      ['veer', 'You think it’s an address?'],
    ],
  },
)
lead(
  'chai',
  'Three cold glasses',
  'bunty',
  'tea',
  'rain',
  'Three conductors left their tea here. Look at the rings on the counter. One of them came back.',
  'You keep every glass till they return?',
  'Only if they still owe me money. The tall one paid with this depot token.',
  [
    step('stand', 'Check the token with the Mahim drivers.'),
    photo('depot', 'Photograph the clock behind the Kurla gate.'),
    step('tea', 'Show Bunty the clock face.'),
  ],
  'The gate clock also runs eight minutes fast. A contractor called Sagar Transit owns both machines.',
  { auto: true },
)
lead(
  'relay',
  'The woman on channel six',
  'asha',
  'worli',
  'rain',
  'I told the police Meena had taken the wrong turn. If I admit I sent her, I lose my badge.',
  'If you don’t, they stop looking for her.',
  'Get me to Andheri. I’ll make the call myself.',
  [
    ride('stand', 'Pick up the spare aerial at Mahim.'),
    step('radio', 'Take Asha to Radio Dhadkan.'),
    decide(
      'radio',
      'Whose name goes on the first appeal?',
      ['Let Asha sign it', 'public'],
      ['Give the station Veer’s name', 'alias'],
    ),
  ],
  'A fisherman calls in. He heard a second bus answering to twenty-seven.',
  { auto: true },
)
lead(
  'rings',
  'Ringside shelter',
  'gauri',
  'gym',
  'thread chai',
  'My gym was the backup shelter. The only people who turned up had company ID and boxing gloves.',
  'Will your regulars recognise them?',
  'The door stays shut until you can keep your hands up. Three clean punches. Watch my shoulder.',
  [
    fight('gym', 'Spar with Gauri at the Akhara. Guard, close in and punch.', 3),
    ride('mill', 'Follow Gauri to the equipment store.'),
    walk('mill', 'Read the inventory on foot beside the mill.'),
  ],
  'The shelter cots have all been rented to a film unit. They were collected a week before the rain.',
)
lead(
  'hiss',
  'Six seconds of silence',
  'ananya',
  'radio',
  'relay',
  'I kept the tape running after the appeal. Listen to the silence.',
  'That little bell? My father used to ring one like that before his last round.',
  'It’s a reversing alarm. Find me somewhere quiet enough to hear the interval.',
  [
    ride('beach', 'Take Ananya to Juhu.'),
    step('beach', 'Match the reversing alarm to the recording.', { test: 'Listen', n: 4 }),
    step('station', 'Compare it with Bandra Station’s night bus.'),
  ],
  'A private shuttle uses the same bell. Its passengers pay extra for a guaranteed dry road.',
)
lead(
  'axle',
  'The test weight',
  'roxy',
  'garage',
  'chai relay',
  'The axle on the second bus has never carried a full load. I need a moving weight to calibrate my scales.',
  'What’s it for?',
  'I can prove a bus was empty when the contractor billed us for twenty-three people. Take Basanti over both pads.',
  [
    race('station', 'Pass over the station scale.'),
    race('span', 'Cross the Sea Link sensor before it resets.'),
    race('gym', 'Cross the chalk stripe at Shivaji Park.'),
  ],
  'Basanti’s reading comes back as forty passengers. Roxy laughs once, then asks to borrow your phone.',
  { auto: true },
)
lead(
  'gate',
  'The shelter with no beds',
  'asha',
  'depot',
  'rings hiss axle',
  'If a gate can be opened twice with one badge, it can record two arrivals. I have one try left.',
  'You could hand the badge back and go home.',
  'Home is in the catchment. Hand me the torch.',
  [
    ride('office', 'Collect the inspection pass at the tower.'),
    walk('depot', 'Walk up to the Kurla reader.'),
    install('depot', 'Test the inspection badge.'),
    escape('home', 'Lose the patrol before parking at the chawl.', 1),
  ],
  'Both receipts have Meena’s signature. One was printed while she was still on the radio. Someone has her stamp.',
)
// 9–16. How the contractor moves the water.
lead(
  'inkline',
  'A coat that changes colour',
  'meher',
  'rang',
  'gate',
  'The yellow turns silver under a headlight. My brother says the holes spell “blue”.',
  'A blue bus?',
  'Or a blue route. Help me cut a jacket that lets a driver see the same thing.',
  [
    ride('mall', 'Collect reflective cloth at the mall.'),
    step('salon', 'Ask Mirror to test the fabric under white light.'),
    step('rang', 'Finish the first reflective jacket.', { test: 'Trace', n: 4 }),
  ],
  'Meher puts her own label on the jacket. A blue line runs from the docks to BKC. It crosses every public shelter.',
  { look: 'meher' },
)
lead(
  'cover',
  'Guest list for a flood',
  'tanya',
  'club',
  'gate',
  'My brother rented out Saffron as an emergency dormitory. We were still serving dessert.',
  'I need the guest list.',
  'Get the photographer out before his boss sees you. Then you can have it.',
  [
    ride('bungalow', 'Pick up the photographer at Pali Hill.'),
    step('ink', 'Leave the film with Roxy.'),
    photo('club', 'Photograph the booking book.'),
  ],
  'A name appears on every page. Vikram Damle, founder of Sagar Transit. His clients bought a place on the Blue Route.',
)
lead(
  'pressure',
  'No bottle on credit',
  'roxy',
  'garage',
  'gate',
  'Somebody wired my load sensor to blow its fuse. I can build a second one with a nitrous regulator.',
  'And the rest of the kit?',
  'You get it when we’ve actually bolted it in. I don’t do imaginary horsepower.',
  [
    step('depot', 'Collect a pressure gauge from Kurla.'),
    step('dock', 'Pick up two sealed cylinders at Sewri.'),
    install('garage', 'Return to Roxy and fit the nitro regulator to Basanti.'),
  ],
  'The new gauge logs a pressure drop whenever the city starts pumping. Basanti now has a working boost.',
  { auto: true, nitro: true },
)
lead(
  'negative',
  'A face behind the glass',
  'kiara',
  'jetty',
  'cover',
  'I was paid to smile at a bus door. They said they’d add a crowd afterwards. Then I saw the news.',
  'I’ve seen the advert. You were standing in the rain.',
  'A hose on a sound stage. The rain was real for someone else.',
  [
    ride('cinema', 'Take Kiara to Regal’s projection booth.'),
    photo('hotel', 'Find the reflected number plate in the hotel window.'),
    decide(
      'press',
      'The editor wants the full frame.',
      ['Blur the extras and credit Kiara', 'credit'],
      ['Keep her source confidential', 'sealed'],
    ),
  ],
  'In the window Meena is holding up two fingers. She was warning them about the duplicate bus.',
)
lead(
  'bluerun',
  'Chase the blue paint',
  'roxy',
  'garage',
  'pressure inkline',
  'Take Nitro. The tyres leave a chalk trace on treated tarmac. Bring me a sample before the next shower.',
  'And if I lose?',
  'It washes off. We do another lap. You can keep the keys if it works.',
  [
    race('station', 'Cross the first blue stripe outside Bandra Station.'),
    race('office', 'Beat the escort to the tower.'),
    race('depot', 'Catch the last sensor in Kurla.'),
    race('mill', 'Reach the lab at Shakti Mills.'),
  ],
  'The paint contains dye used in drainage tests. Somebody marked this road as a storm channel.',
  { loan: true },
)
lead(
  'weigh',
  'The other corner',
  'gauri',
  'gym',
  'gate',
  'My old coach is running private security for Damle. He thinks he can spot a coward from across a ring.',
  'And you want him looking at me.',
  'While I check his roster. You can walk away between bouts.',
  [
    fight('gym', 'Win the qualifier at the Akhara.', 4),
    fight('gym', 'Win the second bout against the southpaw.', 5),
    step('dadar', 'Meet Gauri by the vegetable trucks.'),
  ],
  'Half the guards are trained pump operators. The company pays them more to stand at a door than to work the pumps.',
)
lead(
  'keys',
  'The mayor of the dry lane',
  'damle',
  'office',
  'negative bluerun weigh receipt',
  'When the trains stop, everyone wants a road. I made one. How much for the keys to your auto?',
  'You could afford a whole fleet. Why mine?',
  'Seven years ago your father drew my first diversion on the back of a fare card. I’d like to buy the original.',
  [
    step('home', 'Look for the old card under the back seat.'),
    walk('tea', 'Ask Bunty to read the pencil marks on foot.'),
    decide(
      'office',
      'What will you hand to Damle?',
      ['Give him a tracing with a false bend', 'decoy'],
      ['Take his deposit and record the offer', 'deposit'],
    ),
  ],
  'Veer’s father designed a route to carry patients uphill. Damle reversed the arrows.',
)
lead(
  'low',
  'Below the tide mark',
  'asha',
  'marina',
  'keys',
  'At low tide a blue pipe shows under the Haji Ali wall. It runs inland.',
  'Can you stop it?',
  'Only from a pump room. We need its number.',
  [
    ride('drive', 'Take Asha down Marine Drive.'),
    photo('beach2', 'Read the outlet number at Girgaon.'),
    turn(
      'press',
      'Give the pipe map to the press.',
      'alias',
      'radio',
      'Deliver the map privately to Ananya.',
    ),
    escape('flat', 'Break patrol contact and regroup in Worli.'),
  ],
  'Pump Six. When it opens, water leaves the private road and enters the public bus yard.',
)
// 17–24. Meena tells her story. The crew has to earn a way back in.
lead(
  'float',
  'A launch without lights',
  'meena',
  'dock',
  'low',
  'I locked the gate. I could see headlights below the ramp. If I opened it, both buses would go under.',
  'They’ve been looking for you for days.',
  'I was looking for the man who went under instead. His name is Yusuf.',
  [
    ride('jetty', 'Drive Meena to the launch crews.'),
    walk('bar', 'Ask after Yusuf inside the Blue Door stop.'),
    step('terminal', 'Trace his last ticket to CSMT.'),
  ],
  'Yusuf survived. He is moving between stations because he has the manual release wheel.',
)
lead(
  'spool',
  'Dozens in the dark',
  'meher',
  'rang',
  'float',
  'I’m taking the night workers’ uniform order. They asked if I’d put a company logo over my name.',
  'What did you say?',
  'I doubled the price and stitched the evacuation route into the lining.',
  [
    ride('ink', 'Have Roxy cut a stencil.'),
    step('mall', 'Collect the first order.'),
    step('gym', 'Issue jackets at the Akhara.'),
    step('dock', 'Deliver Meena’s jacket in person.'),
  ],
  'The night workers recognise Meher’s mark from the first rescue. They offer her a seat on the safety committee.',
)
lead(
  'second',
  'Second voice',
  'ananya',
  'radio',
  'float',
  'They told me to read the forecast and go home. I’ve got twenty-three messages from people who don’t have a home.',
  'Are we on air?',
  'In ten seconds. You can leave the engine running.',
  [
    ride('studio', 'Collect the mobile recorder.'),
    step('club', 'Test the transmitter during sound check.', { test: 'Beat', n: 5 }),
    decide(
      'radio',
      'Which tape should open the show?',
      ['Play the company’s guarantee', 'guarantee'],
      ['Start with the passengers', 'survivors'],
    ),
  ],
  'Ananya switches off the studio clock. For the first time the listeners decide when the show ends.',
  { look: 'ananya' },
)
lead(
  'wheel',
  'Black-market brass',
  'bunty',
  'tea',
  'float',
  'A man came in with a valve wheel in a flour sack. I gave him the keys to my delivery bike.',
  'You gave a stranger your bike?',
  'He asked for directions to my mother’s building. He was trying to warn her.',
  [
    step('khau', 'Follow the delivery slips to Khau Galli.'),
    walk('bazaar', 'Find the brass dealer on foot.'),
    fight('bazaar', 'Protect the flour sack from the collector.', 5),
    step('tea', 'Return the empty sack to Bunty.'),
  ],
  'There’s a brass rubbing in the lining. The wheel fits the pump. Yusuf left the original on a train.',
)
lead(
  'circuit',
  'Platform zero',
  'roxy',
  'station',
  'wheel',
  'There’s one slow local left. Race it south and get to the parcel desk before the bag goes back north.',
  'Why not take the train?',
  'Someone on it has orders to throw the bag out if they see us.',
  [
    race('flowers', 'Beat the local to Dadar Flower Market.'),
    race('mill', 'Take the mill road.'),
    race('terminal', 'Reach the CSMT parcel desk.'),
  ],
  'The clerk hands over a heavy parcel. Inside is the valve wheel and a photograph of Asha.',
)
lead(
  'flash',
  'Unpaid extras',
  'kiara',
  'cinema',
  'second',
  'The extras in our advert know the fake driver. I’m holding a screening and I want the rain machine running.',
  'Can they bear to watch it?',
  'They asked me to put their names first.',
  [
    step('salon', 'Collect Kiara’s plain rehearsal look.'),
    turn('press', 'Invite the photographer.', 'sealed', 'ink', 'Collect the unmarked negative from Roxy.'),
    photo('cinema', 'Freeze the projection at the second driver.'),
    step('jetty', 'Find the person wearing the badge.'),
  ],
  'It’s Asha in the driving seat. She had a second job filming training videos for Damle.',
  { look: 'kiara' },
)
lead(
  'deposit',
  'A debt in the family',
  'tanya',
  'club',
  'spool second',
  'I found the ledger for our shelter beds. My signature is right there.',
  'You signed it?',
  'I signed a blank invoice to cover wages. I want the people whose names they added to hear me say that.',
  [
    ride('hotel', 'Get Tanya past the banquet entrance.'),
    turn(
      'office',
      'Retrieve the original invoice.',
      'deposit',
      'courts',
      'Deposit the recorded offer with the clerk.',
    ),
    decide(
      'press',
      'Tanya hands you the ledger.',
      ['Return wages directly to the staff', 'workers'],
      ['Fund a backup generator', 'generator'],
    ),
  ],
  'The staff leave the keys to Saffron on the counter. Tonight the doors stay open to everyone.',
)
lead(
  'switch',
  'The dispatcher’s confession',
  'asha',
  'depot',
  'deposit flash circuit',
  'I took the filming job to see my sister. Meena had stopped speaking to me after the first drill.',
  'You got her back on the route.',
  'I signed her on. Then I let them print my name on the second bus. I thought it was a camera trick.',
  [
    ride('stand', 'Collect the sisters at Mahim.'),
    step('garage', 'Take the duplicate chip to Roxy.'),
    install('depot', 'Disable the second reader.'),
    escape('home', 'Keep the patrol away from Meena.', 2),
  ],
  'The screen changes. Eight minutes until the next release. It isn’t a clock error. It’s the pumping schedule.',
)
// 25–32. The first convoy fails. Build an independent service.
lead(
  'canary',
  'The siren rehearsal',
  'ananya',
  'radio',
  'switch',
  'If I play the company jingle backwards they cut my feed. So I wrote a warning in the drum breaks.',
  'I can get a beat to every auto in Mahim.',
  'Let’s find out who’s listening.',
  [
    step('stand', 'Set the radio at the stand.', { test: 'Beat', n: 5 }),
    step('gym', 'Carry the beat to the shelter.'),
    step('beach', 'Check the signal at Juhu.'),
  ],
  'The first rehearsal empties three streets. One building never hears the signal.',
)
lead(
  'lanyard',
  'Green room',
  'gauri',
  'gym',
  'switch',
  'A uniform gets me through the gate. It won’t make the guards listen to me.',
  'Your old coach will.',
  'He listens to his students. Let me earn my corner back.',
  [
    ride('mall', 'Collect Gauri’s team kit.'),
    fight('gym', 'Defend the home corner in a live bout.', 6),
    fight('gym', 'Win the rematch against the coach.', 6),
    step('office', 'Bring the coach to the night watch.'),
  ],
  'Gauri opens training to the depot crew. Eight guards agree to step aside when she lifts her glove.',
  { look: 'gauri' },
)
lead(
  'reel',
  'The road test',
  'kiara',
  'drive',
  'switch',
  'We need a reason for people to film the waterline. Stunt shoot, Marine Drive, everyone bring a phone.',
  'How many takes?',
  'One. The road will be underwater before we reload.',
  [
    step('drive', 'Build the stunt score with drifts, cones or close calls.', { stunts: true }),
    step('cinema', 'Return the memory card to Regal.'),
    photo('bar', 'Identify the missing street in the window reflection.'),
  ],
  'Every camera shows the same flooded lane. The official traffic display shows dry asphalt.',
)
lead(
  'switchback',
  'One working pump',
  'roxy',
  'garage',
  'canary reel',
  'We have enough battery for one pump and a windshield wiper. Choose the pump.',
  'Should I worry about the wiper?',
  'Only when you can’t see my taillights.',
  [
    race('stand', 'Stay with Roxy to Mahim.'),
    race('club', 'Cross the test pad at Saffron in BKC.'),
    race('dock', 'Deliver the battery to Sewri.'),
    race('mill', 'Beat the private convoy to the mills.'),
  ],
  'The motor starts. For forty seconds the gauge falls. Then a second motor starts somewhere upstream.',
  { loan: true },
)
lead(
  'roof',
  'Beds for strangers',
  'tanya',
  'club',
  'lanyard',
  'I’ve been asking people what their rooms cost. I should have asked how many could fit inside.',
  'Who’s on the list?',
  'You tell me. There are more names than beds.',
  [
    ride('flat', 'Open the first relief floor.'),
    turn('hotel', 'Meet the night porter.', 'workers', 'club', 'Meet the staff on their own shift.'),
    decide(
      'bungalow',
      'Assign the last shuttle.',
      ['Bring the night nurses', 'nurses'],
      ['Bring the pump mechanics', 'mechanics'],
    ),
  ],
  'Tanya gives up the guest floor and sleeps behind the bar. The people she used to turn away bring her breakfast.',
  { look: 'tanya' },
)
lead(
  'needle',
  'The torn route',
  'meher',
  'rang',
  'roof switchback',
  'Open the back of your jacket. A street’s missing.',
  'I caught it on a nail.',
  'Good. Now I know how to get a bus through there.',
  [
    step('flowers', 'Collect the loading ramp dimensions.'),
    walk('mill', 'Measure the mill opening on foot.'),
    step('rang', 'Re-cut the route through the mill.', { test: 'Trace', n: 5 }),
    step('depot', 'Fit the corrected map inside Meena’s coat.'),
  ],
  'The only dry opening is the width of an auto. The bus can’t lead this convoy.',
)
lead(
  'split',
  'The first convoy',
  'meena',
  'depot',
  'needle',
  'Take the front. If my headlights go out, don’t stop the line.',
  'I’m not leaving you in there again.',
  'If you stop, twenty-three people stop behind you. Count the lights instead.',
  [
    ride('stand', 'Lead the first transfer through Mahim.'),
    step('dadar', 'Unload at Dadar Market.'),
    escape('mill', 'Break the false roadblock and lose the patrol.', 2),
    step('dock', 'Count the headlamps at Sewri.'),
  ],
  'Only eleven lights make it. Damle knew the last turn before the drivers did.',
  { auto: true },
)
lead(
  'receiver',
  'A mouth under the seat',
  'roxy',
  'garage',
  'split',
  'The spare radio’s been transmitting even with the switch off. Someone’s heard every stop we picked.',
  'That radio was in my auto the whole time.',
  'Then let’s give them a very convincing wrong turn.',
  [
    install('garage', 'Separate the microphone from the aerial.'),
    turn(
      'office',
      'Stage the radio at the security desk.',
      'decoy',
      'bungalow',
      'Plant the radio on the false bend you drew.',
    ),
    step('radio', 'Give Ananya the clean transmitter.'),
  ],
  'Damle reroutes his escort. For the next tide his drivers and yours will be working from different maps.',
  { look: 'roxy' },
)
// 33–40. The route splits between rescue, testimony and control of the pump.
lead(
  'evac',
  'No reserved seats',
  'asha',
  'radio',
  'receiver',
  'All twelve missing drivers have checked in. One is carrying a man with a blue pass.',
  'What did you tell him?',
  'A seat is a seat. Get them home.',
  [
    turn(
      'gym',
      'Bring the first bus to the Akhara.',
      'nurses',
      'club',
      'Reach the nurses waiting at Saffron.',
    ),
    step('tea', 'Collect the last two drivers.'),
    step('terminal', 'Bring everyone to the night platform.'),
  ],
  'The passenger with the blue pass is Damle’s operations chief. He wants to talk.',
)
lead(
  'voice',
  'No retakes',
  'kiara',
  'jetty',
  'evac',
  'He won’t look into a camera. I know what that feels like.',
  'Then take the camera away.',
  'We’ll make a radio picture. You find me a quiet room.',
  [
    ride('bar', 'Find an empty room at the Blue Door.'),
    turn(
      'press',
      'Get an independent witness.',
      'guarantee',
      'hotel',
      'Collect the client who paid for the guarantee.',
    ),
    step('radio', 'Deliver the testimony on a separate channel.'),
  ],
  'The chief names the person who can override Pump Six. It is the driver whose signature opened the route.',
)
lead(
  'freight',
  'Night freight',
  'gauri',
  'gym',
  'evac',
  'Damle’s people are at the docks. My coach is missing. I need your hands.',
  'Tell me where.',
  'By the crane. Keep them away from the wheel.',
  [
    ride('dock', 'Get Gauri to Sewri.'),
    fight('dock', 'Defend the valve wheel.', 6),
    walk('dock', 'Collect the red safety key on foot.'),
    step('mill', 'Secure the key in the dry bay.'),
  ],
  'The safety key has two teeth. Someone has filed one down. Meena will have to hold it in place by hand.',
)
lead(
  'price',
  'Dry shoes',
  'damle',
  'hotel',
  'voice freight encore',
  'I used to drive that bus. I remember lifting a woman out through a window. I built one safe road. Would you have built none?',
  'You flooded the people who couldn’t buy a ticket.',
  'Then take the pass. Choose who gets through when it’s your hand on the switch.',
  [
    ride('drive', 'Drive Damle past the flood line.'),
    step('beach2', 'Stop at the public shelter.'),
    decide(
      'courts',
      'The company offers the override in exchange for the tape.',
      ['Keep the tape. Open the wheel manually.', 'manual'],
      ['Take the override. Give up the original.', 'override'],
    ),
  ],
  'Damle leaves his clean shoes on the pavement and walks downhill to his old depot.',
)
lead(
  'belay',
  'Hold the line',
  'meher',
  'mill',
  'price',
  'Thirty drivers, thirty lengths of cloth. If a light goes out, hold the next strip until you feel it move.',
  'You’re stitching the whole street together.',
  'My last order for Sagar Transit. The invoice is going to be enormous.',
  [
    step('rang', 'Collect the last safety line.'),
    turn('garage', 'Pick up a hand crank.', 'generator', 'club', 'Collect Saffron’s generator.'),
    step('dock', 'Tie the first line at the pump room.'),
    step('stand', 'Mark the route for the last convoy.'),
  ],
  'The yellow strips go up one by one. From the flyover they look like stitches in a sleeve.',
)
lead(
  'tide',
  'Eight minutes late',
  'meena',
  'stand',
  'belay',
  'Eight minutes used to be enough to make an entire bus disappear. Let’s see how many we can bring home.',
  'I’ll keep the radio open.',
  'Count them out loud, Veer.',
  [
    race('sea', 'Launch the last convoy from Bandra.'),
    race('span', 'Hold the line through the towers.'),
    race('worli', 'Pass the open Worli shelter.'),
    race('mill', 'Reach the mill before the private convoy.'),
    race('dock', 'Beat the release to Sewri.'),
  ],
  'Twenty-three headlights. Behind them, a red bus with a blank destination board. Meena is at the wheel.',
  { auto: true },
)
lead(
  'sluice',
  'The red wheel',
  'asha',
  'dock',
  'tide',
  'My sister’s hand is on the key. If she lets go, the gate drops back.',
  'The needle’s moving the wrong way.',
  'Cut the second motor. I’ll take her place.',
  [
    turn(
      'mill',
      'Cut power manually at the mill.',
      'override',
      'office',
      'Use Damle’s override at the tower.',
    ),
    turn(
      'garage',
      'Collect the emergency crank.',
      'mechanics',
      'depot',
      'Collect the mechanics and their insulated tools.',
    ),
    fight('dock', 'Hold the entrance until the sisters are clear.', 7),
    install('dock', 'Reverse the pump and lock the wheel.'),
  ],
  'The needle stops. For a moment nothing moves. Then an empty plastic cup starts drifting towards the sea.',
)
lead(
  'end',
  'First bus out',
  'asha',
  'dock',
  'sluice',
  'Control to Basanti. You’re off duty. Where are you going?',
  'Somebody has to pick up the people who worked through the rain.',
  'Then I’ll ride with you. Leave the radio on.',
  [
    ride('terminal', 'Collect the first commuters at CSMT.'),
    decide(
      'radio',
      'Who should run Night Service after the inquiry?',
      ['Give the licence to the drivers’ cooperative', 'cooperative'],
      ['Keep the line free through the public station', 'openline'],
    ),
    step('station', 'Park Basanti at Bandra Station for the first morning fare.'),
  ],
  'The meter clicks. A conductor leaves two cups of tea on the dashboard. Meena rings the bell twice.',
  { auto: true, final: true },
)
// A parallel story intersects the main investigation twice. Preserve the
// existing IDs and payouts so 0.3 autosaves can pick up the new thread.

lead(
  'meterdown',
  'No return address',
  'sunita',
  'flowers',
  'gate',
  'Bunty said you know how to take a fare without putting the address on the radio.',
  'I can switch it off. Where to?',
  'My aunt is waiting at the market. My husband hit me again. I already have a bag there.',
  [
    ride('dadar', 'Pick up Sunita’s bag from her aunt at the market.'),
    walk('khau', 'Leave Basanti and meet the night canteen steward by the counter.'),
    step('room', 'Take Sunita to her old theatre. Use the staff entrance.'),
  ],
  'The steward changes the door code. Sunita has a room, her own account and a paid shift. There is one strange name on tonight’s call sheet.',
  { chapter: 'Second billing', respect: 25 },
)
lead(
  'receipt',
  'A duplicate in pink',
  'sunita',
  'room',
  'meterdown',
  'I used to do the books here. Look. Two dozen bus tickets, billed as dancers. The dressing room holds six.',
  'Could the manager have hired a second company?',
  'I asked. He paid the same six women three times and somebody pocketed the fourth fee.',
  [
    ride('bar', 'Ask the Blue Door staff where they kept their shift slips.'),
    photo('cinema', 'Document the original theatre register.'),
    walk('press', 'Give the two carbon copies to the night editor.'),
  ],
  'The booking agent signed with Damle’s office stamp. The receipts give Veer a way into the dry lane.',
  { chapter: 'Second billing' },
)
lead(
  'fitting',
  'A slit for the stairs',
  'sunita',
  'rang',
  'keys receipt',
  'Tanya wants me on the mic at the Monsoon Room. I told her a stage manager belongs in the wings.',
  'And what did you tell Meher?',
  'Wine red, bare shoulders and a slit so I can run up the stairs. I said yes before I could talk myself out of it.',
  [
    ride('mall', 'Collect Meher’s bolts of red silk at Phoenix Market.'),
    walk('salon', 'Walk Sunita to her appointment with the stylist.'),
    step('rang', 'Return to Rangrez for the final fitting.'),
  ],
  'Meher stitches a pocket into the lining for the keys to Sunita’s first rented flat. She keeps the old teal kurta for work.',
  { chapter: 'Second billing', look: 'sunita', respect: 60 },
)
lead(
  'house',
  'House lights',
  'sunita',
  'room',
  'fitting',
  'My husband came for my wages. The staff kept him outside. But the sound desk is gone.',
  'The one with the recorder on it?',
  'He sold it to pay off a loan. Roxy saw the serial number on a crate at the docks.',
  [
    ride('garage', 'Pick up the technician’s invoice at Roxy’s.'),
    walk('dock', 'Get out and identify the consignment by its shipping label.'),
    fight('mill', 'Defend the sound crew against the broker’s enforcer.', 4),
    install('room', 'Reconnect the sound desk before the doors open.'),
  ],
  'The recorder is still running. It has Damle offering cash to the booker in return for the false head count.',
  { chapter: 'Second billing' },
)
lead(
  'aircheck',
  'Permission to speak',
  'sunita',
  'radio',
  'house',
  'The tape would put the booker in court. It would also put six women’s real names on the radio.',
  'How much of it have they heard?',
  'Every word. They want the names kept off air. We can redact it, or file the original under seal.',
  [
    ride('press', 'Get a witnessed transcript of the cash offer.'),
    decide(
      'courts',
      'How will the six witnesses be protected?',
      ['Give the station a cut with the names removed', 'redacted'],
      ['File the uncut recording under seal', 'courtfile'],
    ),
    turn(
      'courts',
      'Hand over the sealed master to the clerk.',
      'redacted',
      'radio',
      'Take the anonymous edit to the producer.',
    ),
  ],
  'The crew signs the release together. For the first time the booker cannot decide who gets a credit.',
  { chapter: 'Second billing' },
)
lead(
  'encore',
  'The woman on the bill',
  'sunita',
  'club',
  'aircheck',
  'I filed for separation today. I thought I would cry on the train. I spent the entire ride writing jokes.',
  'Do any of them involve a certain auto driver?',
  'All of them. Come on. You’re taking the long way. I need a rehearsal.',
  [
    ride('beach2', 'Take Sunita to the promenade for a last run through the opening.'),
    turn(
      'courts',
      'Collect the stamped hearing order.',
      'redacted',
      'radio',
      'Collect the first listener statements from the studio.',
    ),
    step('room', 'Bring Sunita to the Monsoon Room for her first show.'),
    walk('room', 'Park and join the crew by the stage door.'),
  ],
  'The house sells out. Sunita buys into the cabaret with the other performers. The sound desk is open for investment.',
  { chapter: 'Second billing', respect: 90 },
)
// Put the parallel leads ahead of their dependent missions in the journal.
for (const [i, before] of ['keys', 'keys', 'price', 'price', 'price', 'price'].entries()) {
  const m = list.splice(
    list.findIndex((a) => a.id === ['meterdown', 'receipt', 'fitting', 'house', 'aircheck', 'encore'][i]),
    1,
  )[0]
  list.splice(
    list.findIndex((a) => a.id === before),
    0,
    m,
  )
}
// Give the old engagement a consequence when the witness turns out to be Kiara.
list
  .find((m) => m.id === 'negative')
  .scene.splice(1, 0, [
    'veer',
    'I knew that voice. Last time I heard it, Kiara was slipping my ring back into its box.',
  ])
// The contract chain can be joined from a save already partway through the case.
const find = (id) => list.find((m) => m.id === id)
const insert = (before, m) => list.splice(list.indexOf(find(before)), 0, m)
find('thread').scene.unshift(say('meher', 0))
find('chai').scene.unshift(say('bunty', 0))
find('axle').scene.unshift(say('roxy', 0))
find('axle').scene.push(say('roxy', 1))
find('inkline').scene.unshift(say('meher', 1))
for (const [id, who] of [
  ['rings', 'gauri'],
  ['hiss', 'ananya'],
  ['cover', 'tanya'],
]) {
  const text = {
    gauri: 'A sponsor asked me to lighten my skin for a poster. I sent them a photo of my medal instead.',
    ananya: 'I can speak to a million people in the dark. The stage lights still get to me.',
    tanya: 'Being his sister gets me on every list. It also means people keep asking for favours.',
  }
  find(id).scene.unshift([who, text[who]])
}
const filed = (p, t, test, ...labels) => step(p, t, { test, labels, action: labels[0] })
insert('rings', {
  id: 'counter',
  title: 'Two stools and a kettle',
  who: 'bunty',
  from: 'tea',
  need: ['chai'],
  pay: 1150,
  chapter: 'Salvi Motors',
  scene: [say('bunty', 1), say('veer', 2), say('bunty', 2)],
  pitch: lines.bunty[1],
  steps: [
    filed(
      'tea',
      'Serve the drivers. Ask who needs a night shift.',
      'Pour',
      'Fill the steel kettle',
      'Serve the depot porter',
      'Ask the first driver',
      'Recruit the night driver',
    ),
    decide(
      'tea',
      'Who takes the first cut of every paid job?',
      ['Pay the drivers first · +8 rep and cheaper workshop repairs', 'fairpay'],
      ['Keep a commission · +10% on jobs', 'commission'],
    ),
    filed(
      'stand',
      'Sign the stand register at Mahim.',
      'Collect',
      'Take the ledger',
      'Meet the union rep',
      'Stamp Salvi Motors',
    ),
  ],
  closing:
    'Bunty opens Baba’s register. The first entry is a single rupee. To bid against Rohan, own one business, hold ₹15,000 and earn 50 rep by day 30. File on the map.',
})
insert('inkline', {
  id: 'duplicate',
  title: 'One bus, two bills',
  who: 'asha',
  from: 'office',
  need: ['gate', 'counter'],
  pay: 2650,
  chapter: 'The wedding contract',
  scene: [say('asha', 1), say('veer', 3), say('asha', 2)],
  pitch: lines.asha[1],
  steps: [
    filed(
      'office',
      'Photograph the emergency invoice at Khurana Tower.',
      'Focus',
      'Unpack the camera',
      'Frame bus 27’s invoice',
    ),
    filed(
      'hotel',
      'Find the matching booking at Hotel Samudra.',
      'Collect',
      'Pick up the guest list',
      'Ask the night clerk',
      'Compare the bus numbers',
    ),
    decide(
      'hotel',
      'Both invoices say bus 27. Who gets a copy first?',
      ['Send it to Meher’s driver network', 'drivers'],
      ['Give the press an exclusive', 'reporter'],
    ),
  ],
  closing:
    'The city paid to move families. Rohan rented the same buses for his wedding. The relief records show every family arrived, even the ones still missing.',
})
insert('keys', {
  id: 'truth',
  title: 'The cheap ring',
  who: 'kiara',
  from: 'jetty',
  need: ['negative', 'duplicate'],
  pay: 3200,
  chapter: 'The wedding contract',
  scene: [say('kiara', 0), say('veer', 4), say('kiara', 1)],
  pitch: lines.kiara[0],
  steps: [
    filed(
      'jetty',
      'Record the audio left on Kiara’s location tape.',
      'Listen',
      'Set up the recorder',
      'Isolate the depot call',
    ),
    decide(
      'jetty',
      'The tape clears Meena. Kiara asks if she can call you again.',
      ['Hear her out · trust +12', 'forgive'],
      ['Keep it professional · press fee ₹2,000', 'distance'],
    ),
    filed(
      'cinema',
      'Project the uncut reel at Regal.',
      'Fit',
      'Open the projection case',
      'Splice the depot shot',
      'Run the original reel',
    ),
  ],
  closing:
    'An empty bus pulls up behind the extras. Meena was still at the flooded gate when the advert was filmed. Kiara agrees to testify.',
})
find('keys').need.push('truth')
insert('end', {
  id: 'invitation',
  title: 'Keep the change',
  who: 'kiara',
  from: 'hotel',
  need: ['sluice', 'truth'],
  pay: 6800,
  chapter: 'The wedding night',
  scene: [say('kiara', 2), say('veer', 5), say('kiara', 3)],
  pitch: lines.kiara[2],
  steps: [
    filed(
      'hotel',
      'Walk into the press room. Wire the microphone to the ballroom speakers.',
      'Beat',
      'Unpack the microphone',
      'Patch the ballroom feed',
      'Start the conference',
    ),
    decide(
      'hotel',
      'Rohan offers a settlement. You have both invoices and a room full of cameras.',
      ['Expose Rohan on the ballroom screen · +15 rep', 'expose'],
      ['Hold the screening until the drivers are paid · ₹6,000', 'settle'],
    ),
    filed(
      'hotel',
      'Sign the dispatch book and return the valet badge.',
      'Collect',
      'Pick up the register',
      'Meet the head driver',
      'Sign the first shift',
    ),
  ],
  closing:
    'A line of black and yellow cabs stretches to the gate. Rohan has to walk past every driver he tried to replace.',
})
find('end').need.push('invitation')
export const story = list
export function resolveLead(m, s) {
  if (!m.steps.some((step) => step.branch)) return m
  return {
    ...m,
    steps: m.steps.map((step) =>
      step.branch && s.flags.includes(step.branch.flag)
        ? { ...step, p: step.branch.p, t: step.branch.t }
        : step,
    ),
  }
}
export function ending(s) {
  const flag = (k) => s.flags.includes(k)
  return [
    bill(s),
    flag('cooperative')
      ? 'Meena becomes the first elected route captain. Each driver gets one vote.'
      : 'Asha gives the radio desk to the commuters. Anyone with a receiver can call a ride.',
    flag('manual')
      ? 'The full tape reaches the inquiry. Damle surrenders the contract.'
      : 'The override saves the pump crew. With the original tape gone, Damle contests the inquiry.',
    flag('public')
      ? 'Asha loses her old badge. Gauri pins it to the shelter door.'
      : 'The police clear Veer’s name when the two arrival records are read aloud.',
    flag('workers')
      ? 'The night staff buy the first relief bus together.'
      : 'The generator keeps the shelter lit through the next monsoon.',
    flag('redacted')
      ? 'Six women hear their evidence on air. The Monsoon Room becomes a night stop.'
      : flag('courtfile')
        ? 'The judge opens the sealed file. Sunita installs a free night bus bell by the stage.'
        : '',
    flag('credit')
      ? 'Kiara names every extra in the closing credits.'
      : 'The anonymous reel plays free outside the station.',
  ].join(' ')
}

// Scenes that play on location after the objective. The reward and the next
// available leads are saved before rolling, so skipping cannot double-pay.
export function aftermath(m, s) {
  const has = (k) => s.flags.includes(k)
  const scenes = {
    counter: ['bunty', [say('bunty', 3)]],
    invitation: ['kiara', [say('kiara', 4), say('veer', 6)]],
    meterdown: [
      'sunita',
      [
        ['sunita', 'You can start the meter again now.'],
        ['veer', 'It was off before you got in.'],
        ['sunita', 'I know. I’m hiring you for tomorrow. I want a receipt.'],
      ],
    ],
    fitting: [
      'sunita',
      [
        ['sunita', 'Why are you staring?'],
        ['veer', 'I didn’t know you could whistle like that.'],
        ['sunita', 'Seven years getting dancers off a stage. You learn.'],
      ],
    ],
    encore: [
      'sunita',
      [
        [
          'sunita',
          has('redacted')
            ? 'The phones didn’t stop ringing after the broadcast.'
            : 'The court sent a summons to the booking agent.',
        ],
        ['veer', 'They want you back out there.'],
        ['sunita', 'Good. I’ve only done the clean half of the set.'],
      ],
    ],
    rain: [
      'asha',
      [
        ['asha', 'Ek minute. Count the yellow coats again.'],
        ['veer', 'Twenty-two. The driver went back down the ramp.'],
        ['asha', 'That driver is my sister. Meena, can you hear me?'],
        ['veer', 'The radio’s here on the ground. There’s a name sewn into the strap. Rangrez.'],
        ['asha', 'Find Meher in Bandra. I’ll keep calling.'],
        say('asha', 0),
      ],
    ],
    thread: [
      'meher',
      [
        ['meher', 'Give me your hand. Trace this row with your thumb.'],
        ['veer', 'Three dots. A gap. Two more.'],
        [
          'meher',
          'My brother took this route to school. Number thirty-two. They closed it before you were born.',
        ],
        ['veer', 'Then why is there fresh rain in the fold?'],
      ],
    ],
    gate: [
      'asha',
      [
        ['asha', 'That empty room has been drawing a hundred and twenty meal coupons a night.'],
        ['veer', 'Someone must be collecting them.'],
        ['asha', 'A private coach. Blue stripe on the tyres. Get Roxy to check the paint.'],
      ],
    ],
    inkline: [
      'meher',
      [
        ['veer', 'You left the hem outside.'],
        ['meher', 'So a headlight catches it in the dark. Try it.'],
        ['veer', 'Meher Qureshi. You stitched your own name in there.'],
        ['meher', 'Haan. If it saves someone, I want them to know where to come for another.'],
      ],
    ],
    keys: [
      'damle',
      [
        [
          'damle',
          has('decoy')
            ? 'Funny. I remember this bend going left.'
            : 'Count it. Your father never counted what I gave him.',
        ],
        ['veer', 'He drew it on the way to a hospital. His arrows go uphill. Yours come down.'],
        ['damle', 'Look at the sea wall when the tide goes out. Then tell me who paid for that road.'],
      ],
    ],
    low: [
      'asha',
      [
        ['asha', 'I have a voice on channel six. She’s asking what I put in her tiffin.'],
        ['veer', 'Is that some sort of code?'],
        ['asha', 'No. We had a fight on Monday. I didn’t pack one.'],
        ['veer', 'Asha. Tell her you’ll bring it to the docks.'],
      ],
    ],
    switch: [
      'asha',
      [
        ['asha', 'Listen. There’s a click every eight minutes.'],
        ['veer', 'Same as the arrival slip.'],
        ['asha', 'The gate closes when the pump starts. My badge tells it the yard is empty.'],
        ['veer', 'So the people on that bus were never supposed to arrive.'],
      ],
    ],
    split: [
      'meena',
      [
        ['meena', 'Eleven lights. I sent out twenty-three.'],
        ['veer', 'I didn’t tell anyone which turn we were taking.'],
        ['meena', 'Say that again.'],
        ['veer', 'I didn’t tell anyone.'],
        ['meena', 'I just heard you twice. Switch off the radio.'],
      ],
    ],
    price: [
      'damle',
      [
        [
          'damle',
          has('manual')
            ? 'Keep your tape. Let’s see it turn a wheel.'
            : 'Use the override once. After that it’s a piece of brass.',
        ],
        ['veer', 'You know the road back to the depot?'],
        ['damle', 'I walked it for fifteen years.'],
        ['veer', 'Then walk it with the rest of us.'],
      ],
    ],
    sluice: [
      'meena',
      [
        ['veer', 'The wheel’s stuck. Meena, let go of the key.'],
        ['meena', 'Look at the water. That paper cup. Which way is it going?'],
        ['veer', 'Out. It’s going out.'],
        ['meena', 'Bas. Now you can tell my sister I’m here.'],
      ],
    ],
    end: [
      'meena',
      [
        ['meena', 'Bandra station. Everybody out. Except you, meter saab.'],
        ['veer', 'I owe you for the tea. Let me find a rupee.'],
        [
          'meena',
          has('cooperative')
            ? 'Keep it. First vote of the cooperative. Tea is on the house.'
            : 'Keep it. Someone just paid for the next ten cups on air.',
        ],
        ['veer', 'How many people got home?'],
        ['meena', 'Ask them yourself. There’s a queue round the corner.'],
        ['veer', 'Control, this is Basanti. Ready for the next call.'],
        ['meena', 'Give me the keys, Veer. Aaj main chalaungi. You sit in the back.'],
        [
          'veer',
          'That rupee’s still in the meter. My first passenger paid the fare for everyone behind her.',
        ],
      ],
    ],
  }
  const pair = scenes[m.id]
  if (!pair) return
  return {
    title: m.final ? 'Bandra Station · First light' : m.title,
    who: pair[0],
    scene: pair[1],
    set: m.final ? 'morning' : m.id === 'rain' ? 'shelter' : null,
  }
}
