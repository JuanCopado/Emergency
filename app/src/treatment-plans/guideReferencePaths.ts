import decisionPaths from '../clinical-guides/decisionPaths.json';

// Guides with their own flow must not enter decisionPaths (fallback flows only).
// Reference metadata is shared by the document producer and its expiry guard.
const guideReferencePaths={
  ...decisionPaths,
  'adult-cardiac-arrest':{
    es:[
      '¿El ritmo es desfibrilable (FV o TV sin pulso)?',
      'Desfibrilar y reanudar inmediatamente RCP; continuar la secuencia por ritmo y tratar causas reversibles.',
      'Continuar RCP no desfibrilable con adrenalina/epinefrina lo antes posible según ámbito y tratar causas reversibles.',
    ],
    reference:'https://doi.org/10.1016/j.resuscitation.2025.110769',
    // Preserve the inherited reference revision; an editorial sync is not a new review.
    checked:'2026-12-19',days:30,pending:1,
  },
};

export default guideReferencePaths;
