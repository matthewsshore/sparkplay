import { createGame } from '@sparkplay/sdk';
import assets from './asset-pack.json';
import manifest from './manifest.json';

createGame({ parent: 'game', manifest, assets });
