// SPDX-License-Identifier: GPL-3.0-or-later
// El dialogo de marcador ofrece etiquetas rapidas: un clic rellena el texto
// del marcador sin tener que escribirlo en cada caso.
import { test, check, abrirVisor } from './visor.js'

test.beforeEach(async ({ page }) => {
  check('el visor se instancia y carga el modelo', await abrirVisor(page))
})

test('las etiquetas rapidas rellenan el texto al crear y al editar un marcador', async ({ page }) => {
  const flujo = await page.evaluate(async () => {
    const v = window.dentalViewer
    const dialog = document.getElementById('marker-dialog')
    const input = document.getElementById('marker-dialog-text')
    const toolButton = document.querySelector('[data-action="add-marker"]')

    // Abre el dialogo pulsando un punto real del modelo.
    if (toolButton.getAttribute('aria-pressed') !== 'true') toolButton.click()
    const canvas = v.renderer.domElement
    const rect = canvas.getBoundingClientRect()
    let picked = null
    for (const nx of [-0.4, -0.2, 0, 0.2, 0.4]) {
      for (const ny of [-0.3, -0.15, 0, 0.15, 0.3]) {
        const x = rect.left + (nx * 0.5 + 0.5) * rect.width
        const y = rect.top + (-ny * 0.5 + 0.5) * rect.height
        v.setPointer({ clientX: x, clientY: y })
        if (v.pick()) {
          picked = { x, y }
          break
        }
      }
      if (picked) break
    }
    const x = picked?.x ?? rect.left + rect.width / 2
    const y = picked?.y ?? rect.top + rect.height / 2
    const fire = (type) => canvas.dispatchEvent(
      new PointerEvent(type, { clientX: x, clientY: y, bubbles: true, button: 0 }),
    )
    fire('pointerdown')
    fire('pointerup')

    const labels = [...dialog.querySelectorAll('[data-marker-label]')].map((b) => b.textContent)
    const chip = dialog.querySelector('[data-marker-label="Micro Ant Der Coronal"]')
    chip.click()
    const trasPulsar = {
      value: input.value,
      pressed: chip.getAttribute('aria-pressed'),
      other: dialog.querySelector('[data-marker-label="Micro Ant Izq Coronal"]').getAttribute('aria-pressed'),
    }

    // Si se escribe otro texto, la etiqueta deja de estar seleccionada.
    input.value = 'texto propio'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    const trasEscribir = chip.getAttribute('aria-pressed')

    chip.click()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    const created = v.doc.markers[v.doc.markers.length - 1]
    // Copia el texto y la clase: editar despues el mismo marcador muta el objeto.
    const createdText = created?.text
    const createdKind = created?.kind

    // Editar con doble clic abre el mismo dialogo con la etiqueta marcada.
    const row = document.querySelector('#markers-list .marker-item .marker-text')
    row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    const edicion = {
      visible: dialog.hidden === false,
      title: document.getElementById('marker-dialog-title').textContent,
      value: input.value,
      pressed: dialog.querySelector('[data-marker-label="Micro Ant Der Coronal"]').getAttribute('aria-pressed'),
    }
    dialog.querySelector('[data-marker-label="Diseño final"]').click()
    dialog.querySelector('[data-marker-dialog="confirm"]').click()
    const updated = v.doc.markers.find((m) => m.id === created?.id)
    if (created) v.removeMarker(created.id)

    return {
      labels,
      trasPulsar,
      trasEscribir,
      created: createdText,
      createdKind,
      edicion,
      updated: updated?.text,
      updatedKind: updated?.kind,
      dialogHidden: dialog.hidden,
    }
  })

  check('el dialogo ofrece las 14 etiquetas rapidas',
    flujo.labels.length === 14 &&
    flujo.labels.includes('Micro Ant Der Coronal') &&
    flujo.labels.includes('Cilindros guía Ant') &&
    flujo.labels.includes('Tornillo respecto Modelo'),
    flujo.labels.join(' / '))
  check('pulsar una etiqueta rellena el texto y la marca como seleccionada',
    flujo.trasPulsar.value === 'Micro Ant Der Coronal' &&
    flujo.trasPulsar.pressed === 'true' &&
    flujo.trasPulsar.other === 'false',
    JSON.stringify(flujo.trasPulsar))
  check('escribir otro texto desmarca la etiqueta', flujo.trasEscribir === 'false')
  check('Enter confirma el marcador con el texto y la clase de la etiqueta',
    flujo.created === 'Micro Ant Der Coronal' && flujo.createdKind === 'screw' &&
    flujo.dialogHidden === true,
    `${flujo.created} / ${flujo.createdKind}`)
  check('el doble clic edita con el dialogo y la etiqueta seleccionada',
    flujo.edicion.visible === true &&
    flujo.edicion.title === 'Editar marcador' &&
    flujo.edicion.value === 'Micro Ant Der Coronal' &&
    flujo.edicion.pressed === 'true',
    JSON.stringify(flujo.edicion))
  check('al editar, otra etiqueta actualiza el texto y la clase del marcador',
    flujo.updated === 'Diseño final' && flujo.updatedKind === 'note' &&
    flujo.dialogHidden === true,
    `${flujo.updated} / ${flujo.updatedKind}`)
})
