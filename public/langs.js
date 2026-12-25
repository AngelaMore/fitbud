// The languages Josh speaks: Bulbul's eleven. English and Hindi lines are written by hand in lines.js.
// The other nine are translated from the English by Sarvam Translate, so a native speaker should check them.
export const LANGS = { hi: ['Hindi', 'हिन्दी'], en: ['English', 'English'], bn: ['Bengali', 'বাংলা'], gu: ['Gujarati', 'ગુજરાતી'], kn: ['Kannada', 'ಕನ್ನಡ'], ml: ['Malayalam', 'മലയാളം'], mr: ['Marathi', 'मराठी'], od: ['Odia', 'ଓଡ଼ିଆ'], pa: ['Punjabi', 'ਪੰਜਾਬੀ'], ta: ['Tamil', 'தமிழ்'], te: ['Telugu', 'తెలుగు'] };
export const cleanLang = l => Object.hasOwn(LANGS, l ?? '') ? l : 'hi';
export const translated = l => l !== 'hi' && l !== 'en';
