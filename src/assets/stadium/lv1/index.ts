import north from './north.png';
import northeast from './northeast.png';
import east from './east.png';
import southeast from './southeast.png';
import south from './south.png';
import southwest from './southwest.png';
import west from './west.png';
import northwest from './northwest.png';
import pitch from './pitch.png';
import type { StandSector } from '../../../engine/economy';

export const STADIUM_LV1_STANDS: Record<StandSector, string> = {
  north,
  northeast,
  east,
  southeast,
  south,
  southwest,
  west,
  northwest,
};

export const STADIUM_LV1_PITCH = pitch;
