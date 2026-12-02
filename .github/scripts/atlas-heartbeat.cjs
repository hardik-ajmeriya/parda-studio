// Daily heartbeat to MongoDB Atlas from GitHub Actions, so the free cluster stays active
// even if the Render API is down. Writes { _id: 'github-actions', at } to the "heartbeats" collection.
const { MongoClient } = require('mongodb');

const uri = process.env.MONGO_URI;
const dbName = process.env.MONGO_DB_NAME || 'parda_studio';
const mask = (u) => u.replace(/^(mongodb(?:\+srv)?:\/\/[^:/@]+):([^@]*)@/i, '$1:****@');

(async () => {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 30000, appName: 'parda-keep-alive' });
  try {
    await client.connect();
    const hasDbInUri = /^mongodb(?:\+srv)?:\/\/[^/]+\/[^?]+/.test(uri);
    const db = hasDbInUri ? client.db() : client.db(dbName);
    await db.command({ ping: 1 });
    const at = new Date();
    await db.collection('heartbeats').updateOne({ _id: 'github-actions' }, { $set: { at }, $inc: { count: 1 } }, { upsert: true });
    const api = await db.collection('heartbeats').findOne({ _id: 'api' });
    console.log(`Atlas heartbeat written to ${db.databaseName} at ${at.toISOString()}`);
    console.log(api ? `Last heartbeat from the API: ${api.at.toISOString()}` : 'No heartbeat from the API yet.');
  } catch (err) {
    console.error(`Atlas heartbeat failed for ${mask(uri)}: ${err.message}`);
    console.error('Check the MONGO_URI secret and that Atlas Network Access allows 0.0.0.0/0.');
    process.exitCode = 1;
  } finally {
    await client.close().catch(() => {});
  }
})();
