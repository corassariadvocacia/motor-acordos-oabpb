import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { conferirOcr, validarRegras } from '../src/motor.mjs';

const regras = JSON.parse(readFileSync(new URL('../regras.json', import.meta.url), 'utf8'));
const ex = (ocr) => [{ processo: '0993702-23.2026.4.05.8201', pje: { ocr } }];
const ok = { paginas_sem_texto: 5, paginas_ocr: 5, ocr_pendente: 0, numeros_divergentes: [] };
const tipos = (p) => p.map((x) => x.tipo);

test('ocr: regras trazem o bloco ocr vigente desde 30/11/2026 e validam', () => {
  assert.equal(regras.ocr.vigencia, '2026-11-30');
  assert.equal(regras.ocr.exige_ocr, true);
  assert.deepEqual(validarRegras(regras), []);
  assert.ok(validarRegras({ ...regras, ocr: { vigencia: '30/11/2026', exige_ocr: true } }).some((e) => /regras\.ocr/.test(e)));
});

test('ocr: autos sem resumo de OCR travam a minuta', () => {
  assert.deepEqual(tipos(conferirOcr(ex(undefined), '2026-11-30', regras)), ['ocr_ausente']);
});

test('ocr: antes da vigencia nao trava (casos antigos)', () => {
  assert.deepEqual(conferirOcr(ex(undefined), '2026-11-29', regras), []);
});

test('ocr: tudo lido e sem divergencia passa', () => {
  assert.deepEqual(conferirOcr(ex(ok), '2026-11-30', regras), []);
});

test('ocr: pagina sem OCR trava', () => {
  assert.deepEqual(tipos(conferirOcr(ex({ ...ok, paginas_ocr: 3, ocr_pendente: 2 }), '2026-11-30', regras)), ['ocr_pendente']);
  // mesmo com ocr_pendente zerado por engano, paginas_ocr < paginas_sem_texto trava
  assert.deepEqual(tipos(conferirOcr(ex({ ...ok, paginas_ocr: 4 }), '2026-11-30', regras)), ['ocr_pendente']);
});

test('ocr: numero divergente so passa conferido na imagem', () => {
  const div = { doc: '180242578', pagina: 1, numero: 'valor:50,84' };
  const o = { ...ok, numeros_divergentes: [div] };
  assert.deepEqual(tipos(conferirOcr(ex(o), '2026-11-30', regras)), ['ocr_numero_nao_conferido']);
  assert.deepEqual(conferirOcr(ex({ ...o, conferidos_manualmente: [{ ...div, lido: '50,84' }] }), '2026-11-30', regras), []);
  // conferencia sem o valor lido nao vale
  assert.deepEqual(tipos(conferirOcr(ex({ ...o, conferidos_manualmente: [{ ...div }] }), '2026-11-30', regras)), ['ocr_numero_nao_conferido']);
  // conferencia de outra pagina nao vale
  assert.deepEqual(tipos(conferirOcr(ex({ ...o, conferidos_manualmente: [{ ...div, pagina: 2, lido: '50,84' }] }), '2026-11-30', regras)), ['ocr_numero_nao_conferido']);
});

test('ocr: resumo malformado trava', () => {
  assert.deepEqual(tipos(conferirOcr(ex({ paginas_sem_texto: '5' }), '2026-11-30', regras)), ['ocr_invalido']);
});

test('ocr: paginas adiadas (escopo chave do hub, 02/12/2026) nao travam; pendente ainda trava', () => {
  assert.deepEqual(conferirOcr(ex({ ...ok, paginas_ocr: 3, ocr_adiado: 2 }), '2026-11-30', regras), []);
  assert.deepEqual(tipos(conferirOcr(ex({ ...ok, paginas_ocr: 2, ocr_adiado: 2 }), '2026-11-30', regras)), ['ocr_pendente']);
  assert.deepEqual(tipos(conferirOcr(ex({ ...ok, paginas_ocr: 3, ocr_adiado: 2, ocr_pendente: 1 }), '2026-11-30', regras)), ['ocr_pendente']);
  assert.deepEqual(tipos(conferirOcr(ex({ ...ok, ocr_adiado: -1 }), '2026-11-30', regras)), ['ocr_invalido']);
});
