// A factory is the pillars set up for one kind of work: who does it, how it moves, and the rows it is held to. Software is the default.
// Its parts are called what a room in Agently calls them. test/standard.test.mjs keeps the rows and STANDARD.md the same.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const FACTORY = fileURLToPath(new URL('../factories/software/', import.meta.url));
export const { roles, workTypes, standard: ROWS } = JSON.parse(fs.readFileSync(`${FACTORY}factory.json`, 'utf8'));
