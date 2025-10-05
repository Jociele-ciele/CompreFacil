require('dotenv').config();
const express = require('express');
const routes = require('./routes');
const amqp = require('./amqp');

const app = express();
app.use(express.json());
app.use('/', routes);

const port = process.env.PORT || 3000;

async function start() {
  // aplicar migrations
  const migrate = require('./migrate');
  await migrate();

  await amqp.connect();

  app.listen(port, () => console.log(`Payment service listening on ${port}`));
}

start().catch(err => {
  console.error('Failed to start service', err);
  process.exit(1);
});

