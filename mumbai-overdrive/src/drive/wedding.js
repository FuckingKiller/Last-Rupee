// Story state is derived from persistent mission IDs. Old save slots keep their progress.
export const lines = {
  veer: [
    'Thirty days to the wedding. He said I could park the cars, if I bought a uniform.',
    'I wanted my name on every car that pulled up to that hotel.',
    'One kettle, two stools. Where am I supposed to put a fleet?',
    'So Rohan gets paid for the rescue, then hires out the very same buses?',
    'I had a whole speech ready. Four years together, and you let him do that.',
    'Tell him to come down to the rank. This time I’ll set the fare.',
    'I kept that coin to throw it back at him. Funny thing. I’d rather keep it.',
  ],
  asha: [
    'I’m Asha. Night dispatch. I can pay you for the run, but I need you to find my sister.',
    'Dispatch just got a booking for a wedding. Look at the bus numbers.',
    'Exactly. The hotel has the second invoice. Get me both copies before they shut the desk.',
  ],
  bunty: [
    'Arre, it’s me, Bunty. You still owe me for the tea at your father’s funeral.',
    'Your dad ran a whole taxi stand from this counter. Put your name on it.',
    'Right there. The night drivers come here to eat. Give them a reason to work for you.',
    'Pay a driver what you promised, and she’ll bring the next one. That’s how he did it.',
  ],
  kiara: [
    'I told Rohan you’d take the money. That was easier than telling him I’d lied to you.',
    'I know. I wanted the film deal. Now my face is on the side of a bus that never came.',
    'I called off the wedding, Veer. They’ve turned the reception into a press conference.',
    'The hotel is full of cameras. You can have your moment. What will you do with it?',
    'I left your ring at the desk. Pick it up when you’re ready.',
  ],
  meher: [
    'You’re the driver? I’m Meher. I close at nine, but Asha said you found my label.',
    'Ma wants me behind the curtain. I want to walk out there wearing something I made.',
    'If you’re sitting in the front row, put that phone away. I want to see your face.',
  ],
  roxy: [
    'Roxy. Mechanic, on a good day. On a bad day, I make grown men race me in an auto.',
    'No shortcuts. Win in Basanti first, and I’ll clear a bench for the nitro kit.',
    'I kept the old meter. First time you asked me out, you left it running.',
  ],
}
export const say = (who, index) => [who, lines[who][index]]
export const traders = ['tea', 'dadar', 'bar', 'club', 'dock', 'room', 'cinema']
export function tender(s) {
  const shops = s.owned.filter((id) => traders.includes(id))
  const ready = shops.length > 0 && s.cash >= 15000 && s.rep >= 50
  const bid = s.fleetDay
  const closed = s.day > 30 || s.done.includes('invitation')
  return {
    shops,
    bid,
    closed,
    can: !closed && !bid && ready,
    status: bid
      ? 'Salvi Motors · filed on day ' + bid
      : closed
        ? 'Bids closed · independent driver'
        : 'Bid by day 30 · ' + (31 - s.day) + ' days left',
  }
}
export function recap(s) {
  const has = (id) => s.done.includes(id)
  if (has('invitation'))
    return has('end')
      ? 'You settled the account at Samudra. The city stays open for jobs, investments and the people you met.'
      : 'The wedding account is settled. Asha is waiting at Sewri for the first public run. Decide who keeps the radio.'
  if (has('sluice'))
    return 'The pumps are safe. The hotel is waiting. Finish your bid before you walk in. The press will only see what you choose to show them.'
  if (has('price'))
    return 'The pumps are about to fail. Get the drivers through on the route your father left you, then take the evidence to the hotel.'
  if (has('keys'))
    return 'Damle wants Baba’s fare card. It shows a free road through the flood. If you can prove it works, his private route is worthless.'
  if (has('duplicate'))
    return 'Rohan hired the same buses the city paid to shelter people. Damle falsified the arrivals. Find the witnesses, then get Baba’s route back.'
  if (has('gate'))
    return 'The shelter reader accepts one badge twice. Match the depot log to the hotel invoice before anyone shreds it.'
  if (has('thread') || has('chai') || has('relay'))
    return 'One bus is missing. Check the extra raincoat, the depot clock and the radio appeal. Bunty can help you start a rival firm at the tea counter.'
  if (has('rain'))
    return 'Asha paid you for the rescue. Her sister Meena went back for one last passenger. Follow the label to Meher, the driver trail to Bunty or the radio call to Asha.'
  return 'Kiara chose Rohan. He tipped you ₹1 and offered you valet work at their wedding. Follow bus 27 to earn your first fare and keep the passengers alive.'
}
export function bill(s) {
  const fleet = s.fleetDay
  const ink = s.flags.includes('expose')
  const stable = s.flags.includes('fairpay')
  if (!s.done.includes('invitation')) return ''
  return (
    (fleet
      ? 'Salvi Motors wins the hotel account. ' +
        (stable
          ? 'The drivers put their share towards a second night shift.'
          : 'Your name goes up on every hired cab.')
      : 'The hotel hires the stand directly. You keep Basanti and the drivers keep your number.') +
    (ink
      ? ' Rohan sees both invoices on the ballroom screen. The cameras keep rolling.'
      : ' The workers get the settlement before the photographers get a story.') +
    (s.flags.includes('forgive')
      ? ' Kiara returns the ring in person.'
      : ' The ring arrives by registered post.')
  )
}
export const choices = {
  meher: [
    'A buyer wants her designs under his label. Meher turns to you.',
    'Back her first independent show',
    'Book the buyer’s runway slot',
    'Her signature is stitched into the lining.',
    'The store window carries her first collection.',
  ],
  ananya: [
    'The station wants her first live set. Who gets to hear the rehearsal?',
    'Close the room for her',
    'Invite a producer she picked',
    'You heard the song before the city did.',
    'The producer books her first live set.',
  ],
  gauri: [
    'A sponsor offers one photograph after the bout.',
    'Take a team portrait with her class',
    'Put her on the cover alone',
    'Her students put the team photo above the ropes.',
    'The gym signs its first individual sponsor.',
  ],
  roxy: [
    'An old kart is ready for its next driver.',
    'Give it to the apprentices',
    'Enter it under the garage name',
    'The apprentices call you when it wins.',
    'A sponsor paints the workshop shutters.',
  ],
  tanya: [
    'The staff ask who should speak at the reopening.',
    'Give the floor to the staff',
    'Let Tanya announce the new club',
    'The night crew save you two seats.',
    'Tanya gets her own name on the licence.',
  ],
  kiara: [
    'A reporter offers a final question. She looks at you.',
    'Leave by the side door together',
    'Stand beside her for the interview',
    'You share a ferry home, out of sight.',
    'The film crew ask her to represent them.',
  ],
}
export function confidence(s, id) {
  const v = s.styles[id] || {}
  return Math.min(
    100,
    (s.dates[id] || 0) * 18 +
      (v.outfit ? 12 : 0) +
      (v.hair ? 9 : 0) +
      (v.ink || v.pierce ? 8 : 0) +
      (s.flags.includes('close-' + id) ? 12 : s.flags.includes('stage-' + id) ? 17 : 0),
  )
}
export function affinity(s, id) {
  const fees = { tanya: 12500, kiara: 20000, roxy: 4500 }
  const amount = fees[id] || 0
  const reason =
    id === 'kiara' && !s.done.includes('truth')
      ? 'Meet Kiara at Apollo Bunder to settle the past.'
      : (s.dates[id] || 0) === 0 && s.cash < amount
        ? 'Build a cash reserve of ₹' +
          amount.toLocaleString('en-IN') +
          ' before the first invitation. You keep it.'
        : ''
  return reason
}
export function styleResult(s, id) {
  const pair = choices[id]
  if (!pair) return ''
  return s.flags.includes('close-' + id) ? pair[3] : s.flags.includes('stage-' + id) ? pair[4] : ''
}
export const background = {
  meher:
    'Rangrez tailor · Asha traced Meena’s radio strap here. Meher sews for every driver but has never sold a garment under her own name.',
  asha: 'Night dispatcher · Meena is her sister. Asha sent bus 27 into the storm. The false arrival slip could cost her job.',
  bunty:
    'Veer’s oldest friend · His tea counter was Baba’s first taxi office. The night drivers still report here.',
  gauri:
    'Boxing coach · Her gym was a public shelter. The beds disappeared before the rain. She will test you before she names the guards.',
  ananya:
    'Radio host · Asha’s appeal was recorded in her studio. She can fill the airwaves but has never sung to a live crowd.',
  roxy: 'Bandra mechanic · Her scales can prove whether a bus carried passengers. To earn her trust, race your own auto first.',
  tanya:
    'Rohan’s sister · She runs Saffron. The club took money for emergency beds. She wants the wages her brother withheld.',
  kiara:
    'Actor · Your ex and the face of the Blue Route campaign. Her film crew was at the depot on the night the bus vanished.',
  sunita:
    'Stage manager · She needs a safe way out of her marriage. The theatre books hold another copy of the passenger list.',
  damle: 'Head of Sagar Transit · He worked with Baba before he began charging people to escape floods.',
  meena:
    'Bus 27 driver · She went back for a passenger after the evacuation. Her signature has been turning up all over the city.',
}
