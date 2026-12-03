import { TicketDistance } from '../../../../core/models/ticket.model';

export interface DistanceOption {
  value: TicketDistance;
  nameKey: string;
  descriptionKey: string;
}

export const DISTANCE_OPTIONS: readonly DistanceOption[] = [
  {
    value: 'NEAR',
    nameKey: 'student.distance.near.name',
    descriptionKey: 'student.distance.near.description',
  },
  {
    value: 'MEDIUM',
    nameKey: 'student.distance.medium.name',
    descriptionKey: 'student.distance.medium.description',
  },
  {
    value: 'FAR',
    nameKey: 'student.distance.far.name',
    descriptionKey: 'student.distance.far.description',
  },
];
