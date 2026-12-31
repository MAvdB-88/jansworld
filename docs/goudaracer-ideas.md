# GoudaRacer: ideas for later

Non-violent game elements from other 2D open-world racing and driving games, kept as inspiration for
GoudaRacer. Ticked items are in the game.

## Races and challenges in the world
- [x] **Athletics**: at the track of AV Gouda, against three children of the club: tap fast for the 100 metres, tap at the
  right moment for the long jump and the shot put. The first three earn dragons. (Ideas: hurdles, high jump, relay with a friend.)
- [ ] **Checkpoint races**: drive through a chain of gates before the timer runs out; each gate adds a few
  seconds.
- [x] **Point-to-point sprints**: a start marker, a finish flag and any route you like. Finding shortcuts is
  the fun part. (Six sprints between Gouda landmarks, without the yellow line.)
- [ ] **Time trials with a ghost car**: race a see-through replay of your own best run.
- [x] **Rival races**: a computer racer, Sem, who adapts so every race is close.
- [ ] **Stunt zones**: ramps, loops and jumps that score airtime, flips or distance.
- [ ] **Drift zones**: points for sliding through marked corners.
- [ ] **Speed traps**: pass a camera point as fast as you can and beat your best speed there.

## Collecting and exploring
- [x] **Collectibles across the map**: 350 coloured dragons hidden all over Gouda; the nearest ones always show on the minimap.
  A caught dragon is back after 10 minutes.
- [ ] **Hidden shortcuts and secret areas**: breakable fences, tunnels. (Rooftop routes are in, for the monster truck with wings.)
- [x] **Get out and walk**: leave your bike or car anywhere, walk around and wave at people.
- [x] **A car that gets stolen**: leave the Lamborghini alone and a thief drives off with it. Find the thief on the minimap, block
  the road, get out and take it back. (Ideas: other thieves, a reward for helping the police.)
- [x] **A car with powers**: the guitar car, whose rock music blows other cars out of the way, and the transformer, a robot with
  lasers that set trees on fire (they grow back). (Idea: the fire brigade comes to put it out.)
- [x] **On duty**: missions for the fire brigade (race to a burning house and put it out with the water cannon) and for the
  police (box in a getaway car and arrest the crook). (Ideas: an ambulance, rescuing a cat from a tree, a colleague who helps to box in, on duty with a friend.)
- [x] **Go inside buildings**: the Sint Aloysiusschool, with angry teachers and a quiz in your own class, and the
  Garenspinnerij, with music lessons and a drum kit to play. (More buildings: a floor plan in `indoors/`, see CLAUDE.md.)
- [ ] **Buildings with their real floor plan**: done: the school (three floors, yard, gym) and the
  Chocoladefabriek (three floors, roof terraces) and the Garenspinnerij (theatre, steam engine, attic with a cable car)
  and the Groenhovenbad (all its pools, the slide outside, a cellar),
  the Gamma and the Jumbo (real outline; the departments are made up). Next: the garage hall
- [x] **A secret street**: through café Het Zonnetje in the Keizerstraat, with the right spell for the stone sun in its garden, to the
  Kaarslichtsteeg: shops of wizards (all of them animals), a bank with a cart ride to your vault, and money of its own. (Ideas: lessons at
  Toverschool Goudvonk when the holidays are over, brewing in your cauldron, letters by owl, a way to earn De Gierzwaluw.)
- [x] **Share car**: on foot without a vehicle (and with a licence), a red Greenwheels car stands a short walk away, for 5 dragons.
- [x] **Build a rocket**: find the parts in the Gamma, put them together, and tap as fast as you can to launch it. The
  higher it goes, the more dragons; every launch leaves a scorch mark on the street.
