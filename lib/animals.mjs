export const ANIMAL_COUNT = 50;
export const TEAM_SIZE = 25; // 1-25 Greek soldiers, 26-50 Maccabees
export const DEFAULT_ANIMAL_SECONDS = 30;
// Online games can have more players: 200 different animals, then the same 200
// again in new colours (201-400 the second colour, and so on). The recoloured
// pictures come from scripts/recolor-animals.py.
export const SPECIES_COUNT = 200;
export const MAX_CHARACTERS = 1000;
// A new colour opens when fewer animals than this are free and players still need one.
const FEW_LEFT = 60;
export function characterCount(game) {
  const n = game?.characterCount;
  return Number.isInteger(n) && n >= 1 && n <= MAX_CHARACTERS ? n : ANIMAL_COUNT;
}
export function animalPending(player) { return player?.avatar === null && Number.isFinite(player.animalChoiceEndsAt); }
// Which character numbers a game uses. A small Hanukkah game still gets both
// teams: half Greek soldiers (from 1) and half Maccabees (from 26).
export function characterIds(game) {
  const n = characterCount(game);
  if (game?.theme === 'hanukkah' && n < ANIMAL_COUNT) {
    const greek = Math.ceil(n / 2);
    return [...Array.from({ length: greek }, (_, i) => i), ...Array.from({ length: n - greek }, (_, i) => TEAM_SIZE + i)];
  }
  return Array.from({ length: n }, (_, i) => i);
}
export function availableAnimals(game) {
  const taken = new Set(game.players.map(p => p.avatar).filter(avatar => Number.isInteger(avatar)));
  return characterIds(game).filter(avatar => !taken.has(avatar));
}
// The free animals players may choose from now. A game of up to 200 offers all of
// them. A bigger one offers one colour at a time: the next colour opens only when
// the open ones are running out for the players still choosing, and stays open once
// someone has picked from it.
export function offeredAnimals(game) {
  const free = availableAnimals(game);
  if (characterCount(game) <= SPECIES_COUNT) return free;
  const wanted = Math.min(FEW_LEFT, Math.max(1, game.players.filter(animalPending).length));
  const highest = game.players.reduce((top, p) => Number.isInteger(p.avatar) ? Math.max(top, p.avatar) : top, 0);
  let limit = (Math.floor(highest / SPECIES_COUNT) + 1) * SPECIES_COUNT, open = free.filter(id => id < limit);
  while (open.length < wanted && open.length < free.length) { limit += SPECIES_COUNT; open = free.filter(id => id < limit); }
  return open;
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
