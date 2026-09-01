const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const rootDir = path.join(__dirname, '..');

// 1. 从 .env 读取 NPM_TOKEN
const envPath = path.join(rootDir, '.env');
if (!fs.existsSync(envPath)) {
  console.error('✗ 未找到 .env 文件，请复制 .env.example 为 .env 并填入 NPM_TOKEN');
  process.exit(1);
}

const envContent = fs.readFileSync(envPath, 'utf-8');
const match = envContent.match(/^NPM_TOKEN\s*=\s*(.*)\s*$/m);
if (!match) {
  console.error('✗ .env 中未找到 NPM_TOKEN，请参考 .env.example 添加');
  process.exit(1);
}

// 去除可能的引号与首尾空白
const token = match[1].trim().replace(/^["']|["']$/g, '');
if (!token) {
  console.error('✗ .env 中的 NPM_TOKEN 为空，请先填入有效 token');
  process.exit(1);
}

// 2. 构建产物
console.log('→ 构建产物...');
execSync('pnpm run build', { stdio: 'inherit', cwd: rootDir });

// 3. 发布到 npmjs.org
//    token 通过环境变量注入，配合根目录 .npmrc 中的 ${NPM_TOKEN} 引用生效
console.log('→ 发布到 npmjs.org...');
const distPath = path.join(rootDir, 'dist');
execSync(`npm publish ${distPath} --access public`, {
  stdio: 'inherit',
  cwd: rootDir,
  env: { ...process.env, NPM_TOKEN: token },
});

console.log('✓ 发布完成');
