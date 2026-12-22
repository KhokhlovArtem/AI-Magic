import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const template = readFileSync(new URL('../.github/pull_request_template.md', import.meta.url), 'utf8');
const questions = template.match(/^## .+$/gm);

export function checkDescription(body) {
  const text = (body ?? '').replace(/<!--[\s\S]*?(?:-->|$)/g, '').replace(/\r\n?/g, '\n');
  const sections = text.split(/^(?=##?\s)/m).map(section => section.trim().split('\n'));
  const errors = [];
  let previous = -1;
  for (const question of questions) {
    const index = sections.findIndex(([title]) => title.trim() === question);
    if (index === -1) {
      errors.push(`Верните заголовок «${question}».`);
      continue;
    }
    if (index < previous) errors.push('Сохраните порядок вопросов из шаблона.');
    previous = index;
    const answer = sections[index].slice(1).join('\n').trim();
    if (!/[\p{L}\p{N}]/u.test(answer) || /^(?:todo|tbd|n\/a|ответ|заполнить)[.!…]*$/iu.test(answer)) {
      errors.push(`Добавьте ответ на вопрос «${question.slice(3)}».`);
    }
  }
  return [...new Set(errors)];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const errors = checkDescription(event.pull_request.body);
  for (const error of errors) console.error(`::error::${error}`);
  if (errors.length) process.exitCode = 1;
  else console.log('Все пять разделов описания PR заполнены.');
}
