// SPDX-License-Identifier: GPL-3.0-or-later
// Cubo de vistas y columna izquierda (Vistas, Herramientas y Corte).
import { test, check, abrirVisor, esMovil } from './visor.js'

test.beforeEach(async ({ page }) => {
  check('el visor se instancia y carga el modelo', await abrirVisor(page))
})

// Cubo de vistas: 6 caras, clic navega y resalta la vista activa.
test('cubo de vistas', async ({ page }) => {
  await page.evaluate(() => {
    const v = window.dentalViewer
    v.setSection({ enabled: true, plane: { point: [0, 0, 0], normal: [0, 0, 1] } })
    v.frameModel()
  })
  const cubeFaces = await page.evaluate(() =>
    [...document.querySelectorAll('#viewcube-inner [data-cube]')].map((b) => b.dataset.cube).sort().join(','))
  check('el cubo tiene las 6 caras', cubeFaces === 'derecha,frontal,inferior,izquierda,superior,trasera', cubeFaces)
  await page.evaluate(() => document.querySelector('#viewcube-inner [data-cube="superior"]').click())
  // En WebKit el primer frame tras el clic puede tardar mas que un toque fijo
  // (p. ej. con WebGL por software en CI). Se espera al estado real del cubo,
  // no a un tiempo, para no leer una cara activa que todavia es la anterior.
  await page.waitForFunction(() => {
    const v = window.dentalViewer
    const face = document.querySelector('#viewcube-inner [data-cube="superior"]')
    const inner = document.getElementById('viewcube-inner')
    return v.camera.position.y > v.controls.target.y &&
      face?.classList.contains('is-current') &&
      inner?.style.transform.startsWith('matrix3d(')
  }, null, { timeout: 15_000 })
  const cube = await page.evaluate(() => {
    const v = window.dentalViewer
    const above = v.camera.position.y > v.controls.target.y
    const current = document.querySelector('#viewcube-inner [data-cube="superior"]').classList.contains('is-current')
    const matrix = document.getElementById('viewcube-inner').style.transform.startsWith('matrix3d(')
    return { above, current, matrix }
  })
  check('clic en el cubo navega a la vista', cube.above === true)
  check('el cubo resalta la vista activa y rota con la camara',
    cube.current === true && cube.matrix === true,
    `activa=${cube.current} matriz=${cube.matrix}`)
})

// Colocar la camara desde codigo actualiza el cubo en el acto, sin esperar al
// siguiente frame pintado (que en WebKit con WebGL por software puede tardar).
test('el cubo refleja una vista programatica aunque no haya frames', async ({ page }) => {
  await page.evaluate(() => window.dentalViewer.renderer.setAnimationLoop(null))
  await page.evaluate(() => window.dentalViewer.setView('superior'))
  const cube = await page.evaluate(() => {
    const face = document.querySelector('#viewcube-inner [data-cube="superior"]')
    const inner = document.getElementById('viewcube-inner')
    return {
      current: face.classList.contains('is-current'),
      matrix: inner.style.transform.startsWith('matrix3d('),
    }
  })
  check('el cubo se actualiza al colocar la camara', cube.current && cube.matrix,
    `activa=${cube.current} matriz=${cube.matrix}`)
})

// Estetica de la columna izquierda: Vistas solo con iconos y los tres
// paneles con el mismo ancho estrecho.
test('columna izquierda: Vistas, Herramientas y Corte', async ({ page }, testInfo) => {
  test.skip(esMovil(testInfo), 'en movil la columna izquierda no se muestra')
  const columnas = await page.evaluate(() => {
    const px = (sel) => getComputedStyle(document.querySelector(sel)).width
    const etiquetas = [...document.querySelectorAll('#views-bar .btn-label')]
    return {
      vistas: px('#views-bar'),
      herramientas: px('#tools-bar'),
      corte: px('#panel'),
      etiquetas: etiquetas.length,
      ocultas: etiquetas.filter((el) => getComputedStyle(el).display === 'none').length,
    }
  })
  check('Vistas, Herramientas y Corte miden lo mismo (200 px)',
    columnas.vistas === '200px' && columnas.herramientas === '200px' && columnas.corte === '200px',
    `${columnas.vistas} / ${columnas.herramientas} / ${columnas.corte}`)
  check('Vistas es solo iconos (etiquetas ocultas)',
    columnas.etiquetas > 0 && columnas.ocultas === columnas.etiquetas,
    `${columnas.ocultas}/${columnas.etiquetas} ocultas`)
})

