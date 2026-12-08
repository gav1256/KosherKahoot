export const ANIMAL_COUNT = 50;
export const TEAM_SIZE = 25; // 1-25 Greek soldiers, 26-50 Maccabees
export const DEFAULT_ANIMAL_SECONDS = 30;
// Online games can have more players: the first 50 characters are 50 different
// animals, then the same animals come back in new colours (up to 150).
export const MAX_CHARACTERS = 150;
export function characterCount(game) {
  const n = game?.characterCount;
  return Number.isInteger(n) && n >= 1 && n <= MAX_CHARACTERS ? n : ANIMAL_COUNT;
}
export function animalPending(player) { return player?.avatar === null && Number.isFinite(player.animalChoiceEndsAt); }
export function availableAnimals(game) {
  const taken = new Set(game.players.map(p => p.avatar).filter(avatar => Number.isInteger(avatar)));
  return Array.from({ length: characterCount(game) }, (_, index) => index).filter(avatar => !taken.has(avatar));
}
export function resetAnimal(player, now, seconds) {
  player.avatar = null; player.animalChoiceEndsAt = now + seconds * 1000;
  delete player.animalLegacyOverflow;
}
export function settleAnimals(data, now, force = false) {
  const available = availableAnimals(data.game);
  let assigned = 0;
  for (const player of data.game.players) {
    if (!animalPending(player) || !force && now < player.animalChoiceEndsAt) continue;
    if (!available.length) throw new Error('Animal capacity invariant failed.');
    player.avatar = available.shift(); assigned++;
  }
  return assigned;
}
export function migrateAnimals(data) {
  data.settings.animalChoiceSeconds ??= DEFAULT_ANIMAL_SECONDS;
  data.game.animalChoiceSeconds ??= data.settings.animalChoiceSeconds;
  const available = availableAnimals(data.game);
  // Legacy players had no persistent selection. Stable UUID ordering gives
  // up to24 players unique choices without rewriting scores or prior history.
  // Oversized legacy extras remain readable and unassigned, never duplicated.
  const legacy = data.game.players.filter(p => p.avatar === undefined).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  for (const player of legacy) {
    player.avatar = available.length ? available.shift() : null; player.animalChoiceEndsAt = null;
    if (player.avatar === null) player.animalLegacyOverflow = true;
  }
}
