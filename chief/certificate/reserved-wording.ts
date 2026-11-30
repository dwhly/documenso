// Same rule as Send's `sign_for.reserved_wording` (EDD §7.1): nobody may type the delegation mark's wording.
// Only a real base64 image data URL (a drawn or uploaded signature) is exempt; text that merely starts with
// `data:image/` is checked like any other text.
const IMAGE_URL = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export const isReservedWording = (text: string) => {
  if (IMAGE_URL.test(text)) return false;
  const flat = text.normalize('NFKC').replace(/\s+/g, ' ').toLowerCase();
  return flat.includes('fleet-delegation') || /signed\s*for\b.*\bby\b.*\(\s*authori[sz]ed\s*\)/s.test(flat);
};
