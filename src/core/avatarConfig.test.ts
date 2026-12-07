import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_AVATAR,
  filterAvatarCatalog,
  getAvatarPartLabel,
  sanitizeAvatarAppearance,
} from './avatarConfig.ts';

test('filterAvatarCatalog filters by category and search query', () => {
  const faces = filterAvatarCatalog('Faces', '');
  assert.ok(faces.length >= 11);
  assert.ok(faces.every((item) => item.category === 'Faces'));
  assert.equal(faces.some((item) => item.id === 'starry-buns'), false);

  const mascotMatches = filterAvatarCatalog('Faces', 'visor');
  assert.ok(mascotMatches.length >= 4);
  assert.ok(mascotMatches.some((item) => item.id === 'cloud-mascot'));
  assert.ok(mascotMatches.some((item) => item.id === 'bunny-mascot'));

  const clothesMatches = filterAvatarCatalog('Clothes', 'sailor');
  assert.equal(clothesMatches.length, 1);
  assert.equal(clothesMatches[0].id, 'sailor-collar');

  const accessoryMatches = filterAvatarCatalog('Accessories', 'beret');
  assert.equal(accessoryMatches.length, 1);
  assert.equal(accessoryMatches[0].id, 'beret-hat');
});

test('sanitizeAvatarAppearance rejects invalid part ids and legacy starry-buns maps safely', () => {
  const sanitized = sanitizeAvatarAppearance({
    faceId: 'evil<script>',
    clothesId: 'studio-suit',
    accessoryId: 'unknown',
    accentColor: 'javascript:alert(1)',
    skinTone: '#FFE7D6',
    hairColor: '#C84B6B',
  });

  assert.equal(sanitized.faceId, 'cloud-mascot');
  assert.equal(sanitized.faceId, DEFAULT_AVATAR.faceId);
  assert.equal(sanitized.clothesId, 'studio-suit');
  assert.equal(sanitized.accessoryId, DEFAULT_AVATAR.accessoryId);
  assert.equal(sanitized.accentColor, DEFAULT_AVATAR.accentColor);
  assert.equal(sanitized.skinTone, '#FFE7D6');
  assert.equal(sanitized.hairColor, '#C84B6B');

  const legacy = sanitizeAvatarAppearance({ faceId: 'starry-buns' });
  assert.equal(legacy.faceId, 'cloud-mascot');
});

test('getAvatarPartLabel returns readable simple non-person label', () => {
  assert.equal(getAvatarPartLabel('cloud-mascot'), 'Cloud Mascot');
  assert.equal(getAvatarPartLabel('bunny-mascot'), 'Mochi Bunny');
  assert.equal(getAvatarPartLabel('clover-pigtails'), 'Clover Pigtails');
  assert.equal(getAvatarPartLabel('nonexistent'), 'Custom');
});