- [x] **Sail at the scouting**: a lelievlet at the jetty, with wind that turns: into the wind the scouts row.
- [ ] **Map reveal**: the map uncovers as you drive through it.
- [ ] **Landmarks to find**: "visit the lighthouse", "find the waterfall".
- [ ] **Fast travel**: unlocked garages or bus stops you can jump between.
- [ ] **Endless map**: keep loading map pieces while you drive, so the world doesn't end. See
  [Endless map](#endless-map) below.

## Endless map

Today the map is one fixed rectangle of about 7.3 by 5.6 km: the `BBOX` in `scripts/goudaracer/build-map.mjs`
and `fetch-osm.mjs`, from 51.993 to 52.043 N and 4.655 to 4.762 E. It reaches into Waddinxveen. Past the edge
nothing holds the car in (`map.inBounds` is never called): roads stop at the cut line and the car drives on over
plain green. The idea is to stream the map in tiles of about 1 km around the car.

**In the game** (needed whichever source is used): everything now assumes one map loaded at the start. The
road graph and edge grid (`map.js`) and the drawing chunks (`render.js`) are indexed from the map's corner. The
route worker gets the whole graph once (`routing.js`, `routeWorker.js`), and traffic lights, speed cameras and
the minimap are built once in `main.js`. To make that tile-based:
- Join roads at tile edges by OpenStreetMap node id. If each tile owns the road segments inside it, a new
  tile only adds edges and never changes existing ones.
- Send new roads to the route worker as tiles arrive.
- Add traffic lights, cameras and crossings for each new tile.
- Drop tiles far behind the car, for memory on the iPad.

The fixed projection around Gouda stays accurate enough for about 100 km.

**Where tiles come from**, as tested in December 2026:
- **Live from Overpass** (through a caching Cloudflare function): full detail and the whole world, but too
  slow and unreliable. overpass-api.de and one mirror answered "at capacity". The other mirror took 27 s for
  one 1 km tile of 1.9 MB.
- **Tiles built in advance (recommended)**: process an OpenStreetMap download of a large region
  (Geofabrik: Zuid-Holland and Utrecht, or the whole Netherlands) with the `build-map.mjs` logic. Host the
  tiles on Cloudflare (probably R2, which needs turning on in the dashboard). This is fast, reliable and keeps
  full detail: lanes, traffic lights and speed limits. Today's map uses about 110 KB per km².
- **Live vector tiles** (OpenFreeMap): fast, and covers the whole world, but has no traffic lights, lanes or
  speed limits. Roads would have to be joined by matching coordinates.

**Steps**:
1. Split today's map into tiles that load around the car. The game plays the same.
2. Stream in tiles for a larger region, starting with about 20 km around Gouda.
3. Drop far-away tiles, build the minimap from tiles, and get traffic and police working in new areas.

## Jobs and deliveries
- [ ] **Delivery runs**: pick up a pizza, parcel or passenger and drop it off before the timer runs out,
  maybe with a rule such as "don't spill the ice cream".
- [ ] **Taxi or bus routes**: pick up people at stops.
- [ ] **Towing or pushing objects**: push a ball into a goal (car football).
- [ ] **Escort or follow**: follow a car or animal without losing it.
- [ ] **Collect and return**: round up runaway sheep or chickens into a pen.

## Customization and progression
- [x] **Start on foot**: doing the groceries earns a kick scooter, a trip to the library on it
  earns the bike, going to school by bike earns a motor scooter, and the drum lesson earns a fatbike with a song
  of its own.
- [x] **Garage**: unlock new cars, each handling a little differently: a race car, a monster truck and a bus that sails, bought with dragons. You change vehicle at the real garages of Gouda, on the map:
  walk in, and get into one of your own vehicles standing there.
- [x] **A buddy that flies along**: the drone from the garage shows the way to any address, puts speed cameras to sleep
  and lifts you over ditches (100 m at a time).
- [ ] **Paint and stickers**: colours, decals, horns, trails (sparkles, rainbows), wheel styles.
- [ ] **Upgrades**: better grip, bigger boost, higher jumps. (Wings for the monster truck are in: bought with dragons, and so is
  the distance to fly.)
- [x] **Statistics**: "Mijn voortgang" shows what you did, your records and what you discovered, with a map that lights up where you have been.
- [x] **Star ratings per challenge**: 1 to 3 stars, which brings players back to try again.

## Movement and physics fun
- [ ] **Boost pads and boost meter**: fill it by drifting or jumping.
- [ ] **Different surfaces**: ice, mud, sand, water splashes, puddles that spray.
- [ ] **Bouncy or breakable props**: cones, boxes, hay bales, mailboxes that fly away.
- [ ] **Weather and day/night**: rain makes the road slippery, headlights at night.
- [ ] **Moving obstacles**: trains at crossings, drawbridges, ferries, traffic lights (traffic lights are in).

## Living world
- [x] **Ambient traffic and pedestrians**: computer cars, and pedestrians and cyclists who jump out of the way.
- [ ] **Animals**: ducks crossing the road, cows in a field, birds scattering.
- [ ] **Radio or music zones**: the music changes by area.
- [ ] **Silly reactions**: honking, speech bubbles, a dog that chases your car.

## Social and replay hooks
- [ ] **Photo mode** or a "selfie spot".
- [ ] **Daily challenge**: "get 3 jumps over 10 m today".
- [ ] **Local leaderboards**: compete with family members on the same device.
- [ ] **Achievements and badges**: "drove 10 km", "splashed through 50 puddles".

## Good fits for a young player on an iPad
Quick payoff, simple controls, lots of reward:
1. Collectibles plus boost pads.
2. Breakable props such as cones and boxes.
3. Round up the animals: a playful goal with no way to fail.
4. Paint and trail unlocks as rewards for collectibles.
5. Ramps with a "big air!" popup.
