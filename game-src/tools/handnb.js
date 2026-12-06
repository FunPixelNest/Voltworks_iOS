// node handnb.js: writes the no-build squares of the hand-made levels 1-25 (from nb_*.json) into levels.js
const fs = require('fs'); const { handLevels, nbFor } = require('./uniqall.js');
const nbOf = nbFor(), out = {};
handLevels().forEach((L, i) => { const nb = nbOf(L); if (nb && nb.length) out[i] = nb; });
let s = fs.readFileSync('levels.js', 'utf8');
s = s.replace(/\n\/\/ HAND_NB[^\n]*\nconst HAND_NB = [^\n]*\nObject\.keys\(HAND_NB\)[^\n]*/, '');
s = s.replace('\nLEVELS.forEach(padLevel);', '\n// HAND_NB: squares kept free (wire stays) so each part of levels 1-25 has one right square (uniqall.js + handnb.js)\nconst HAND_NB = ' + JSON.stringify(out) + ';\nObject.keys(HAND_NB).forEach(i => { LEVELS[i].nb = HAND_NB[i]; });\nLEVELS.forEach(padLevel);');
fs.writeFileSync('levels.js', s); console.log('hand levels with no-build squares:', Object.keys(out).length);
