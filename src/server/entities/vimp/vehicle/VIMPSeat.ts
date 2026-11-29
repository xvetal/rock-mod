import { VehicleSeat } from "../../common/vehicle/IVehicle";

/** VIMP numbers seats natively: driver -1, passengers from 0, 255 = no seat. */
const VIMP_NO_SEAT = 255;

/** rock-mod seat (driver 0, passengers from 1) → VIMP seat. */
export function toVimpSeat(seat: number): number {
  return seat === VehicleSeat.NONE ? VIMP_NO_SEAT : seat - 1;
}

/** VIMP seat → rock-mod seat (driver 0, passengers from 1). */
export function fromVimpSeat(seat: number): number {
  return seat === VIMP_NO_SEAT ? VehicleSeat.NONE : seat + 1;
}
