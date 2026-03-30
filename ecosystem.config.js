module.exports = {
  apps: [
    {
      name: 'syu9121-backend',
      cwd: './backend',
      script: 'dist/src/main.js',
      instances: 1,
      exec_mode: 'fork',
      // 환경변수는 .env 파일에서 로드 (보안)
      env_file: '.env',
      error_file: '../logs/backend-err.log',
      out_file: '../logs/backend-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      max_memory_restart: '500M',
      env: {
        NODE_ENV: 'production',
      },
    },
    // 프론트 배포: `cd frontend && npm run build` 후 `pm2 restart syu9121-frontend`
    // 루트 layout `revalidate=0`으로 HTML 장기 캐시 방지(옛 HTML→없는 청크 요청 시 500)
    {
      name: 'syu9121-frontend',
      cwd: './frontend',
      script: 'node_modules/.bin/next',
      args: 'start -p 4022',
      instances: 1,
      exec_mode: 'fork',
      error_file: '../logs/frontend-err.log',
      out_file: '../logs/frontend-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      max_memory_restart: '500M',
      env: {
        NODE_ENV: 'production',
        PORT: 4022,
      },
    },
  ],
};




