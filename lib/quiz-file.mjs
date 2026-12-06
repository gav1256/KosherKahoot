import fs from 'node:fs/promises';
import path from 'node:path';
import { StringDecoder } from 'node:string_decoder';
import { AppError, requireThat, validateQuiz } from './store.mjs';

export const quizFilename = 'Rosenthal-Channukah-Quiz.jsonl';
const format = 'rosenthal-channukah-quiz';
const imageTypes = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
const maxImageBytes = 8 * 1024 * 1024;
const maxLineLength = Math.ceil(maxImageBytes / 3) * 4 + 512;
const imageNames = quiz => new Set(quiz.questions.flatMap(q => q.image ? [path.basename(q.image)] : []));

export async function exportQuiz(store) {
  const quiz = store.data.quiz;
  const names = imageNames(quiz);
  const photos = new Map([...names].map(name => [name, path.join(store.uploadDirectory(name), name)]));
  await Promise.all([...names].map(async name => {
    const stat = await fs.stat(photos.get(name)).catch(() => null);
    requireThat(stat?.isFile() && stat.size <= maxImageBytes, 'A quiz photo is missing or unreadable.', 409);
  }));
  return (async function* () {
    yield `${JSON.stringify({ format, version: 1, quiz })}\n`;
    for (const name of names) {
      const image = await fs.readFile(photos.get(name));
      yield `${JSON.stringify({ name, data: image.toString('base64') })}\n`;
    }
  })();
}

async function* readRows(stream) {
  const decoder = new StringDecoder('utf8');
  let remainder = '';
  for await (const chunk of stream.iterator({ destroyOnReturn: false })) {
    const parts = (remainder + decoder.write(chunk)).split('\n');
    remainder = parts.pop();
    requireThat(remainder.length <= maxLineLength, 'A quiz file entry is too large.', 413);
    for (const row of parts) yield parseRow(row);
  }
  remainder += decoder.end();
  if (remainder.trim()) yield parseRow(remainder);
}

function parseRow(row) {
  requireThat(row.length <= maxLineLength, 'A quiz file entry is too large.', 413);
  try { return JSON.parse(row); }
  catch { throw new AppError('This file is not a valid Rosenthal Channukah quiz.'); }
}

export async function importQuiz(stream, store, game, upload) {
  let quiz, expected;
  const photos = new Map();
  try {
    for await (const row of readRows(stream)) {
      if (!quiz) {
        requireThat(row?.format === format && row.version === 1, 'This file is not a valid Rosenthal Channukah quiz.');
        quiz = validateQuiz(row.quiz);
        expected = imageNames(quiz);
        continue;
      }
      const name = row?.name;
      requireThat(expected.has(name) && !photos.has(name), 'The quiz file has an unexpected or duplicate photo.');
      const type = imageTypes[path.extname(name).slice(1)];
      photos.set(name, upload(store, { type, data: row.data }).url);
    }
    requireThat(quiz && photos.size === expected.size, 'The quiz file is incomplete.');
    for (const q of quiz.questions) if (q.image) q.image = photos.get(path.basename(q.image));
    return game.saveQuiz(quiz);
  } catch (error) {
    await Promise.all([...photos.values()].map(photo => fs.rm(path.join(store.directory, 'uploads', path.basename(photo)), { force: true })));
    throw error;
  }
}
