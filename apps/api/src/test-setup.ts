// Runs before every API test file, before any import is evaluated.
// The env check runs when AppModule is imported, so the required values are set here.
// Tests that need a real database override DB_MODULE_OPTIONS with an in-memory MongoDB.
process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:1/';
process.env.LOG_LEVEL = 'silent';
