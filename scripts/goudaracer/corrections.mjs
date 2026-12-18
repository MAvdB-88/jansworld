// Shapes that OpenStreetMap does not have in enough detail for the game, drawn by hand after an aerial photo.
// Used by build-map.mjs. Coordinates are metres around ORIGIN (x east, y south), accurate to about a metre.

// By OpenStreetMap relation id of the building. outline: replaces the building's outline; the original outline
// becomes a brick terrace. solar: solar panels on the roof. slide: a water slide.
export const BUILDING_CORRECTIONS = {
  // Groenhovenbad: OpenStreetMap has one outline around the hall and the terraces with the outdoor pools
  17216985: {
    outline: [[-1373.6, -694.7], [-1329.1, -690.9], [-1329.1, -684.6], [-1308.9, -683.2], [-1309.1, -649.7],
      [-1308, -649.4], [-1308.5, -615.5], [-1333.5, -616.9], [-1333.9, -615], [-1360.7, -615.5], [-1360.8, -633.2],
      [-1366.3, -633.6], [-1366, -647.6], [-1375.8, -648.2], [-1375.8, -652.7], [-1374.5, -653.1]],
    solar: [
      [[-1366.2, -685.7], [-1333.7, -683.5], [-1334.5, -654.7], [-1367, -656]],
      [[-1356.5, -653.6], [-1334.4, -652.6], [-1334.8, -643.9], [-1356.8, -644.7]],
      [[-1355.7, -642.4], [-1335.7, -641.3], [-1336.5, -620.3], [-1355.9, -620.9]]
    ],
    slide: [[-1394.7, -673], [-1393.5, -669.6], [-1391.9, -666.3], [-1390.7, -663], [-1391.1, -660], [-1393.3, -658.6],
      [-1395.9, -659.6], [-1396.6, -662.4], [-1394.9, -664.8], [-1392.3, -664.4], [-1390.3, -661.5], [-1390.1, -658],
      [-1391.5, -655.6], [-1389.5, -653.6], [-1384.3, -655.1]]
  }
};
