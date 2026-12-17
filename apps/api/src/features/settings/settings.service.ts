import { transact } from "../../../../../packages/database/repository";
import { configure } from "../../../../../packages/shared/settings";
export const updateSettings = (input: unknown) =>
  transact((s) => configure(s, input), true);
