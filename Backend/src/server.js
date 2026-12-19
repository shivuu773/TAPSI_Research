import { createApp } from './app.js';
import { config } from './config.js';
import { cleanup } from './db.js';

cleanup();
setInterval(cleanup, 60 * 60 * 1000).unref();

const app = createApp();

app.listen(config.PORT, () => {
  console.log(`TAPSI API on http://localhost:${config.PORT} (${config.NODE_ENV})`);
});