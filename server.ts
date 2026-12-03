import 'dotenv/config';
import { createServerApp } from './server/app.ts';

const port = Number(process.env.PORT) || 3000;
const app = createServerApp({ enableTelegramPolling: true });

app.listen(port, '0.0.0.0', () => {
  console.log(`SyncroByt server listening on http://localhost:${port}`);
});
