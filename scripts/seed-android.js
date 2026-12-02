#!/usr/bin/env node
/**
 * Restart the debug app with demo armies + characters.
 *
 *   npm run seed:android
 *   npm run seed:android -- emulator-5556
 *   ANDROID_SERIAL=R5CWB01VAFY npm run seed:android
 */
const {spawnSync} = require('child_process');

const PACKAGE = 'bobs.armytracker';
const ACTIVITY = `${PACKAGE}/.MainActivity`;
const serial = process.argv[2] || process.env.ANDROID_SERIAL;

function adb(args) {
  const full = serial ? ['-s', serial, ...args] : args;
  const result = spawnSync('adb', full, {encoding: 'utf8', stdio: 'inherit'});
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

adb(['shell', 'am', 'force-stop', PACKAGE]);
adb([
  'shell',
  'am',
  'start',
  '-n',
  ACTIVITY,
  '-a',
  'android.intent.action.MAIN',
  '--ez',
  'seed_demo',
  'true',
]);

console.log(
  serial
    ? `Seeded demo data on ${serial}`
    : 'Seeded demo data (default adb device)',
);
