// Fixed dialogue for social scenes and walk-up shifts.
import { lines } from './wedding'
import { contacts, outings, memories, people, jobs, gig } from './campaign'
export const yes = {
  meher: 'I left a second key under the machine. Please don’t make me sew it into your pocket.',
  ananya: 'I should probably say yes off air first. Yes, Veer. And now I’m turning the mic back on.',
  roxy: 'I love you, but I’m keeping my own garage. You can have the other side of the bed.',
  gauri: 'I want us to be a team. Even on the days when neither of us wins.',
  tanya: 'I’ve spent years putting people on lists. Tonight I only want one name. Yours.',
  kiara: 'Let’s go somewhere nobody knows us. I want to introduce you as my partner, just once.',
}
export const inviteLine = 'Ready? Let’s try this together.'
export const merchandise = {
  mall: [
    ['Training set', 'kit', 'sports', 750, 1, 'We can finally train together at the Akhara.'],
    [
      'Evening collection',
      'kit',
      'evening',
      1300,
      2,
      'I’m ready for a night at Saffron. Save me the first dance.',
    ],
  ],
  beach: [['Beach set', 'kit', 'swim', 600, 1, 'Race you to the water.']],
  ink: [
    ['Fine-line tattoo', 'ink', 1, 900, 2, 'That design is my story. I’m glad I waited.'],
    ['Silver piercing', 'pierce', 1, 550, 2, 'I picked these out weeks ago. I wanted to be sure.'],
  ],
  salon: [
    ['New cut', 'hair', 1, 450, 1, 'I could get used to seeing this face in the mirror.'],
    ['Colour and finish', 'hair', 2, 800, 2, 'That red catches every light on the promenade.'],
  ],
  rang: [
    ['Everyday look', 'outfit', 1, 480, 1, 'Meher remembered the pockets. Always ask for pockets.'],
    ['Premiere outfit', 'outfit', 3, 1000, 3, 'I used to wait for the right occasion. I’ll make one.'],
  ],
}
export const sunitaLines = [
  'I can run this place with my eyes closed. I’d still rather have the lights on.',
  'You kept six women’s names off the news. Tonight their names go up on that board, by choice.',
  'The last show is for the night shift. If the buses can’t bring them in, could the autos?',
  'I put two seats aside for Meena and her sister. Right at the front.',
]
export function sideLines() {
  const sheet = {}
  for (const id of contacts)
    sheet[id] = [
      people[id][5],
      yes[id],
      ...outings[id].map((q) => q[2]),
      ...memories[id],
      inviteLine,
      ...Object.values(merchandise)
        .flat()
        .map((q) => q[5]),
    ]
  for (const id of ['meher', 'roxy']) sheet[id].push(lines[id][2])
  sheet.sunita = sunitaLines
  for (const [id] of jobs) {
    const j = gig(id, 0, 'tea')
    ;(sheet[j.who] ??= []).push(j.pitch)
  }
  return sheet
}

export const lastRide = {
  id: 'job-show',
  job: true,
  who: 'sunita',
  title: 'Last ride home',
  from: 'room',
  pay: 1400,
  pitch: sunitaLines[2],
  steps: [
    { p: 'terminal', board: true, t: 'Drop the performers at CSMT.' },
    { p: 'station', t: 'Take Sunita back to Bandra Station.' },
  ],
  closing: 'Sunita keeps the late set on the programme. The performers have a standing ride home.',
}
