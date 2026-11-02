import { createGame } from '@sparkplay/sdk';
import assets from './asset-pack.json';
import manifest from './manifest.json';
import { scripts } from './scripts';

createGame({ parent: 'game', manifest, assets, scripts });
