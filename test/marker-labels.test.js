// SPDX-License-Identifier: GPL-3.0-or-later
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MARKER_LABELS, markerKindForLabel } from '../src/marker-labels.js'

test('las etiquetas rapidas incluyen los 4 microtornillos en sus 2 vistas', () => {
  assert.equal(MARKER_LABELS.length, 14)
  assert.equal(new Set(MARKER_LABELS).size, MARKER_LABELS.length)
  for (const posicion of ['Ant Der', 'Ant Izq', 'Post Der', 'Post Izq']) {
    assert.ok(MARKER_LABELS.includes(`Micro ${posicion} Coronal`))
    assert.ok(MARKER_LABELS.includes(`Micro ${posicion} Sagital`))
  }
  for (const etiqueta of [
    'Micros/Raíces',
    'Diseño final',
    'Diseño final sobre modelo',
    'Cilindros guía Ant',
    'Cilindros guía Post',
    'Tornillo respecto Modelo',
  ]) {
    assert.ok(MARKER_LABELS.includes(etiqueta), etiqueta)
  }
})

test('cada etiqueta rapida fija su clase: micros tornillo, raices aviso y resto nota', () => {
  for (const etiqueta of MARKER_LABELS) {
    const esperado = etiqueta === 'Micros/Raíces'
      ? 'warning'
      : etiqueta.startsWith('Micro ') ? 'screw' : 'note'
    assert.equal(markerKindForLabel(etiqueta), esperado, etiqueta)
  }
  assert.equal(markerKindForLabel('texto propio'), null)
})
