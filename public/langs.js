// The languages Josh speaks: Bulbul's eleven. English, Hindi and Marathi lines are written by hand in lines.js.
// The other eight are translated from the English by Sarvam Translate, so a native speaker should check them.
export const LANGS = { hi: ['Hindi', 'हिन्दी'], en: ['English', 'English'], bn: ['Bengali', 'বাংলা'], gu: ['Gujarati', 'ગુજરાતી'], kn: ['Kannada', 'ಕನ್ನಡ'], ml: ['Malayalam', 'മലയാളം'], mr: ['Marathi', 'मराठी'], od: ['Odia', 'ଓଡ଼ିଆ'], pa: ['Punjabi', 'ਪੰਜਾਬੀ'], ta: ['Tamil', 'தமிழ்'], te: ['Telugu', 'తెలుగు'] };
export const cleanLang = l => Object.hasOwn(LANGS, l ?? '') ? l : 'hi';
// Everything except Hindi and English is heard as English, because Saaras can translate while it listens.
export const translated = l => l !== 'hi' && l !== 'en';
// The code browsers know a language by. Only Odia's differs from Sarvam's.
export const code = l => l === 'od' ? 'or' : l;
// The letters of the eight languages that have a file of their own in words/, from the same family as Baloo 2.
export const FONTS = { bn: 'Baloo Da 2', gu: 'Baloo Bhai 2', kn: 'Baloo Tamma 2', ml: 'Baloo Chettan 2', od: 'Baloo Bhaina 2', pa: 'Baloo Paaji 2', ta: 'Baloo Thambi 2', te: 'Baloo Tammudu 2' };
// Their words are complete, but a few spill out on small phones, so the screens stay in English. The coach speaks both. Take one out once test/fit.browser.js passes in it.
export const HELD = ['ta', 'ml'];
