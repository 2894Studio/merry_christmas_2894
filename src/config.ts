/* Textos y constantes editables de la carta. */
export const CONFIG = {
  /** Dígitos con los que se escribe el arbolito. */
  digits: '2894',
  coverKicker: 'Navidad 2026',
  tagline: 'Gracias por acompañarnos',
  /** Deseo de la página izquierda: letra script construida con los dígitos del arbolito.
   *  s = tamaño relativo · c = desplazamiento del centro (fracción del ancho útil) · g = distancia de línea base a la anterior (en tamaños de Navidad). */
  wish: [
    { t: 'Feliz', s: 0.78, c: 0.06, g: 0 },
    { t: 'Navidad', s: 1, c: 0, g: 0.82 }
  ],
  wishText: 'Feliz Navidad',
  /** Mensaje pequeño bajo el deseo (página izquierda). */
  message: 'Te deseamos un año nuevo lleno de nuevos descubrimientos tecnológicos, mejoras en tus procesos de trabajo y muchos nuevos proyectos que te permitan crecer a ti y a tu empresa.',
  signature: 'Equipo de 2894_'
} as const;

export const COLORS = {
  cloud: '#F7F8FA',
  sky: '#7DB7FF',
  cobalt: '#0A46FF',
  gray: '#E6E8EC',
  ink: '#0B0B0D',
  white: '#FFFFFF'
} as const;

/** Tipografía manuscrita del mensaje de la página derecha (incrustada, bold). */
export const MSG_FONT = '"Fuzzy Bubbles", "Comic Sans MS", cursive';
export const FONT_FAMILY = '"DM Sans", system-ui, sans-serif';
/** Script usado sólo como molde de las letras del deseo (incrustada en la página). */
export const HAND_FONT = '"Parisienne", "Snell Roundhand", "Brush Script MT", cursive';

/** Medidas de la hoja (unidades three) y de su textura. */
export const PAGE = { w: 2.4, h: 3.2, texW: 1024, texH: 1365 } as const;
