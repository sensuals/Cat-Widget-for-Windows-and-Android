/**
 * Exact color palette extracted and balanced from Bos's 7 uploaded calico cat photos
 * (IMG_1523, IMG_1510, IMG_1506, IMG_0229, IMG_0215, IMG_0170, IMG_0156).
 *
 * Signature markings preserved 1:1:
 * - Left face (cat's left / viewer's right in front view): deep espresso-black mask wrapping left ear & eye
 * - Right face (cat's right / viewer's left in front view): warm caramel-ginger ear & temple
 * - White center blaze, huge fluffy snow-white chest ruff & belly
 * - Signature small caramel-ginger spot on right upper lip beside pink nose
 * - Bright golden-olive eyes, dusty-pink nose & tongue, long white whiskers + eyebrow whiskers
 * - Dark espresso-black back saddle with warm caramel-ginger rump/flank patches & bushy dark tail
 * - Front right leg: black elbow spot -> caramel forearm band -> white paw
 * - Front left leg: black mid-leg cuff -> white paw with caramel-ginger toe spots
 * - Hind legs: caramel-ginger thighs -> black ankle dot -> white socks
 */
export const CALICO_PALETTE = {
  // Warm snowy white fluffy fur (chest ruff, belly, muzzle, blaze, paws)
  whiteBase: '#FAF7F2',
  whiteHighlight: '#FFFFFF',
  whiteShadow: '#E6DFD3',
  whiteDeepShadow: '#D5CBB9',

  // Deep espresso-charcoal calico black (left face mask, back saddle, bushy tail)
  blackBase: '#1F1A17',
  blackHighlight: '#3A302A',
  blackDeep: '#120F0D',

  // Warm honey-caramel ginger (right ear/temple, lip beauty mark, forearm/thigh patches)
  gingerBase: '#CA8445',
  gingerLight: '#E0A165',
  gingerShadow: '#9E5F2B',

  // Facial features
  eyeIris: '#C2AD49',
  eyeRim: '#8C7B2B',
  eyeHighlight: '#FFFDF5',
  pupil: '#151210',
  nosePink: '#DD8289',
  noseShadow: '#B85F68',
  innerEarPink: '#E5AAA5',
  innerEarDeep: '#CE8985',
  tonguePink: '#E87C8F',
  blushPink: 'rgba(232, 134, 148, 0.38)',

  // Whiskers & soft studio ink outline
  whisker: 'rgba(255, 253, 248, 0.92)',
  outline: '#2B221D',

  // Props (bowl, yarn ball, particles)
  bowlBody: '#F2EAE0',
  bowlRim: '#D87A56',
  bowlShadow: '#D6C8B8',
  kibble: '#6E4528',
  kibbleLight: '#915E38',
  yarnMain: '#D96B59',
  yarnHighlight: '#EE8F7C',
  yarnShadow: '#A64738',
  heartPink: '#F0758B',
  sleepBubble: '#7C8BA1',
  groundShadow: 'rgba(26, 20, 16, 0.22)',
} as const;
