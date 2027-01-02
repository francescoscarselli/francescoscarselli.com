import test from 'node:test';
import assert from 'node:assert/strict';
import { altezza, leggiAccordo, nomeNota, notaDelGrado } from '../assets/js/stradella-core.js';
import {
  TASTIERE, altezzaSulManico, filaContiene, passiDelVoicing, tastiDellaNota, trovaVoicing
} from '../assets/js/voicing-core.js';

const TIPI = [
  '', '6', '6/9', 'maj7', 'maj9', 'maj7#11', 'maj7#5', 'add9',
  'min', 'min6', 'min7', 'min9', 'min11', 'min7b5', 'min(maj7)',
  '7', '9', '13', '7b9', '7#9', '7b5', '7#5', '7#11', '13b9', '7b9b13', '7alt',
  'dim7', 'aug', 'sus2', 'sus4', '7sus4', '9sus4',
  'maj13', 'min13', '11', '13#11', '13sus4', 'min11b5', '7b9#9'
];
const RADICI = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

const leggi = (testo) => leggiAccordo(testo, { lingua: 'en' });
const nomi = ({ note }) => note.map(({ nota }) => nomeNota(nota, 'lettere')).join(' ');
const famiglia = (testo, quale, tastiera) => trovaVoicing(leggi(testo), { tastiera })
  .filter((voicing) => voicing.famiglia === quale);
const elenco = (testo, quale, tastiera) => famiglia(testo, quale, tastiera).map(nomi);
const ogniVoicing = (prova) => {
  for (const tastiera of Object.keys(TASTIERE)) {
    for (const radice of RADICI) {
      for (const tipo of TIPI) {
        const accordo = leggi(radice + tipo);
        trovaVoicing(accordo, { tastiera })
          .forEach((voicing) => prova(voicing, { accordo, tastiera, sigla: `${radice}${tipo} ${voicing.famiglia} ${voicing.gradi}` }));
      }
    }
  }
};

test('le file della cromatica Do partono da C, C♯ e D, quelle della Si da B, C♯ e C', () => {
  const inizio = (tastiera) => [0, 1, 2, 3, 4].map(
    (fila) => [59, 60, 61, 62].filter((midi) => filaContiene(tastiera, fila, midi)).join()
  );
  assert.deepEqual(inizio('do'), ['60', '61', '59,62', '60', '61']);
  assert.deepEqual(inizio('si'), ['59,62', '61', '60', '59,62', '61']);
});

test('ogni nota della cromatica ha uno o due tasti, tre file distanti', () => {
  for (const tastiera of ['do', 'si']) {
    for (let midi = TASTIERE[tastiera].prima; midi <= TASTIERE[tastiera].ultima; midi += 1) {
      const file = tastiDellaNota(tastiera, midi).map(({ fila }) => fila);
      assert.ok(file.length === 1 || (file.length === 2 && file[1] - file[0] === 3), `${tastiera} ${midi}: ${file}`);
    }
  }
});

test('i tasti vicini sono sfalsati di mezzo passo', () => {
  const salto = (tastiera, a, b) => altezzaSulManico(tastiera, b) - altezzaSulManico(tastiera, a);
  assert.equal(salto('do', { fila: 0, midi: 60 }, { fila: 1, midi: 61 }), .5);
  assert.equal(salto('do', { fila: 1, midi: 61 }, { fila: 2, midi: 62 }), .5);
  assert.equal(salto('si', { fila: 2, midi: 60 }, { fila: 1, midi: 61 }), .5);
  assert.equal(salto('si', { fila: 1, midi: 61 }, { fila: 0, midi: 62 }), .5);
});

test('drop 2: i quattro rivolti', () => {
  assert.deepEqual(elenco('Cmaj7', 'drop2'), ['C G B E', 'E B C G', 'G C E B', 'B E G C']);
  assert.deepEqual(elenco('Dm7', 'drop2'), ['D A C F', 'F C D A', 'A D F C', 'C F A D']);
  assert.deepEqual(elenco('G7', 'drop2'), ['G D F B', 'B F G D', 'D G B F', 'F B D G']);
  assert.deepEqual(elenco('Bm7b5', 'drop2'), ['B F A D', 'D A B F', 'F B D A', 'A D F B']);
  assert.deepEqual(elenco('Cdim7', 'drop2')[0], 'C G♭ B♭♭ E♭');
});

test('drop 2: la nona prende il posto della fondamentale, la tredicesima della quinta', () => {
  assert.ok(elenco('Cmaj9', 'drop2').includes('E B D G'));
  assert.ok(elenco('G13', 'drop2').includes('F B E A'));
});

test('drop 2: le triadi diventano aperte', () => {
  assert.deepEqual(elenco('C', 'drop2'), ['C G E', 'E C G', 'G E C']);
});

