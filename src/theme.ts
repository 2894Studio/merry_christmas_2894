import { COLORS } from './config';

/** Tema de los dígitos del trineo, los renos, las guirnaldas y el suelo.
 *  Claro (tarjeta 3D): cobalt/sky/ink sobre papel blanco. Oscuro (experiencia sobre fondo cobalt): el mismo reparto de luces y sombras,
 *  pero en tonos claros para que se lean sobre el azul. Se elige al empaquetar (`define: __DARK__`). */
declare const __DARK__: boolean | undefined;
export const DARK = typeof __DARK__ !== 'undefined' && __DARK__;

export const C = DARK
  ? { cobalt: '#E6EFFF', sky: '#FFFFFF', ink: '#7AA2FF', far: '#8DB1FF', hill: '#0732C8', hillBody: '#9CC3FF', hillShade: '#4F83FF' }
  : { cobalt: COLORS.cobalt, sky: COLORS.sky, ink: COLORS.ink, far: COLORS.sky, hill: '#CCE1FC', hillBody: COLORS.sky, hillShade: COLORS.cobalt };
