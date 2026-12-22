import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { checkDescription } from '../scripts/check-pr-description.mjs';

const template = readFileSync(new URL('../.github/pull_request_template.md', import.meta.url), 'utf8');
const questions = [
  'Что конкретно попросили сделать?',
  'Как это работало раньше?',
  'Как должно работать теперь?',
  'Какие части приложения затрагиваются?',
  'Как автор проверил результат?'
];
const answers = [
  'Показать игроку, сколько монет не хватает до покупки.',
  'Игрок видел только сообщение о нехватке монет.',
  'При цене 200 и балансе 150 игрок увидит, что не хватает 50 монет.',
  'Меняется текст в магазине. Покупки и прогресс сохраняются.',
  'Открыл магазин со 150 монетами. Увидел подсказку про 50 монет.'
];
const sections = questions.map((question, i) => `## ${question}\n\n${answers[i]}`);

test('шаблон содержит пять вопросов в нужном порядке, подсказки не считаются ответами', () => {
  assert.deepEqual(template.match(/^## .+$/gm), questions.map(question => `## ${question}`));
  assert.equal(checkDescription(template).length, 5);
  assert.equal(checkDescription(null).length, 5);
});

test('заполненное описание проходит с подсказками и без них', () => {
  assert.deepEqual(checkDescription(sections.join('\n\n')), []);
  let i = 0;
  const filled = template.replace(/^## .+$/gm, title => `${title}\n\n${answers[i++]}`);
  assert.deepEqual(checkDescription(filled.replaceAll('\n', '\r\n')), []);
});

test('проверка указывает на конкретный пропущенный вопрос или пустой ответ', () => {
  for (const [i, question] of questions.entries()) {
    for (const replacement of ['', `## ${question}\n<!-- подсказка -->`, `## ${question}\n…`, `## ${question}\nTODO`]) {
      const errors = checkDescription(sections.with(i, replacement).join('\n\n'));
      assert.equal(errors.length, 1);
      assert.ok(errors[0].includes(question));
    }
  }
});

test('порядок вопросов обязателен, текст другого раздела не заменяет ответ', () => {
  assert.ok(checkDescription(sections.toReversed().join('\n\n')).length);
  const body = sections.join('\n\n').replace(answers[4], '## Примечание\nДополнительный текст');
  assert.equal(checkDescription(body).length, 1);
});
