import test from 'node:test';
import assert from 'node:assert/strict';
import {
  choiceCells,
  choiceLabel,
  normalizeNotation,
  parseInlineFormatting,
  parseMarkdownBlocks,
  toPlainText,
} from './markdown';

const scripts = (text: string) =>
  parseInlineFormatting(text)
    .filter((t) => t.script)
    .map((t) => `${t.script}:${t.text}`);

test('tables with stray empty separator cells still parse as tables', () => {
  for (const sep of ['| --- | --- | |', '|---|---||', '| :---: | :---: ']) {
    const [block] = parseMarkdownBlocks(`| Test | Value |\n${sep}\n| Na⁺ | 140 |`);
    assert.equal(block.type, 'table', sep);
    if (block.type === 'table') assert.deepEqual(block.rows, [['Na⁺', '140']]);
  }
});

test('table rows are padded to one width and surplus blank cells dropped', () => {
  const [block] = parseMarkdownBlocks('| A | B | |\n|---|---|---|\n| 1 |\n| 2 | 3 | |');
  assert.ok(block.type === 'table');
  assert.deepEqual(block.headers, ['A', 'B']);
  assert.deepEqual(block.rows, [['1', ''], ['2', '3']]);
});

test('sub/superscripts are split into script tokens', () => {
  assert.deepEqual(scripts('V_T, P_ip, H_2O, acid_B, K_{m}, V_max, I_K1'), [
    'sub:T', 'sub:ip', 'sub:2', 'sub:B', 'sub:m', 'sub:max', 'sub:K1',
  ]);
  assert.deepEqual(scripts('500/mm^3, Ca^{2+}, tRNA^Leu, 10^-9'), ['sup:3', 'sup:2+', 'sup:Leu', 'sup:-9']);
  assert.deepEqual(scripts('**GABA_A** agonist'), ['sub:A']);
});

test('blanks, dollar amounts and glossary links are left alone', () => {
  assert.deepEqual(scripts('Glu ________ Phe'), []);
  assert.equal(normalizeNotation('gave $1,000,000 to a $5 fund'), 'gave $1,000,000 to a $5 fund');
  assert.equal(parseInlineFormatting('[[T_4|T_4 level]]')[0].term, 't_4');
});

test('LaTeX and literal unicode escapes become readable text', () => {
  assert.equal(normalizeNotation('$\\uparrow$ | $\\downarrow$'), '↑ | ↓');
  assert.equal(normalizeNotation('($N=17\\%-21\\%$)'), '(N=17%-21%)');
  assert.equal(normalizeNotation('(\\u00b1 SEM)'), '(± SEM)');
  assert.equal(toPlainText('$P_{CO_2}$ and $\\text{HCO}_3^-$'), 'PCO₂ and HCO3-');
  assert.equal(normalizeNotation('$14\\ \\mu\\text{g/dL}$'), '14 µg/dL');
});

test('choice tables need one cell per heading', () => {
  const choices = [{ letter: 'A', text: '↑ | normal' }, { letter: 'B', text: '↓ | ↑' }];
  assert.deepEqual(choiceCells({ choices, choice_headers: ['PTH', 'Ca²⁺'] })?.rows, [['↑', 'normal'], ['↓', '↑']]);
  assert.equal(choiceCells({ choices, choice_headers: ['PTH'] }), null);
  assert.equal(choiceCells({ choices }), null);
  assert.equal(choiceLabel({ choices, choice_headers: ['PTH', 'Ca²⁺'] }, 'A'), '↑ / normal');
});

test('italic markers inside a bold glossary link do not leak', () => {
  assert.deepEqual(parseInlineFormatting('**[[cocci|*Coccidioides immitis*]]** grows'), [
    { text: 'Coccidioides immitis', term: 'cocci', bold: true },
    { text: ' grows' },
  ]);
});

test('italics nest inside bold, and allele stars are not italics', () => {
  assert.deepEqual(parseInlineFormatting('**caused by *Proteus*** or *E. coli*'), [
    { text: 'caused by ', bold: true },
    { text: 'Proteus', bold: true, italic: true },
    { text: ' or ' },
    { text: 'E. coli', italic: true },
  ]);
  assert.equal(toPlainText('ALDH2*2 and HLA-B*27'), 'ALDH2*2 and HLA-B*27');
});
