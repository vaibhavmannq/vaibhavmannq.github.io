/// <reference types="node" />
// The wind's clearance floor (spec 2026-12-10 §2.4, T6): bakes public/world/journey/clear.bin from the route's table
// and every solid thing's points. Run after any change to the route's keys or the world's solid things:
// npm run journey (the unit tests fail on a stale bake).
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { bakeClear, encodeClear, keysHash } from '../../src/journey/clear';
import { buildTable } from '../../src/journey/flight';
import { flightKeys, lightFlow, uOfAt } from '../../src/journey/flightPath';
import { STOPS } from '../../src/journey/stops';
import { buildTrack } from '../../src/journey/timeline';
import { loadWorldHeights, loadWorldObstacles } from './obstacles';

it('bakes the clearance floor', () => {
  const heightAt = loadWorldHeights();
  const track = buildTrack(STOPS);
  const keys = flightKeys();
  const table = buildTable(keys, heightAt, (at) => uOfAt(track, at), 0.5, lightFlow(track));
  const records = bakeClear(table, loadWorldObstacles(), heightAt);
  const buf = encodeClear(records, keysHash(keys));
  mkdirSync('public/world/journey', { recursive: true });
  writeFileSync('public/world/journey/clear.bin', new Uint8Array(buf));
  console.log(`clear.bin: ${records.length} bins, ${(buf.byteLength / 1024).toFixed(1)} kB`);
}, 600000);
