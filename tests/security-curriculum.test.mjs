import test from 'node:test';
import assert from 'node:assert/strict';
import { chapters, curriculum } from '../curriculum.js';
import { securityChapters, securityCurriculum } from '../security-curriculum.js';
import { createState, currentQuestion, finishQuiz, levelAvailable, nextQuestion, normalizeState, passedLevels, startQuiz, submitAnswer, unlocked } from '../engine.js';

test('security curriculum has unique IDs, valid questions and reachable prerequisites', () => {
  const chapterIds = new Set(chapters.map(chapter => chapter.id));
  for (const chapter of securityChapters) {
    assert(!chapterIds.has(chapter.id));
    chapterIds.add(chapter.id);
    assert(securityCurriculum.some(skill => skill.chapter === chapter.id));
  }
  const ids = new Set(curriculum.flatMap(skill => [skill.id, ...skill.levels.flatMap(level => level.questions.map(question => question.id))]));
  for (const skill of securityCurriculum) {
    assert(!ids.has(skill.id)); ids.add(skill.id);
    assert(securityChapters.some(chapter => chapter.id === skill.chapter));
    assert(skill.lesson.goal && skill.lesson.example && skill.lesson.points.length);
    for (const prerequisite of skill.prerequisites) assert(securityCurriculum.some(other => other.id === prerequisite && other.row < skill.row));
    assert.deepEqual(skill.levels.map(level => level.id), ['foundation', 'apply', 'synthesis']);
    for (const level of skill.levels) {
      assert(level.questions.length >= 5 && level.passScore > 0 && level.passScore <= 5);
      for (const question of level.questions) {
        assert(!ids.has(question.id)); ids.add(question.id);
        assert(question.text && question.explanation);
        if (question.type === 'blocks') {
          const blocks = new Set(question.blocks.map(block => block.id));
          assert.equal(blocks.size, question.blocks.length);
          assert(question.correctOrder.length >= 3);
          assert.equal(new Set(question.correctOrder).size, question.correctOrder.length);
          assert(question.correctOrder.every(id => blocks.has(id)));
        } else {
          assert(question.options.length >= 2);
          assert(Number.isInteger(question.correct) && question.correct >= 0 && question.correct < question.options.length);
        }
      }
    }
  }
});

test('every security topic and level can be completed through the engine', () => {
  let state = createState();
  for (const skill of securityCurriculum) {
    assert(unlocked(state, skill, securityCurriculum), `${skill.id} should be reachable`);
    for (const level of skill.levels) {
      assert(levelAvailable(state, skill, level.id));
      // Refill between quizzes to exercise progression without waiting for the real timer.
      state = startQuiz({ ...state, energy: 60, refillAt: null }, skill, securityCurriculum, 1700000000000, () => .37, level.id);
      for (let i = 0; i < 5; i++) {
        const { question } = currentQuestion(state, securityCurriculum);
        state = submitAnswer(state, question.type === 'blocks' ? question.correctOrder : question.correct, securityCurriculum, 1700000000000);
        state = nextQuestion(state);
      }
      state = finishQuiz(state);
    }
    assert.equal(passedLevels(state, skill), 3);
  }
});

test('clean desk starts beside account security and preserves prior progress', () => {
  const topic = securityCurriculum.find(skill => skill.id === 'sec-clean-desk');
  const accounts = securityCurriculum.find(skill => skill.id === 'sec-accounts');
  assert.equal(topic.chapter, accounts.chapter);
  assert.equal(topic.row, accounts.row);
  assert(unlocked(createState(), topic, securityCurriculum));
  assert.equal(startQuiz(createState(), topic, securityCurriculum, 1700000000000).active.skillId, topic.id);
  const oldSave = { ...createState(), progress: { 'sec-data:foundation': { passed: true, best: 5, lastScore: 5, attempts: 1 }, 'sec-clean-desk:foundation': { passed: true, best: 4, lastScore: 4, attempts: 1 } }, xp: 50, coins: 5 };
  const restored = normalizeState(oldSave, securityCurriculum, 1700000000000);
  assert.equal(restored.progress['sec-data:foundation'].passed, true);
  assert.equal(restored.xp, 50);
  assert.equal(restored.coins, 5);
  assert(unlocked(restored, topic, securityCurriculum));
  assert.equal(passedLevels(restored, topic), 1);
  assert(levelAvailable(restored, topic, 'apply'));
});
