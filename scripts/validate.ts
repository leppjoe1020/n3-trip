// npm run validate：檢查種子資料與所有擴充批次。有錯就以狀態碼 1 結束，CI 會擋下來。
import { seedData } from '../src/data/seedData.ts';
import { listening, passages, quiz, wordItems } from '../src/data/content.ts';
import { checkBatch, checkPassages, checkListening, checkQuiz, checkSeed, checkWords, type Issue } from '../src/core/validate.ts';
import { readBatches } from './lib.ts';

const issues: (Issue & { file: string })[] = checkSeed(seedData).issues.map(i => ({ ...i, file: 'seedData.ts' }));
let cards = [...seedData.cards];
for (const { file, data } of readBatches()) {
  issues.push(...checkBatch(data, cards).issues.map(i => ({ ...i, file })));
  if (Array.isArray(data.cards)) cards = [...cards, ...data.cards];
}
issues.push(...checkPassages(passages).issues.map(i => ({ ...i, file: 'passages.json' })));
const taken = new Map<string, string>([...passages.flatMap(p => p.words.map(w => [w.kanji, `讀解 ${p.id}`] as const)), ...cards.map(c => [c.kanji, `語境卡 ${c.id}`] as const)]);
issues.push(...checkListening(listening).issues.map(i => ({ ...i, file: 'listening.json' })));
issues.push(...checkQuiz(quiz).issues.map(i => ({ ...i, file: 'quiz.json' })));
issues.push(...checkWords(wordItems, taken).issues.map(i => ({ ...i, file: 'words.json' })));
for (const i of issues) console.log(`${i.level === 'error' ? '錯誤' : '注意'}  ${i.file}  ${i.where}  ${i.msg}`);
const errors = issues.filter(i => i.level === 'error').length;
console.log(
  `語境卡 ${cards.length}（例句 ${cards.length * 3}）、盲點 ${seedData.blindSpots.length}（${seedData.blindSpots.flatMap(b => b.drills).length} 題）、` +
    `關卡 ${seedData.missions.length}（${seedData.missions.flatMap(m => m.turns).length} 段對話）、動漫對照 ${seedData.animeLines.length}、讀解 ${passages.length} 篇（${passages.flatMap(p => p.questions).length} 題、${passages.flatMap(p => p.words).length} 個生字）、單字 ${wordItems.length}、聽解 ${listening.length}、考題 ${quiz.length}。錯誤 ${errors}，注意 ${issues.length - errors}`,
);
process.exitCode = errors ? 1 : 0;
