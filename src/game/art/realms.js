// Every realm shares one look: dark cut-out shapes, a bright rim of light and a glowing blade. Only the palette, scenery and creatures change.
// mist: the pale air that lies over the ground behind the fighters, so that they stand out from it. Never the colour of who lives there.
// blade: [white-hot core, light, main colour, deep colour].
const REALMS = [
  { id: 'wood', mist: '#b9cfc9', name: 'Dawnwood', sky: ['#1e5340', '#44814c', '#8bb55f', '#abc76d'], sun: [.7, 132, 26, '#fff3a0', '250,240,130'], ground: '#112227', turf: '#2a4a32', body: '#0c2423', body2: '#1a4740', face: '#2f6455', rim: '#f4ffb4', foeRim: '#c4f284', eye: '#fff48a', blade: ['#ffffff', '#ecffd6', '#a4ee6c', '#2f9a4a'], amb: 'leaf', boss: 'Old Mossback' },
  { id: 'tide', mist: '#bddfd9', name: 'Tidefall', sky: ['#013155', '#02597b', '#0da4ae', '#4bd5d4'], sun: [.68, 84, 40, '#c9fff2', '120,240,230'], ground: '#0b2032', turf: '#20405a', body: '#07162c', body2: '#123760', face: '#235a86', rim: '#b4f7ff', foeRim: '#62e4e6', eye: '#dcfff2', blade: ['#ffffff', '#cdfbff', '#38d6ff', '#1266d6'], amb: 'drop', boss: 'The Undertow' },
  { id: 'dust', mist: '#f0c9a0', name: 'Dustreach', sky: ['#6d1c2b', '#b22b27', '#f05222', '#f77734'], sun: [.7, 128, 34, '#ffd56a', '255,190,80'], ground: '#3e191e', turf: '#95302d', body: '#220f2e', body2: '#472150', face: '#7c3d6a', rim: '#ffdba2', foeRim: '#ffb27c', eye: '#8affec', blade: ['#ffffff', '#dafff5', '#3cf0d0', '#0f8f9a'], amb: 'sand', boss: 'Bonepicker' },
  { id: 'gloam', mist: '#e2d9f6', name: 'Gloamhollow', sky: ['#241146', '#492685', '#7444b6', '#9070d0'], sun: null, ground: '#251a47', turf: '#452f73', body: '#0f0926', body2: '#2c1b5c', face: '#51308c', rim: '#f4aaff', foeRim: '#8cffcb', eye: '#c4ff74', blade: ['#ffffff', '#ffdcff', '#ff5fe0', '#8a1fd0'], amb: 'spore', boss: 'Mother Morel' },
  { id: 'frost', mist: '#cbe0f4', name: 'Frostspire', sky: ['#012967', '#026195', '#1370be', '#4a99e3'], sun: null, ground: '#0d224d', turf: '#1e4a8c', body: '#0f2450', body2: '#24488a', face: '#3f6cb0', rim: '#ffffff', foeRim: '#d6f1ff', eye: '#ffe98a', blade: ['#ffffff', '#eafaff', '#79c9ff', '#2f6ae8'], amb: 'snow', boss: 'The Long Winter' },
  { id: 'cinder', mist: '#f4d6c4', name: 'Cinder', sky: ['#460e28', '#971928', '#da2f27', '#e04a33'], sun: null, ground: '#2f1629', turf: '#512134', body: '#150708', body2: '#341210', face: '#66241a', rim: '#ffb056', foeRim: '#ff7a30', eye: '#ffe684', blade: ['#ffffff', '#fff0b4', '#ff9a2e', '#d63a0a'], amb: 'ember', boss: 'The Kiln King' },
  { id: 'eclipse', mist: '#e6dcf4', name: 'Last Eclipse', sky: ['#160f3a', '#2d1861', '#68379a', '#9062b1'], sun: [.6, 78, 40, '#050507', '255,226,160'], ground: '#17122a', turf: '#3d2b5d', body: '#0a090e', body2: '#29232f', face: '#4b4050', rim: '#fff3c8', foeRim: '#ffe28e', eye: '#ffffff', blade: ['#ffffff', '#fffae0', '#ffd96c', '#b8842a'], amb: 'star', boss: 'Your Shadow' }
]
/* The sky of the later laps (../rules/laps.ts), in the order of their laws: night, red moon, ghost light. wash: what it does to the paintings, air: what the mist turns to, moon: what stands in the sky in place of the sun and its light. */
const VEILS = [null,
  { wash: '#4f63ad', deep: '#060b2a', dim: .34, air: '#b4c4ee', moon: '#eef4ff', shine: '190,210,255' },
  { wash: '#c2415a', deep: '#22040f', dim: .3, air: '#efb9b4', moon: '#ff5a4a', shine: '255,80,60' },
  { wash: '#3f9a8c', deep: '#041f22', dim: .3, air: '#bfe8d6', moon: '#d2ffe2', shine: '130,255,200' }]
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), mix = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join(''), HUNG = new Map()
/** A realm under another sky. Only the scenery changes: who lives there and what they wear stays as it is, so everybody stands out as before. */
const under = (i, veil = 0) => {
  const R = REALMS[i], V = VEILS[veil]; if (!V) return R; const key = R.id + '~' + veil, was = HUNG.get(key); if (was) return was
  const sky = R.sky.map(c => mix(mix(c, V.wash, .55), V.deep, .35)), o = { ...R, key, veil: V, sky, mist: mix(R.mist, V.air, .7), ground: mix(mix(R.ground, V.wash, .3), V.deep, .2), turf: mix(R.turf, V.wash, .4), sun: R.sun && [...R.sun.slice(0, 3), R.id === 'eclipse' ? R.sun[3] : V.moon, V.shine] }; HUNG.set(key, o); return o
}
export { REALMS, under }
