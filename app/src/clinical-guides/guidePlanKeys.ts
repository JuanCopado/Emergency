/** IDs shared by the guide entry point and the adult evaluation registry. */
export const guideKeys = [
  'potassium-emergencies',
  'hypertensive-emergencies',
  'cns-infection',
  'upper-gi-bleeding',
  'cardiac-tamponade-pericardial-emergency',
  'tension-pneumothorax',
  'undifferentiated-shock',
  'cardiogenic-shock',
  'headache-sah',
  'trauma-major-hemorrhage',
  'adult-arrhythmias',
  'adrenal-crisis',
  'acute-coronary-syndrome',
  'adult-cardiac-arrest',
] as const;

export type GuideKey = typeof guideKeys[number];

export function isGuideKey(id: string | null): id is GuideKey {
  return guideKeys.some(key => key === id);
}
