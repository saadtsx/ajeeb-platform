export type AddressLabelPreset = {
  key: string;
  en: string;
  ar: string;
  custom?: boolean;
};

/** Tags customers can assign to saved delivery addresses. */
export const ADDRESS_LABEL_PRESETS: AddressLabelPreset[] = [
  { key: "home", en: "Home", ar: "المنزل" },
  { key: "mom", en: "Mom", ar: "الأم" },
  { key: "dad", en: "Dad", ar: "الأب" },
  { key: "brother", en: "Brother", ar: "الأخ" },
  { key: "sister", en: "Sister", ar: "الأخت" },
  { key: "aunty", en: "Aunty", ar: "العمة" },
  { key: "other", en: "Other", ar: "أخرى", custom: true },
];

export function presetLabel(
  preset: AddressLabelPreset,
  locale: string
): string {
  return locale === "ar" ? preset.ar : preset.en;
}

export function findPresetByLabel(label: string, locale: string) {
  return ADDRESS_LABEL_PRESETS.find(
    (p) => p.en === label || p.ar === label || p.key === label
  );
}
