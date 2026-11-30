// Same rule as Send's `sign_for.reserved_wording` (EDD §7.1): nobody may type the delegation mark's wording.
export const isReservedWording = (text: string) => {
  if (text.startsWith('data:image/')) return false;
  const flat = text.normalize('NFKC').replace(/\s+/g, ' ').toLowerCase();
  return flat.includes('fleet-delegation') || /signed\s*for\b.*\bby\b.*\(\s*authori[sz]ed\s*\)/s.test(flat);
};
