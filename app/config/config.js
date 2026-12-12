
const config = {
    APP_DB_HOST: process.env.APP_DB_HOST || "127.0.0.1",
    APP_DB_USER: process.env.APP_DB_USER || "nodeapp",
    APP_DB_PASSWORD: process.env.APP_DB_PASSWORD,
    APP_DB_NAME: process.env.APP_DB_NAME || "STUDENTS"
};

if (!config.APP_DB_PASSWORD) {
    throw new Error("APP_DB_PASSWORD is not configured.");
}

console.log("[CONFIG] Using environment variables.");
console.log("[CONFIG] Database host:", config.APP_DB_HOST);
console.log("[CONFIG] Database name:", config.APP_DB_NAME);
console.log("[CONFIG] Database user:", config.APP_DB_USER);

module.exports = config;
