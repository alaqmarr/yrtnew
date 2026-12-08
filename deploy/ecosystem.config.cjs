const path = require("path");

module.exports = {
  apps: [
    {
      name: "yrt",
      cwd: path.resolve(__dirname, ".."),
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3679 -H 0.0.0.0",
      env: {
        NODE_ENV: "production",
        PORT: "3679",
        REDIS_URL: "redis://127.0.0.1:13535",
      },
      max_memory_restart: "512M",
      autorestart: true,
    },
  ],
};