// En las vistas cenitales la camara mira en vertical. ArcballControls guarda
// `camera.up` como arriba LOCAL y lo rota con el cuaternion completo: si se
// cambia a Z para "arreglar" el balanceo, el primer pixel de arrastre mete un
// giro de ~180 grados y el modelo se vuelve loco. Aqui se vigila que el primer
// arrastre sea pequeno y que el arriba siga perpendicular a la mirada.
test('vistas superior e inferior: el primer arrastre no da un salto', async ({ page }) => {
  // La inercia de Arcball puede empezar tarde si el runner va cargado y colarse
  // en el arrastre siguiente. Se espera a que el cuaternion no cambie durante
  // tres frames seguidos, no a un tiempo fijo.
  const esperarQuieto = () => page.evaluate(() => new Promise((resolve) => {
    const v = window.dentalViewer
    let prev = v.camera.quaternion.toArray()
    let quietos = 0
    const tick = () => {
      const q = v.camera.quaternion.toArray()
      if (q.every((n, i) => Math.abs(n - prev[i]) < 1e-6)) quietos += 1
      else quietos = 0
      prev = q
      if (quietos >= 3) resolve()
      else requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }))
  const estado = () => page.evaluate(() => {
    const v = window.dentalViewer
    const c = v.camera
    const direction = new c.position.constructor()
    c.getWorldDirection(direction)
    const r = v.renderer.domElement.getBoundingClientRect()
    return {
      up: c.up.toArray(),
      forward: direction.toArray(),
      quaternion: c.quaternion.toArray(),
      zoom: c.zoom,
      center: { x: r.left + r.width / 2, y: r.top + r.height / 2 },
    }
  })
  const dot = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0)
  const grados = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(dot(a, b)))) * 180 / Math.PI

  for (const vista of ['superior', 'inferior']) {
    await page.evaluate((name) => window.dentalViewer.setView(name), vista)
    await esperarQuieto()
    const antes = await estado()

    // Arrastre horizontal corto (8 px), como el primer gesto al mover el modelo.
    await page.mouse.move(antes.center.x, antes.center.y)
    await page.mouse.down()
    await page.mouse.move(antes.center.x + 8, antes.center.y)
    // Arcball solo arranca la inercia si se suelta antes de 120 ms desde el
    // ultimo movimiento. Con esta pausa se mide el primer arrastre, no el giro
    // extra de un "flick", que depende del ritmo del runner.
    await page.waitForTimeout(150)
    await page.mouse.up()
    await esperarQuieto()
    const trasArrastre = await estado()
    const giro = grados(antes.quaternion, trasArrastre.quaternion)

    check(`${vista}: el primer arrastre no pega un salto`, giro < 20,
      `${giro.toFixed(1)} grados por 8 px (mirada ${antes.forward.map((n) => n.toFixed(2))} -> ${trasArrastre.forward.map((n) => n.toFixed(2))})`)
    check(`${vista}: el arriba sigue perpendicular a la mirada`,
      Math.abs(dot(trasArrastre.up, trasArrastre.forward)) < 0.05,
      `up=${trasArrastre.up.map((n) => n.toFixed(2))} mirada=${trasArrastre.forward.map((n) => n.toFixed(2))}`)

    // El zoom no debe cambiar la orientacion. `page.mouse.wheel` no existe en
    // WebKit movil (un dispositivo tactil no tiene rueda), asi que el evento
    // se lanza sobre el lienzo, que es lo que escucha ArcballControls.
    await page.evaluate(({ x, y }) => {
      window.dentalViewer.renderer.domElement.dispatchEvent(new WheelEvent('wheel', {
        deltaY: -240,
        clientX: x,
        clientY: y,
        bubbles: true,
        cancelable: true,
      }))
    }, trasArrastre.center)
    await esperarQuieto()
    const trasZoom = await estado()
    check(`${vista}: el zoom acerca sin cambiar la orientacion`,
      trasZoom.zoom > trasArrastre.zoom &&
      Math.abs(dot(trasArrastre.quaternion, trasZoom.quaternion)) > 1 - 1e-4,
      `zoom ${trasArrastre.zoom.toFixed(2)} -> ${trasZoom.zoom.toFixed(2)}`)
  }
})

