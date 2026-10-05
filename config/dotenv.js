import dotenv from "dotenv";

const result = dotenv.config();

if (result.error) {
    throw new Error(`Could not load .env file: ${result.error.message}`);
}

const envVars = result.parsed || {};

const envKeys = Object.keys(envVars).reduce((prev, key) => {
    prev[`process.env.${key}`] = JSON.stringify(envVars[key]);
    return prev;
}, {});

const envConfig = {
    env: envVars,
    envKeys,
};

export default envConfig;