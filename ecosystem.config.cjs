module.exports = {
  apps: [{
    name: 'ticketflow',
    script: './dist/index.js',
    instances: 1,
    exec_mode: 'fork',
    watch: false,
    env: {
      NODE_TLS_REJECT_UNAUTHORIZED: '0',
      NODE_ENV: 'production',
      PORT: '3011',
      DATABASE_URL: 'postgresql://ticketflow:Master12.com.br1@127.0.0.1:5432/ticketflow?sslmode=disable',
      WS_INTERNAL_URL: 'ws://127.0.0.1:3011/v2',
      VITE_WS_URL: 'wss://ticketflow.grupoopus.com/v2',
      WEBSOCKET_URL: 'ws://127.0.0.1:3011/v2',
      FORCE_WSS_HOST: '',
      WS_PATH: '/v2',
      PUBLIC_PROTOCOL: 'http',
      WS_TLS_INSECURE: '0',
      SESSION_SECRET: 'Opus@Ticketflow_Sess#2025!',
      JWT_SECRET: 'Opus@JWT_Ticketflow#2025!'
    },
    error_file: './logs/ticketflow-error.log',
    out_file: './logs/ticketflow-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true,
    autorestart: true,
    max_restarts: 10,
    min_uptime: '10s',
    restart_delay: 4000
  }]
};
