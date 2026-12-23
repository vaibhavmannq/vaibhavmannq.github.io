import './styles/world.css';
import { boot } from './app/boot';
import { mountStillsPage } from './app/stills';

boot()
  .then(() => undefined)
  .catch((error: unknown) => {
    // the manifest would not come, or something unexpected: the stills, which need neither the world's files nor a GPU
    console.error('The world failed to start.', error);
    mountStillsPage();
  });
