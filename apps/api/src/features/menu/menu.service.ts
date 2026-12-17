import { transact } from "../../../../../packages/database/repository";
import { readMenu } from "../../../../../packages/database/repository";
import { save, remove } from "../../../../../packages/shared/menu";
export const visibleMenu = async () =>
  (await readMenu()).filter((d) => d.available);
export const saveDish = (input: unknown) =>
  transact((s) => save(s, input), true);
export const removeDish = (id: string) => transact((s) => remove(s, id), true);
