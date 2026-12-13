/** Text descriptions of plot objects, for the object list and screen readers (UI-04). */
import { formatDirection, formatLat, formatLon, type AngleFormat } from '../geo/angles';
import { POINT_KINDS, type PlotObject } from './model';

export function describe(o: PlotObject, fmt: AngleFormat = 'dm'): { title: string; detail: string } {
  const time = o.time ? `${o.time} ` : '';
  switch (o.type) {
    case 'line':
      return {
        title: `${time}Line ${formatDirection(o.course)}`.trim(),
        detail: `${o.distance.toFixed(1)} nm from ${formatLat(o.start.lat, fmt)} ${formatLon(o.start.lon, fmt)}`,
      };
    case 'circle':
      return {
        title: `${time}Circle ${o.radius.toFixed(1)} nm`.trim(),
        detail: `Center ${formatLat(o.center.lat, fmt)} ${formatLon(o.center.lon, fmt)}`,
      };
    case 'point': {
      const name = POINT_KINDS.find((k) => k.value === o.kind)?.label ?? o.kind;
      return {
        title: `${time}${name}${o.note ? ` ${o.note}` : ''}`.trim(),
        detail: `${formatLat(o.pos.lat, fmt)} ${formatLon(o.pos.lon, fmt)}`,
      };
    }
  }
}
