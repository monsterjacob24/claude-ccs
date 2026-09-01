const fs = require('fs');
const path = require('path');

// 从 .env 读取发布身份（author），缺失时仅警告不中断构建
function readEnvAuthor() {
  const envPath = path.join(__dirname, '../.env');
  if (!fs.existsSync(envPath)) {
    console.warn('⚠ 未找到 .env，dist/package.json 将不含 author 字段');
    return undefined;
  }
  const content = fs.readFileSync(envPath, 'utf-8');
  const m = content.match(/^NPM_AUTHOR\s*=\s*(.*)\s*$/m);
  if (!m) return undefined;
  return m[1].trim().replace(/^["']|["']$/g, '');
}

// 读取根目录的 package.json
const rootPackage = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../package.json'), 'utf-8')
);

// 创建精简的 package.json
const distPackage = {
  name: rootPackage.name,
  version: rootPackage.version,
  description: rootPackage.description,
  license: rootPackage.license,
  repository: rootPackage.repository,
  bugs: rootPackage.bugs,
  homepage: rootPackage.homepage,
  keywords: rootPackage.keywords,
  bin: {
    ccs: 'bin/ccs.js'
  },
  dependencies: rootPackage.dependencies,
  engines: rootPackage.engines,
  publishConfig: {
    registry: 'https://registry.npmjs.org',
    access: 'public'
  }
};

const author = readEnvAuthor();
if (author) {
  distPackage.author = author;
}

// 写入 dist 目录
const distPath = path.join(__dirname, '../dist');
if (!fs.existsSync(distPath)) {
  fs.mkdirSync(distPath, { recursive: true });
}

fs.writeFileSync(
  path.join(distPath, 'package.json'),
  JSON.stringify(distPackage, null, 2) + '\n'
);

console.log(`✓ 已生成 dist/package.json`);

// 拷贝构建配置
const buildCfg = path.join(__dirname, '../configs/build-config.json');
if (fs.existsSync(buildCfg)) {
  fs.copyFileSync(buildCfg, path.join(distPath, 'build-config.json'));
  console.log('✓ 已复制 build-config.json → dist/build-config.json');
}

// 清理历史遗留的独立英文 README
const staleEnReadme = path.join(distPath, 'README.en-US.md');
if (fs.existsSync(staleEnReadme)) {
  fs.unlinkSync(staleEnReadme);
  console.log('✓ 已清理遗留的 dist/README.en-US.md');
}

// 复制 README
const readmePath = path.join(__dirname, '../README.md');
if (fs.existsSync(readmePath)) {
  fs.copyFileSync(readmePath, path.join(distPath, 'README.md'));
  console.log('✓ 已复制 README.md → dist/README.md');
}
