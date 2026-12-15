/** State of a tyre set by `IVehicle.setTyreState`. */
export type VehicleTyreState = "intact" | "flat" | "rim";

/**
 * Part damage a script set on a vehicle. Tyres and wheels use the game's tyre index (0-5, 45, 47):
 * on 4 wheels tyres 0, 1, 4, 5 are the wheels, on 2 wheels 0 and 4.
 */
export interface IVehiclePartDamage {
  readonly brokenDoors: readonly number[];
  readonly tyres: Readonly<Record<number, "flat" | "rim">>;
  /** Tyre indices of removed wheels. */
  readonly removedWheels: readonly number[];
  readonly removedWindows: readonly number[];
  readonly removedBumpers: { readonly front: boolean; readonly rear: boolean };
  /** Paint wear 0-1, `null` keeps the model's own. */
  readonly envEffScale: number | null;
}
