import { describe, expect, it } from 'vitest';
import { parseCsvQuiz } from '../../src/parsers/csvParser';
import {
  parseMoodleAiken,
  parseMoodleGift,
  parseMoodleXml,
} from '../../src/parsers/moodleParser';
import { detectTextFormat, parseQuizText } from '../../src/parsers/parserFactory';

describe('CSV parser', () => {
  it('parses semicolon CSV with option columns, quotes, and multiple answers', () => {
    const csv = [
      'question;optionA;optionB;optionC;correct;explanation;points',
      '"What is 2 + 2?";3;4;5;B;"Basic math";1',
      '"Select primes";2;3;4;"A|B";"2 and 3 are prime";2',
    ].join('\n');

    const res = parseCsvQuiz(csv, 'Math CSV');
    expect(res.errors).toEqual([]);
    expect(res.quiz?.title).toBe('Math CSV');
    expect(res.quiz?.questions).toHaveLength(2);
    expect(res.quiz?.questions[0].type).toBe('single');
    expect(res.quiz?.questions[1].type).toBe('multiple');
    if (res.quiz?.questions[1].type === 'multiple') {
      expect(res.quiz.questions[1].correctOptionIds).toEqual(['opt_1', 'opt_2']);
    }
  });

  it('reports line-numbered validation errors on invalid CSV rows', () => {
    const csv = 'question,optionA,optionB,correct\nValid?,Yes,No,A\nBad?,Yes,No,Z';
    const res = parseCsvQuiz(csv);
    expect(res.errors).toHaveLength(1);
    expect(res.errors[0].line).toBe(3);
  });
});

describe('Moodle parsers (XML, GIFT, Aiken)', () => {
  it('parses Moodle XML multichoice, truefalse, matching, and cloze', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <quiz>
      <question type="multichoice">
        <questiontext><text><![CDATA[<p>Capital of <strong>France</strong>?</p>]]></text></questiontext>
        <single>true</single>
        <answer fraction="100"><text>Paris</text></answer>
        <answer fraction="0"><text>Lyon</text></answer>
        <generalfeedback><text>Paris is the capital.</text></generalfeedback>
      </question>
      <question type="matching">
        <questiontext><text>Match languages</text></questiontext>
        <subquestion><text>Rust</text><answer><text>Systems</text></answer></subquestion>
        <subquestion><text>CSS</text><answer><text>Styling</text></answer></subquestion>
      </question>
      <question type="cloze">
        <questiontext><text>HTTP runs over {1:MC:=TCP~UDP}.</text></questiontext>
      </question>
    </quiz>`;

    const res = parseMoodleXml(xml, 'Moodle Exam');
    expect(res.errors).toEqual([]);
    expect(res.quiz?.questions).toHaveLength(3);
    expect(res.quiz?.questions[0].type).toBe('single');
    expect(res.quiz?.questions[0].prompt).toBe('Capital of **France**?');
    expect(res.quiz?.questions[1].type).toBe('matching');
    expect(res.quiz?.questions[2].type).toBe('cloze');
  });

  it('parses Moodle GIFT single, true/false, multiple weighted, and matching', () => {
    const gift = `
// Comment
::Q1:: 2 + 2 equals {=4 #Correct ~5}

The earth is flat. {F#It is spherical}

Pick even numbers {~%50%2 ~%50%4 ~%-100%3}

Match capitals {=France -> Paris =Japan -> Tokyo}
`;
    const res = parseMoodleGift(gift);
    expect(res.errors).toEqual([]);
    expect(res.quiz?.questions).toHaveLength(4);
    expect(res.quiz?.questions[0].type).toBe('single');
    expect(res.quiz?.questions[1].type).toBe('single');
    expect(res.quiz?.questions[2].type).toBe('multiple');
    expect(res.quiz?.questions[3].type).toBe('matching');
  });

  it('parses Moodle Aiken format and auto-detects via parserFactory', () => {
    const aiken = [
      'Which keyword declares a constant in JS?',
      'A. var',
      'B. const',
      'C. let',
      'ANSWER: B',
    ].join('\n');

    expect(detectTextFormat(aiken)).toBe('moodle-aiken');
    const res = parseQuizText(aiken, 'auto');
    expect(res.errors).toEqual([]);
    expect(res.detectedFormat).toBe('moodle-aiken');
    expect(res.quiz?.questions).toHaveLength(1);
    const forced = parseMoodleAiken(aiken);
    expect(forced.errors).toEqual([]);
  });
});
