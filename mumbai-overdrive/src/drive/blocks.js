import { places as P, buildings, gap, district } from './world'

// Landmark parcels double as physics volumes. Keep the pavement and race gates clear.
// The facade of each building faces its playable arrival point.
export const landmarks = {
  terminal: [
    'Chhatrapati Shivaji Maharaj Terminus',
    'Railway Gothic',
    'A stone dome above pointed windows, pinnacles and a great clock.',
  ],
  jetty: [
    'Taj Mahal Palace',
    'Apollo Bunder',
    'Look across the forecourt for the red dome and the basalt arch at the harbour.',
  ],
  marina: ['Haji Ali', 'Worli Bay', 'Follow the white minaret above the shore road.'],
  courts: ['Rajabai Clock Tower', 'Oval Maidan', 'A tiered clock tower marks the Fort skyline.'],
  bazaar: ['Crawford Market', 'Market hall', 'Clock gable, brick courses and a covered trading floor.'],
  station: ['Bandra Station', 'Suburban railway', 'Timber trusses and red tile roofs by the taxi rank.'],
  drive: [
    'Queen’s Necklace',
    'Marine Drive',
    'Rounded balconies, horizontal bands and a line of lights along Back Bay.',
  ],
  cinema: ['Regal Cinema', 'Colaba', 'An Art Deco marquee above the ticket windows.'],
  flowers: ['Dadar Flower Market', 'Dadar', 'Stacks of flowers under the striped trading awning.'],
  mill: ['Shakti Mills', 'Mahalaxmi', 'A brick chimney rises above the old spinning shed.'],
  dock: ['Sewri Docks', 'Harbour', 'Track the yellow cranes above rows of steel containers.'],
  office: ['Khurana Tower', 'Bandra Kurla Complex', 'A stepped glass headquarters with a gold spine.'],
  hotel: ['Hotel Samudra', 'Nariman Point', 'Veer’s story starts at the canopied entrance beside the water.'],
  worli: ['Worli Sea Face', 'Worli', 'Twin residential towers above the coastal road.'],
  rang: ['Rangrez Tailors', 'Bandra', 'The turquoise shop below a timber gallery.'],
  home: ['Salvi Chawl', 'Bandra', 'The drying lines above Hill Road mark the way home.'],
  garage: ['Roxy Motor Works', 'Bandra', 'Look for the checkerboard and the red roll-up doors.'],
}
const quarter = {
  Andheri: [
    'Lotus',
    'Lokhand',
    'Westside',
    'Spotlight',
    'Take Two',
    'Silver Screen',
    'Stage 8',
    'Showcase',
    'Frame',
    'Panorama',
  ],
  Juhu: ['Shell', 'Sea View', 'Island', 'Breeze', 'Palm', 'Blue Bay', 'Riviera', 'Kite', 'Surf', 'Coconut'],
  Bandra: ['Chapel', 'Hill Road', 'Veronica', 'Pali', 'Bandra', 'Olive', 'Rose', 'West End', 'Hazel', 'Link'],
  Dadar: ['Tilak', 'Prakash', 'Savita', 'Dadar', 'Pritam', 'Patkar', 'Shivaji', 'Gokul', 'Plaza', 'Sharda'],
  Fort: ['Horniman', 'Flora', 'Arcade', 'Hind', 'Empire', 'Bombay', 'Crown', 'Lion', 'Fountain', 'Mint'],
  BKC: ['Axis', 'Kuber', 'Keystone', 'Northstar', 'Atlas', 'Vertex', 'Vista', 'Capital', 'Vantage', 'Union'],
  'Marine Drive': [
    'Ocean',
    'Sea Green',
    'Sunset',
    'Marine',
    'Atlantic',
    'Soona',
    'Moonlight',
    'Sea Wind',
    'Sunshine',
    'Zaveri',
  ],
  Colaba: [
    'Navy',
    'Apollo',
    'Causeway',
    'Old Port',
    'Regal',
    'Harbour',
    'Admiral',
    'Anchor',
    'Strand',
    'Radio',
  ],
}
const regular = [
  'Pharmacy',
  'Books',
  'Dry Fruits',
  'Bakers',
  'Laundry',
  'Stores',
  'Kitchen',
  'Optics',
  'Florist',
  'Cycles',
  'Studio',
  'Tailors',
  'Sweets',
  'Café',
  'Footwear',
  'Gifts',
  'Tyres',
  'Print',
  'Travels',
  'Tools',
  'Fabrics',
  'Dairy',
  'Hardware',
  'News',
  'Watch Co.',
  'Lights',
  'Bakery',
  'Music',
  'Barber',
  'Spices',
  'Stationery',
  'Medical',
]
const mercantile = [
  'Textiles',
  'Imports',
  'Credit',
  'Capital',
  'Exports',
  'Securities',
  'Hotels',
  'Design',
  'Estates',
  'Trust',
  'Finance',
  'Logistics',
  'Exchange',
  'Partners',
  'Shipping',
  'Associates',
  'Advisory',
  'House',
  'Investments',
  'Consulting',
]
const families = [
  'Naik',
  'Parekh',
  'D’Souza',
  'Khan',
  'Roy',
  'Joshi',
  'Shah',
  'Wagle',
  'Singh',
  'Doshi',
  'Fernandes',
  'Shetty',
  'Patel',
  'Rao',
  'Kapoor',
  'Kamat',
  'Seth',
  'Naidu',
  'Kulkarni',
  'Mistry',
  'Gomes',
  'Chavan',
  'Pawar',
  'Merchant',
]
const byArea = new Map()
export const monuments = {}
for (const [id, [name]] of Object.entries(landmarks)) {
  const p = P[id]
  const b = buildings
    .filter((x) => !x.site && x.w >= 10 && x.d >= 10)
    .reduce((a, b) => (gap(a, p) < gap(b, p) ? a : b))
  const h = Math.round(Math.atan2(p.x - b.x, p.z - b.z) / (Math.PI / 2)) * (Math.PI / 2)
  b.site = id
  monuments[id] = {
    ...b,
    name,
    id,
    h,
    focus:
      {
        courts: 16,
        terminal: 11,
        jetty: 11,
        marina: 8,
        mill: 14,
        office: 24,
        worli: 35,
        dock: 10,
        station: 7,
        bazaar: 8,
        drive: 8,
        hotel: 13,
        home: 7,
        rang: 7,
      }[id] || 5,
  }
}
// Salt a district's directory by parcel coordinates, independent of traffic and save seed.
for (const b of buildings) {
  const d = district(b)
  b.area = d
  b.seed = Math.abs(Math.imul(Math.round(b.x * 93), 73856093) ^ Math.imul(Math.round(b.z * 57), 19349663))
  const r = b.seed
  b.kind = b.site
    ? 'site'
    : d === 'BKC' || b.h >= 35
      ? 'tower'
      : d === 'Marine Drive' || (d === 'Malabar Hill' && r % 2)
        ? 'deco'
        : (d === 'Fort' || d === 'Colaba') && r % 5
          ? 'heritage'
          : (d === 'Mazgaon' || d === 'Wadala' || d === 'Byculla') && r % 3
            ? 'shed'
            : ['Dharavi', 'Mahim', 'Dadar', 'Bandra', 'Girgaon'].includes(d) && r % 4
              ? 'chawl'
              : b.h <= 11
                ? 'villa'
                : 'flat'
  if (b.site || r % 5 > 1 || (b.kind === 'tower' && r % 7)) continue
  const idx = byArea.get(d) || 0
  byArea.set(d, idx + 1)
  const shop = d === 'BKC' ? mercantile : regular
  const names = quarter[d] || families
  const block = Math.floor(idx / names.length)
  const prefix = names[(idx * 7 + 1) % names.length]
  const suffix = shop[(idx * 9 + block + 5) % shop.length]
  b.sign =
    (quarter[d] ? '' : d + ' ') + prefix + ' ' + suffix + (block >= shop.length ? ' ' + (block + 1) : '')
}
