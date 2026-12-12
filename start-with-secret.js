
const AWS = require('aws-sdk');
const { spawn } = require('child_process');

async function start() {
    const client = new AWS.SecretsManager({
        region: 'us-east-1',
        credentials: new AWS.EC2MetadataCredentials()
    });

    const result = await client.getSecretValue({
        SecretId: 'Mydbsecret'
    }).promise();

    const secret = JSON.parse(result.SecretString);

    for (const key of ['host', 'user', 'password', 'db']) {
        if (!secret[key]) {
            throw new Error(`Missing secret field: ${key}`);
        }
    }

    process.env.APP_DB_HOST = secret.host;
    process.env.APP_DB_USER = secret.user;
    process.env.APP_DB_PASSWORD = secret.password;
    process.env.APP_DB_NAME = secret.db;
    process.env.APP_PORT = '80';

    console.log('Database credentials retrieved from Secrets Manager.');
    console.log('Database host:', secret.host);
    console.log('Database name:', secret.db);

    const app = spawn('/usr/bin/npm', ['start'], {
        env: process.env,
        stdio: 'inherit'
    });

    app.on('error', error => {
        console.error(error.message);
        process.exit(1);
    });

    app.on('exit', code => {
        process.exit(code === null ? 1 : code);
    });
}

start().catch(error => {
    console.error('Application startup failed:', error.message);
    process.exit(1);
});
