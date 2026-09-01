import chalk from 'chalk';
import inquirer from 'inquirer';
import { scanProjects } from '../../utils/scanner';
import { loadProjects, saveProjects } from '../../config/manager';

export async function scanCommand(
  dir: string = process.cwd(),
  options: { yes?: boolean } = {}
): Promise<void> {
  console.log(chalk.cyan(`正在扫描 ${dir} ...\n`));

  const projects = await scanProjects(dir);

  if (projects.length === 0) {
    console.log(chalk.yellow('未发现包含 .claude/ 的项目'));
    return;
  }

  console.log(chalk.green(`发现 ${projects.length} 个项目:`));
  projects.forEach((project, index) => {
    console.log(chalk.gray(`  ${index + 1}. ${project.name} (${project.path})`));
    if (project.description) {
      console.log(chalk.gray(`     ${project.description}`));
    }
  });

  let confirm = options.yes || false;

  if (!options.yes) {
    const answer = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'confirm',
        message: '是否注册这些项目?',
        default: true,
      },
    ]);
    confirm = answer.confirm;
  }

  if (!confirm) {
    console.log(chalk.gray('已取消'));
    return;
  }

  const existingProjects = await loadProjects();
  const projectList = existingProjects.projects;

  for (const project of projects) {
    // 检查路径是否已存在
    const existingIndex = projectList.findIndex((p) => p.path === project.path);
    if (existingIndex >= 0) {
      // 更新现有项目
      projectList[existingIndex] = project;
    } else {
      // 添加新项目
      projectList.push(project);
    }
  }

  await saveProjects({ projects: projectList });

  console.log(chalk.green(`\n✓ 已注册 ${projects.length} 个项目`));
}
