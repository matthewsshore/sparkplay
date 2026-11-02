import { createGame } from '@sparkplay/sdk';
import manifest from './manifest.json';
import { scripts } from './scripts';

createGame({ parent: 'game', manifest, scripts });
