import { type IConsoleManager } from "../common/IConsoleManager";
import { reportUnsupportedOnce } from "../../internal/reportUnsupported";

/**
 * Console over `console.*`, which VIMP prints to the game console (F8).
 * `save`/`saveAsync` are ignored: VIMP has no console log file. The console cannot be cleared from scripts.
 */
export class VIMPConsoleManager implements IConsoleManager {
  public logInfo(message: string): void {
    console.info(message);
  }

  public logWarning(message: string): void {
    console.warn(message);
  }

  public logError(message: string): void {
    console.error(message);
  }

  public logFatal(message: string): void {
    console.error(`[FATAL] ${message}`);
  }

  public clear(): void {
    reportUnsupportedOnce("console:clear", "VIMPConsoleManager.clear(): VIMP scripts cannot clear the console.");
  }

  public reset(): void {
    reportUnsupportedOnce("console:reset", "VIMPConsoleManager.reset(): VIMP scripts cannot reset the console.");
  }
}
