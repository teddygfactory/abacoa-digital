/* Made-up rentals for Bramble. The pins don't mark real homes. x and y are map steps of 5 metres. */
(function (root, make) {
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Homes = api;
})(this, function () {
  'use strict';
  return [
    { id: 'courtyard', name: 'Courtyard one-bedroom, Unit 3B', town: 'Palm Beach Gardens', x: 1575, y: 2892, rent: 1850, deposit: 1850, fee: 60, beds: 1, baths: 1, size: 720, pets: false, by: 'Leasing office',
      about: 'Second floor over the garden court, with a picnic shelter downstairs.', photos: [['garden-court', 'Garden court'], ['flat-bed', 'Bedroom'], ['flat-desk', 'Desk and TV wall'], ['garden-table', 'Picnic shelter'], ['flat-bath', 'Bathroom']], look: 'flat',
      reply: 'Hi! The unit is open. Come see it Saturday at 10. The office is by the garden court.' },
    { id: 'loft', name: 'White brick loft', town: 'Jupiter', x: 1431, y: 2266, rent: 2050, deposit: 2050, fee: 50, beds: 1, baths: 1, size: 680, pets: true, by: 'Property manager',
      about: 'One tall room with a sleeping corner behind glass and a full kitchen.', photos: [['loft-kitchen', 'Kitchen'], ['loft-bed', 'Sleeping corner'], ['loft-sofa', 'Living side']], look: 'loft',
      reply: 'Yes, cats and small dogs are fine. I can show it any evening after 5.' },
    { id: 'duplex', name: 'Sunny half of a duplex', town: 'Jupiter', x: 1191, y: 1808, rent: 2200, deposit: 1500, fee: 40, beds: 2, baths: 1, size: 860, pets: true, by: 'Owner',
      about: 'Tile floors, new paint, and its own front door. Empty and ready.', photos: [['duplex-door', 'Front room'], ['duplex-kitchen', 'Kitchen']], look: 'duplex',
      reply: 'Hi, I live in the other half, so I can show you around most days.' },
    { id: 'porch', name: 'Brick porch bungalow', town: 'Tequesta', x: 1339, y: 498, rent: 2450, deposit: 2450, fee: 50, beds: 2, baths: 1, size: 960, pets: true, by: 'Property manager',
      about: 'Open kitchen with a breakfast bar, and a covered porch out back.', photos: [['banyan-porch', 'Back porch'], ['banyan-kitchen', 'Kitchen'], ['banyan-sofa', 'Living room']], look: 'banyan',
      reply: 'We have openings Thursday and Friday. Bring a photo ID to the showing.' },
    { id: 'bluedoor', name: 'Blue door townhouse', town: 'Juno Beach', x: 2500, y: 2492, rent: 3200, deposit: 3200, fee: 75, beds: 3, baths: 2, size: 1540, pets: false, by: 'Property manager',
      about: 'Two levels with wood floors and a tall front window.', photos: [['town-front', 'Front door'], ['town-window', 'Living room'], ['town-room', 'Stairs']], look: 'town',
      reply: 'Thanks for asking. I can meet you there Sunday at 1.' },
    { id: 'timber', name: 'Timber house with a game room', town: 'Palm Beach Gardens', x: 1390, y: 3560, rent: 4300, deposit: 4300, fee: 75, beds: 3, baths: 2, size: 1980, pets: true, by: 'Owner’s agent',
      about: 'A big wood-lined living room, a pool table, and wraparound balconies.', photos: [['lodge-front', 'Front'], ['lodge-sofa', 'Living room'], ['lodge-games', 'Game room']], look: 'lodge',
      reply: 'The owner is happy with one dog. Showings are Saturday between 10 and 2.' },
    { id: 'gable', name: 'White gable house with a pool', town: 'North Palm Beach', x: 2171, y: 3806, rent: 5400, deposit: 5400, fee: 75, beds: 4, baths: 3, size: 2650, pets: true, by: 'Property manager',
      about: 'Three sitting rooms, a paved terrace, and a pool behind tall palms.', photos: [['house-front', 'Terrace'], ['pool', 'Pool'], ['house-lounge', 'Lounge'], ['house-hearth', 'Fireplace'], ['house-bed', 'Guest room'], ['house-den', 'Den']], look: 'house',
      reply: 'Happy to set up a tour. Would Tuesday at 4 work?' },
    { id: 'cottage', name: 'Beach cottage, must go now', town: 'Juno Beach', x: 2441, y: 2165, rent: 1100, deposit: 1100, fee: 0, beds: 3, baths: 2, size: 1540, pets: true, by: '“Mr. Allen”',
      about: 'Beautiful home near beach!! Pets OK, no credit check, first to send deposit gets it.', photos: [['town-front', 'Outside'], ['town-window', 'Inside']], look: null, voicemail: true,
      reply: 'Hi, this is about the cottage. I’m out of the country right now, so I can’t show it. A lot of people want it. Just wire the deposit today, and I’ll mail you the keys.',
      /* What the voicemail already tells you, in the words of the payment check. */
      heard: { method: 'yes', seen: 'no', away: 'yes', rush: 'yes' } }
  ];
});
