import { readFileSync, writeFileSync } from "node:fs";

const path = (name: string) => new URL(`../../data/${name}`, import.meta.url);

export const readData = <T>(name: string): T => JSON.parse(readFileSync(path(name), "utf8")) as T;
export const writeData = (name: string, value: unknown) =>
  writeFileSync(path(name), JSON.stringify(value, null, 2) + "\n");
