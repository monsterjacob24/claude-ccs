import chalk from 'chalk';
import inquirer from 'inquirer';
import { scanProjects } from '../../utils/scanner';
import { loadProjects, saveProjects } from '../../config/manager';
import { t } from '../../i18n';

export async function scanCommand(
  dir: string = process.cwd(),
  options: { yes?: boolean } = {}
): Promise<void> {
  console.log(chalk.cyan(`${t('scan.scanning', { dir })}\n`));

  const projects = await scanProjects(dir);

  if (projects.length === 0) {
    console.log(chalk.yellow(t('scan.noneFound')));
    return;
  }

  console.log(chalk.green(t('scan.found', { count: projects.length })));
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
        message: t('scan.confirmRegister'),
        default: true,
      },
    ]);
    confirm = answer.confirm;
  }

  if (!confirm) {
    console.log(chalk.gray(t('common.cancelled')));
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

  console.log(chalk.green(`\n✓ ${t('scan.registered', { count: projects.length })}`));
}
