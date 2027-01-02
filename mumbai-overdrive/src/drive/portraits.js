// Optional location shoots. Save the recipe for the shot, never a screen grab or personal photo.
export const portraits = {
  meher: {
    at: 'station',
    title: 'Platform three',
    pose: 'shy',
    brief:
      'I used to change back into my uniform on platform three. Take me to Bandra. I’ll wear my own label all the way home.',
    private: 'I stitched the print inside your sun visor. Now I can see if you look up at red lights.',
    public:
      'Ma called from the platform. “Meher, there’s a queue at the shop. Bring two more measuring tapes.”',
  },
  gauri: {
    at: 'flowers',
    title: 'First purse',
    pose: 'guard',
    brief:
      'Dadar market paid for my first pair of gloves, one string of marigolds at a time. Come early. The aunties will still be there.',
    private:
      'You tucked a marigold behind my ear just as the shutter went. I’ve kept it pressed between my wraps.',
    public:
      'The flower sellers have put my poster above the stall. The girl who used to weigh the roses signed up at six this morning.',
  },
  ananya: {
    at: 'cinema',
    title: 'Interval',
    pose: 'wave',
    brief:
      'My first paying audience was the Regal queue. Two people stayed when the doors opened. Let’s take the picture under the sign.',
    private: 'There were three people who stayed. You were at the meter, humming the wrong tune.',
    public: 'The projectionist found our poster and asked for the song. Listen for it at the next interval.',
  },
  roxy: {
    at: 'garage',
    title: 'The blue shutter',
    pose: 'proud',
    brief:
      'Dad used to paint racing numbers on that shutter. I painted over his last one. I want to remember the day I put my own name up.',
    private: 'I left a space for your number. You’ll have to beat me again if you want to choose it.',
    public:
      'Two apprentices turned up holding our picture. I let them paint the first panel. It’s gloriously crooked.',
  },
  tanya: {
    at: 'drive',
    title: 'No surname',
    pose: 'hip',
    brief:
      'My first night out alone, I walked Marine Drive until the buses started again. Take a photo with the bay behind us. Just Tanya on the credit.',
    private: 'My family has albums of me in borrowed clothes. This is the first picture on my own desk.',
    public:
      'The club doorman recognised my face on your fleet. For once he opened the door without calling my brother.',
  },
  kiara: {
    at: 'jetty',
    title: 'Second take',
    pose: 'cross',
    brief:
      'I met you on a ferry. The papers put the hotel first. Take me to the jetty and let me choose the picture this time.',
    private: 'I wrote the date on the back. The day of the ferry, not the day we got the picture right.',
    public:
      'I signed the release myself. Rohan can keep the billboards. I liked seeing us on a little black and yellow auto.',
  },
}
export const photoAt = (g, id) =>
  !!(
    portraits[id] &&
    g.companion === id &&
    g.s.dates[id] &&
    g.near?.id === portraits[id].at &&
    !g.s.album?.[id] &&
    !g.multi &&
    !g.task &&
    !g.heat &&
    !g.practice
  )
export function keepPortrait(g, choice) {
  const shot = g.portrait
  if (
    g.panel !== 'portrait' ||
    !shot?.shoot ||
    !photoAt(g, shot.id) ||
    !['private', 'public'].includes(choice)
  )
    return false
  const { id, wide, angle } = shot,
    s = g.s
  s.album ??= {}
  s.album[id] = { id, wide, angle, choice, day: s.day, style: { ...s.styles[id] } }
  if (choice === 'private') s.xp[id] = Math.min(100, (s.xp[id] || 0) + 12)
  else s.rep += 4
  g.pass(0.5)
  g.portrait = { ...s.album[id] }
  g.save()
  g.notify()
  return true
}
