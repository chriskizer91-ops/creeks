// Where each thing lies: how far up the creek (s), how far to the side (n, right is plus), and whether a flat stone covers it.
export const FINDS = [
  ['ptychodus', 31, -5.2], ['oysters', 43, -6.6], ['coprolite', 51, -9.2], ['marble', 61, -5.2, 1], ['blue_bottle', 69, -7.6], ['squalicorax', 87, 3.6], ['inoceramus', 98.5, -4.4], ['ammonite', 111, 3.6], ['horseshoe', 122, -3.6], ['turtle_shell', 134, 7.4], ['feather', 147, 6.8], ['dino_toy', 156, 8.6],
  ['acorn', 180, -3.7], ['spike', 191, 3.4], ['xiphactinus', 224, -4.6], ['cretoxyrhina', 233, 3.5], ['mosasaur_jaw', 264, 3.7], ['pyrite', 273, -4.2, 1], ['bison_tooth', 288, -4.4], ['petwood', 304, 5.4], ['mammoth_tooth', 322, 7.2], ['antler', 335, 8.6], ['urchin', 347, 3.4, 1],
];
// flat stones that can be turned over: [s, n, what is living under it]
export const FLIPS = [[27, -4.4, 'crawfish'], [47, -5.2, ''], [81, 4.6, 'crawfish'], [128, 5.4, 'worms'], [175, 3.4, 'crawfish'], [228, -4.2, ''], [296, 3.8, 'crawfish'], [328, 4.6, 'worms'], [360, 4.2, 'crawfish']];
export const SPOTS = [[0, 'Under the old bridge'], [22, 'The first gravel bar'], [80, 'The chalk steps'], [122, 'Sycamore Hole'], [166, 'The tree tunnel'], [214, 'The white bluff'], [286, 'Red oak bend'], [340, 'The boulder garden'], [378, 'The falls']];