test('rootless: dalla terza e dalla settima', () => {
  assert.deepEqual(elenco('Dm9', 'rootless'), ['F A C E', 'C E F A']);
  assert.deepEqual(elenco('G13', 'rootless'), ['B E F A', 'F A B E']);
  assert.deepEqual(elenco('Cmaj9', 'rootless'), ['E G B D', 'B D E G']);
  assert.deepEqual(elenco('G7b9', 'rootless'), ['B D F A♭', 'F A♭ B D']);
  assert.deepEqual(elenco('G7', 'rootless'), ['B D F A', 'F A B D', 'B E F A', 'F A B E']);
  assert.deepEqual(elenco('G7alt', 'rootless').slice(0, 2), ['B D♯ F A♯', 'F A♯ B D♯']);
  assert.deepEqual(elenco('Bm7b5', 'rootless'), ['D E F A', 'A D E F']);
  for (const tipo of ['', 'min', 'aug', 'sus4', 'dim7']) assert.deepEqual(elenco(`C${tipo}`, 'rootless'), []);
});

test('quartali: pile di quarte e So What', () => {
  assert.deepEqual(elenco('Dm7', 'quartali'), ['D G C F', 'D G C F A']);
  assert.deepEqual(elenco('Cmaj7', 'quartali'), ['B E A D', 'E A D G', 'E A D G B']);
  assert.deepEqual(elenco('C13', 'quartali'), ['B♭ E A D']);
  assert.deepEqual(elenco('C7alt', 'quartali'), ['E B♭ D♯ G♯']);
  assert.deepEqual(elenco('C7sus4', 'quartali'), ['G C F B♭']);
  assert.deepEqual(elenco('C7#9', 'quartali'), ['E B♭ D♯']);
  assert.deepEqual(elenco('C7b9', 'quartali'), []);
});

test('le quartali sono davvero per quarte, tranne la terza in cima al So What', () => {
  ogniVoicing(({ famiglia: quale, note }, { sigla }) => {
    if (quale !== 'quartali') return;
    const salti = note.slice(1).map(({ midi }, numero) => midi - note[numero].midi);
    if (salti.length === 4) assert.equal(salti.pop(), 4, sigla);
    assert.ok(salti.every((salto) => salto === 5 || salto === 6), sigla);
  });
});

test('in ogni tonalità i tasti suonano le note dichiarate, dentro la tastiera e a portata di mano', () => {
  ogniVoicing(({ note, tasti, doppi }, { accordo, tastiera, sigla }) => {
    const { prima, ultima, estensione } = TASTIERE[tastiera];
    assert.deepEqual(tasti.map(({ midi }) => midi), note.map(({ midi }) => midi), sigla);
    note.forEach(({ grado, nota, midi }, numero) => {
      assert.equal(midi % 12, altezza(notaDelGrado(accordo.radice, grado)), sigla);
      assert.equal(midi % 12, altezza(nota), sigla);
      assert.ok(midi >= prima && midi <= ultima, sigla);
      if (numero) assert.ok(midi > note[numero - 1].midi, sigla);
    });
    assert.ok(note[note.length - 1].midi - note[0].midi <= estensione, sigla);
    if (tastiera !== 'piano') {
      [...tasti, ...doppi].forEach(({ fila, midi }) => assert.ok(filaContiene(tastiera, fila, midi), sigla));
    }
    assert.equal(new Set(note.map(({ midi }) => midi % 12)).size, note.length, sigla);
  });
});

test('nessun voicing contiene note estranee: in più ci sono solo sesta, nona, undicesima e tredicesima', () => {
  ogniVoicing(({ aggiunte }, { sigla }) => {
    assert.ok(aggiunte.every(({ grado }) => ['6', '9', '11', '13'].includes(grado)), sigla);
  });
});

test('ogni accordo ha almeno un drop 2, e le alterazioni scritte nella sigla non spariscono', () => {
  for (const tipo of TIPI) assert.ok(elenco(`C${tipo}`, 'drop2').length >= 3, tipo);
  ogniVoicing(({ mancanti }, { sigla }) => {
    assert.ok(mancanti.every(({ grado }) => !/^[b#](5|9|11|13)$/.test(grado)), sigla);
  });
});

test('la nona minore viene segnalata', () => {
  const aspre = (testo) => famiglia(testo, 'drop2')
    .filter((voicing) => voicing.aspre.length).map(nomi);
  assert.deepEqual(aspre('Cmaj7'), ['B E G C']);
  assert.deepEqual(aspre('C7'), []);
});

test('sul pianoforte restano solo i voicing entro la decima', () => {
  assert.deepEqual(elenco('Dm7', 'quartali', 'piano'), ['D G C F']);
});

test('ascolto: prima il basso, poi le note dalla più grave', () => {
  const [voicing] = famiglia('Cmaj7', 'rootless');
  const passi = passiDelVoicing(voicing, leggi('C').radice);
  assert.ok(passi[0].voci.every(({ midi }) => midi % 12 === 0));
  assert.deepEqual(passi.slice(1).map(({ voci: [{ midi }] }) => midi), voicing.note.map(({ midi }) => midi));
  assert.ok(passi.every(({ dopo }, numero) => !numero || dopo > passi[numero - 1].dopo));
});
