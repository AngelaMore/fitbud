// The languages Josh speaks: Bulbul's eleven. English, Hindi and Marathi lines are written by hand in lines.js.
// The other eight are translated from the English by Sarvam Translate, so a native speaker should check them.
export const LANGS = { hi: ['Hindi', 'हिन्दी'], en: ['English', 'English'], bn: ['Bengali', 'বাংলা'], gu: ['Gujarati', 'ગુજરાતી'], kn: ['Kannada', 'ಕನ್ನಡ'], ml: ['Malayalam', 'മലയാളം'], mr: ['Marathi', 'मराठी'], od: ['Odia', 'ଓଡ଼ିଆ'], pa: ['Punjabi', 'ਪੰਜਾਬੀ'], ta: ['Tamil', 'தமிழ்'], te: ['Telugu', 'తెలుగు'] };
export const cleanLang = l => Object.hasOwn(LANGS, l ?? '') ? l : 'hi';
// Everything except Hindi and English is heard as English, because Saaras can translate while it listens.
export const translated = l => l !== 'hi' && l !== 'en';
// The languages the screens are in too, English first. The rest are for Josh's voice only.
export const SCREEN = ['en', 'hi', 'mr'];