// Al desplazar con el boton derecho, Arcball deja la matriz de su gizmo en la
// pose del ultimo gesto. Si despues se pulsa una vista, `makeGizmos()` recoloca
// el gizmo pero no actualiza su matriz, y el siguiente zoom o desplazamiento
// parte de la pose vieja: el modelo pega un salto. Aqui se comprueba que tras
// un desplazamiento y una vista, el zoom no descentra la pieza y que el
// siguiente desplazamiento sigue exactamente al raton.
test('tras desplazar y pulsar una vista, zoom y desplazamiento no dan saltos', async ({ page }) => {
  const estado = () => page.evaluate(() => {
    const v = window.dentalViewer
    const c = v.camera
    const centro = v.model.bounds.getCenter(new c.position.constructor())
    const ndc = centro.clone().project(c)
    const r = v.renderer.domElement.getBoundingClientRect()
    return {
      quaternion: c.quaternion.toArray(),
      zoom: c.zoom,
      model: {
        x: r.left + ((ndc.x + 1) / 2) * r.width,
        y: r.top + ((1 - ndc.y) / 2) * r.height,
      },
      center: { x: r.left + r.width / 2, y: r.top + r.height / 2 },
    }
  })
  const dot = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0)
  const desplazar = async (dx, dy) => {
    const { center } = await estado()
    await page.mouse.move(center.x, center.y)
    await page.mouse.down({ button: 'right' })
    await page.mouse.move(center.x + dx, center.y + dy)
    await page.mouse.up({ button: 'right' })
    await page.waitForTimeout(300)
  }
  // `page.mouse.wheel` falla en WebKit movil: el evento se lanza en la pagina.
  const zoom = () => page.evaluate(() => {
    const v = window.dentalViewer
    const r = v.renderer.domElement.getBoundingClientRect()
    v.renderer.domElement.dispatchEvent(new WheelEvent('wheel', {
      deltaY: -240,
      clientX: r.left + r.width / 2,
      clientY: r.top + r.height / 2,
      bubbles: true,
      cancelable: true,
    }))
  })

  for (const vista of ['frontal', 'isometrica']) {
    await page.evaluate(() => window.dentalViewer.setView('isometrica'))
    await page.waitForTimeout(300)
    // Desplazamiento previo: deja la matriz interna del gizmo en otra pose.
    await desplazar(60, 40)
    await page.evaluate((name) => window.dentalViewer.setView(name), vista)
    await page.waitForTimeout(500)

    const antes = await estado()
    await zoom()
    await page.waitForTimeout(400)
    const trasZoom = await estado()
    check(`${vista}: tras desplazar, el zoom no descentra el modelo`,
      Math.abs(trasZoom.model.x - antes.model.x) < 1 &&
      Math.abs(trasZoom.model.y - antes.model.y) < 1,
      `${antes.model.x.toFixed(1)},${antes.model.y.toFixed(1)} -> ${trasZoom.model.x.toFixed(1)},${trasZoom.model.y.toFixed(1)}`)
    check(`${vista}: el zoom no gira la camara`,
      Math.abs(dot(antes.quaternion, trasZoom.quaternion)) > 1 - 1e-4)

    await desplazar(40, 20)
    const trasPan = await estado()
    check(`${vista}: tras una vista, el desplazamiento sigue al raton`,
      Math.abs(trasPan.model.x - trasZoom.model.x - 40) < 1.5 &&
      Math.abs(trasPan.model.y - trasZoom.model.y - 20) < 1.5,
      `${(trasPan.model.x - trasZoom.model.x).toFixed(1)},${(trasPan.model.y - trasZoom.model.y).toFixed(1)} por 40,20`)
    check(`${vista}: el desplazamiento no gira la camara`,
      Math.abs(dot(trasZoom.quaternion, trasPan.quaternion)) > 1 - 1e-6)
  }
})
