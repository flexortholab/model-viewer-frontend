// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Etiquetas rapidas del dialogo de marcador: los textos que el laboratorio
 * repite en cada caso para los pasos de microtornillos y diseno. Se ofrecen
 * como botones para no tener que escribirlos cada vez.
 */
export const MARKER_LABELS = [
  'Micro Ant Der Coronal',
  'Micro Ant Der Sagital',
  'Micro Ant Izq Coronal',
  'Micro Ant Izq Sagital',
  'Micro Post Der Coronal',
  'Micro Post Der Sagital',
  'Micro Post Izq Coronal',
  'Micro Post Izq Sagital',
  'Micros/Raíces',
  'Diseño final',
  'Diseño final sobre modelo',
  'Cilindros guía Ant',
  'Cilindros guía Post',
  'Tornillo respecto Modelo',
]

/**
 * Clase automatica segun la etiqueta rapida: micros en morado (tornillo),
 * Micros/Raíces en rojo (aviso) y el resto en verde (nota). Devuelve null si
 * el texto no es una de las etiquetas rapidas.
 */
export function markerKindForLabel(label) {
  if (!MARKER_LABELS.includes(label)) return null
  if (label === 'Micros/Raíces') return 'warning'
  if (label.startsWith('Micro ')) return 'screw'
  return 'note'
}
