import { transposeKey } from './keys';

export interface CapoOption {
  capo: number;
  /** The chord shapes the guitarist plays with this capo. */
  shapeKey: string;
}

/** Shapes a guitarist would play for each capo position, to sound in the target key. */
export function capoOptions(targetKey: string, maxCapo = 7): CapoOption[] {
  const options: CapoOption[] = [];
  for (let capo = 0; capo <= maxCapo; capo++) {
    options.push({ capo, shapeKey: transposeKey(targetKey, -capo) });
  }
  return options;
}

const FRIENDLY_SHAPES = ['G', 'C', 'D', 'A', 'E', 'Em', 'Am', 'Dm'];

/** Capo positions that let the guitarist use open-chord shapes, lowest capo first. */
export function suggestCapo(targetKey: string, friendlyShapes: string[] = FRIENDLY_SHAPES): CapoOption[] {
  return capoOptions(targetKey).filter((option) => friendlyShapes.includes(option.shapeKey));
}
