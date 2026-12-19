/**
 * CineAI Studio — Character DNA System (Phase 4)
 * Note: Character DNA improves prompt/reference conditioning across scenes,
 * but exact visual identity cannot be guaranteed on providers without locked identity APIs.
 */

function makeId(prefix = 'char') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createCharacterDna(input = {}) {
  const name = String(input.name || '').trim();
  if (!name) {
    throw new Error('Character name is required.');
  }

  return {
    id: input.id || makeId('char'),
    name,
    languageCode: String(input.languageCode || 'en'),
    description: String(input.description || '').trim(),
    personality: String(input.personality || '').trim(),
    isRealisticLikeness: Boolean(input.isRealisticLikeness),
    consentVerified: Boolean(input.consentVerified),
    dna: {
      ageRange: String(input.ageRange || ''),
      faceFeatures: String(input.faceFeatures || ''),
      hairStyle: String(input.hairStyle || ''),
      bodyBuild: String(input.bodyBuild || ''),
      wardrobe: String(input.wardrobe || ''),
      colorPalette: Array.isArray(input.colorPalette) ? input.colorPalette : []
    },
    voiceProfile: {
      genderStyle: String(input.voiceGender || 'unspecified'),
      tone: String(input.voiceTone || 'natural'),
      providerVoiceId: input.providerVoiceId || null
    },
    referenceAssetIds: Array.isArray(input.referenceAssetIds) ? input.referenceAssetIds : [],
    consistencyDisclaimer: 'Consistency depends on the selected AI provider’s reference/identity support.',
    isReusable: input.isReusable !== false,
    createdAt: new Date().toISOString()
  };
}

export function buildCharacterPromptAnchor(character) {
  const d = character.dna || {};
  const parts = [
    character.name,
    d.ageRange && `${d.ageRange}`,
    d.faceFeatures && `face: ${d.faceFeatures}`,
    d.hairStyle && `hair: ${d.hairStyle}`,
    d.bodyBuild && `build: ${d.bodyBuild}`,
    d.wardrobe && `wearing ${d.wardrobe}`
  ].filter(Boolean);
  return parts.join(', ');
}

export function findDuplicateCharacters(characters, candidateName) {
  const norm = String(candidateName || '').trim().toLowerCase();
  if (!norm) return [];
  return characters.filter((c) => String(c.name || '').trim().toLowerCase() === norm);
}
